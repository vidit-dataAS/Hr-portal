// Browser document loaders: PDF (pdfjs-dist) + DOCX (mammoth) -> raw text,
// with an OCR fallback (tesseract.js) for scanned / image-only PDFs and image
// files. The real file type is detected from magic bytes rather than trusting
// the file extension, so a PDF mistakenly named ".docx" (or vice-versa) still
// routes to the correct parser instead of crashing.

import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { RecursiveCharacterTextSplitter } from './langchain.js'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

export class ExtractionError extends Error {}

// Text shorter than this is treated as "no real text layer" -> try OCR.
const MIN_TEXT = 20
// Cap OCR work so a huge scanned doc can't hang the pipeline.
const OCR_MAX_PAGES = 8

// ---------------------------------------------------------------------------
// Magic-byte sniffing — never trust the extension.
// ---------------------------------------------------------------------------
async function sniffType(file) {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const hex = [...head].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (hex.startsWith('25504446')) return 'pdf' // %PDF
  if (hex.startsWith('504b0304') || hex.startsWith('504b0506')) return 'zip' // PK.. (docx is a zip)
  if (hex.startsWith('89504e47')) return 'image' // PNG
  if (hex.startsWith('ffd8ff')) return 'image' // JPEG
  if (hex.startsWith('424d')) return 'image' // BMP
  return 'unknown'
}

// ---------------------------------------------------------------------------
// OCR (lazy-loaded so it never bloats the initial bundle)
// ---------------------------------------------------------------------------
async function getOcrWorker() {
  const { createWorker } = await import('tesseract.js')
  return createWorker('eng')
}

async function ocrCanvas(worker, canvas) {
  const { data } = await worker.recognize(canvas)
  return (data?.text || '').trim()
}

/** Render each PDF page to a canvas and OCR it. Used when a PDF has no text layer. */
async function ocrPdf(pdf, onProgress) {
  const worker = await getOcrWorker()
  let out = ''
  try {
    const pages = Math.min(pdf.numPages, OCR_MAX_PAGES)
    for (let p = 1; p <= pages; p++) {
      onProgress?.(`OCR page ${p}/${pages}…`)
      const page = await pdf.getPage(p)
      const viewport = page.getViewport({ scale: 2 }) // 2x for legible glyphs
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      await page.render({ canvasContext: ctx, viewport }).promise
      out += (await ocrCanvas(worker, canvas)) + '\n'
    }
  } finally {
    await worker.terminate()
  }
  return out.trim()
}

/** OCR a raw image file (png/jpg/bmp) directly. */
async function ocrImage(file, onProgress) {
  const worker = await getOcrWorker()
  try {
    onProgress?.('OCR image…')
    const url = URL.createObjectURL(file)
    try {
      const { data } = await worker.recognize(url)
      return (data?.text || '').trim()
    } finally {
      URL.revokeObjectURL(url)
    }
  } finally {
    await worker.terminate()
  }
}

// ---------------------------------------------------------------------------
// Per-format extractors
// ---------------------------------------------------------------------------
async function extractPdf(file, onProgress) {
  const buf = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise
  let text = ''
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    text += content.items.map((it) => it.str).join(' ') + '\n'
  }
  text = text.trim()
  // Scanned / image-only PDF (no selectable text) -> OCR the rendered pages.
  if (text.length < MIN_TEXT) {
    onProgress?.('No text layer — running OCR…')
    text = await ocrPdf(pdf, onProgress)
  }
  return text.trim()
}

async function extractDocx(file) {
  // mammoth is browser-friendly; lazy-import to keep the initial bundle small
  const mammoth = await import('mammoth/mammoth.browser')
  const buf = await file.arrayBuffer()
  const { value } = await mammoth.extractRawText({ arrayBuffer: buf })
  return (value || '').trim()
}

export async function extractText(file, onProgress) {
  const kind = await sniffType(file)
  const name = (file.name || '').toLowerCase()

  if (kind === 'pdf') return extractPdf(file, onProgress)
  if (kind === 'zip') return extractDocx(file) // real .docx (Office Open XML zip)
  if (kind === 'image') return ocrImage(file, onProgress)

  // Plain text (magic bytes are inconclusive for text files)
  if (kind === 'unknown') {
    const asText = (await file.text()).trim()
    if (asText.length >= MIN_TEXT) return asText
  }

  throw new ExtractionError(
    `Couldn't read "${file.name}". Upload a text-based PDF, a DOCX, a TXT, or a clear image/scan of the CV.`
  )
}

const splitter = RecursiveCharacterTextSplitter.fromTokens({ tokens: 500, overlapTokens: 50 })

export function chunkText(text) {
  return splitter.splitText(text)
}

export async function loadDocument(file, onProgress) {
  const raw_text = await extractText(file, onProgress)
  if (!raw_text || raw_text.length < MIN_TEXT) {
    throw new ExtractionError(
      'No readable text found — the file looks like a blank or low-quality scan. Try a clearer scan or a text-based CV.'
    )
  }
  const chunks = chunkText(raw_text)
  return {
    raw_text,
    chunks,
    file_metadata: {
      name: file.name,
      size: file.size,
      type: file.type,
      chunk_count: chunks.length,
    },
  }
}
