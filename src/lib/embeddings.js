// Sentence-Transformers embeddings via HuggingFace Inference API,
// cosine similarity, an in-memory vector store, and a TF-IDF fallback.

import { proxyFetch } from './aiProxy.js'

// HF inference is called through the local server proxy (which holds the token).
// `hfToken` is only a truthy "use HF vs TF-IDF fallback" switch; the real token
// never reaches the browser.
export const HF_ROUTER = 'https://router.huggingface.co/hf-inference'

export const HF_EMBED_MODELS = [
  { id: 'sentence-transformers/all-MiniLM-L6-v2', label: 'all-MiniLM-L6-v2 (default, fast, 384d)' },
  { id: 'sentence-transformers/all-mpnet-base-v2', label: 'all-mpnet-base-v2 (slower, accurate, 768d)' },
]

// ---------------------------------------------------------------------------
// Cosine similarity (pure JS)
// ---------------------------------------------------------------------------
export function dot(a, b) {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}
export function magnitude(a) {
  return Math.sqrt(dot(a, a))
}
export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0
  const m = magnitude(a) * magnitude(b)
  return m === 0 ? 0 : dot(a, b) / m
}

// ---------------------------------------------------------------------------
// HuggingFace embeddings (feature extraction pipeline)
// ---------------------------------------------------------------------------
/**
 * Embed an array of texts. Returns { embeddings: number[][], source }.
 * Falls back to TF-IDF vectors if the HF token is missing or the API fails.
 */
export async function embedTexts(texts, { hfToken, model = HF_EMBED_MODELS[0].id, signal } = {}) {
  const inputs = Array.isArray(texts) ? texts : [texts]
  if (!hfToken) {
    return { embeddings: tfidfVectors(inputs), source: 'tfidf', dims: tfidfVectors(inputs)[0]?.length || 0 }
  }
  try {
    const res = await proxyFetch('hf', `models/${model}/pipeline/feature-extraction`, { inputs }, signal)
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      throw new Error(`HF ${res.status}: ${detail.slice(0, 160)}`)
    }
    const data = await res.json()
    // feature-extraction returns number[][] (one vector per input) or, for some
    // models, number[][][] (token-level) — mean-pool to a single vector.
    const embeddings = data.map((v) => (Array.isArray(v[0]) ? meanPool(v) : v))
    return { embeddings, source: 'huggingface', dims: embeddings[0]?.length || 0 }
  } catch (e) {
    // graceful fallback to TF-IDF so the pipeline never hard-stops
    const vecs = tfidfVectors(inputs)
    return { embeddings: vecs, source: 'tfidf', dims: vecs[0]?.length || 0, fallbackReason: e.message }
  }
}

function meanPool(tokenVectors) {
  const dims = tokenVectors[0].length
  const out = new Array(dims).fill(0)
  for (const tok of tokenVectors) for (let i = 0; i < dims; i++) out[i] += tok[i]
  for (let i = 0; i < dims; i++) out[i] /= tokenVectors.length
  return out
}

export async function testEmbedding({ hfToken, model }) {
  const { embeddings, source, dims, fallbackReason } = await embedTexts(['test sentence'], { hfToken, model })
  return { length: dims || embeddings[0]?.length || 0, source, fallbackReason }
}

// ---------------------------------------------------------------------------
// TF-IDF fallback (deterministic, dependency-free)
// ---------------------------------------------------------------------------
const STOP = new Set(
  'a an the and or of to in on for with at by from as is are was were be been being this that these those i you he she it we they your our their'.split(
    ' '
  )
)

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t))
}

/** Build TF-IDF vectors over a shared vocabulary for the given texts. */
export function tfidfVectors(texts) {
  const docs = texts.map(tokenize)
  const vocab = new Map()
  docs.forEach((doc) => {
    new Set(doc).forEach((t) => vocab.set(t, (vocab.get(t) || 0) + 1))
  })
  const terms = [...vocab.keys()]
  const N = docs.length
  const idf = {}
  terms.forEach((t) => {
    idf[t] = Math.log((1 + N) / (1 + vocab.get(t))) + 1
  })
  return docs.map((doc) => {
    const tf = {}
    doc.forEach((t) => (tf[t] = (tf[t] || 0) + 1))
    const len = doc.length || 1
    return terms.map((t) => ((tf[t] || 0) / len) * idf[t])
  })
}

/** Keyword-overlap similarity (0..1) — used by the RAG fallback path. */
export function keywordOverlap(a, b) {
  const sa = new Set(tokenize(a))
  const sb = new Set(tokenize(b))
  if (!sa.size || !sb.size) return 0
  let inter = 0
  sa.forEach((t) => sb.has(t) && inter++)
  return inter / Math.sqrt(sa.size * sb.size)
}

// ---------------------------------------------------------------------------
// In-memory vector store
// ---------------------------------------------------------------------------
export class InMemoryVectorStore {
  constructor() {
    this.documents = []
  }
  addDocuments(chunks, embeddings) {
    chunks.forEach((chunk, i) => {
      this.documents.push({
        content: chunk,
        embedding: embeddings[i],
        metadata: { index: i },
      })
    })
  }
  similaritySearch(queryEmbedding, topK = 5) {
    return this.documents
      .map((doc) => ({ ...doc, score: cosineSimilarity(queryEmbedding, doc.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
  }
  get size() {
    return this.documents.length
  }
}

// ---------------------------------------------------------------------------
// Zero-shot job-family classification via HF (facebook/bart-large-mnli)
// ---------------------------------------------------------------------------
export const JOB_FAMILIES = ['Trading', 'Finance', 'Sales', 'HR']

export async function classifyJobFamily(text, { hfToken, labels = JOB_FAMILIES, signal } = {}) {
  if (!hfToken) return { label: heuristicFamily(text), score: 0.5, source: 'heuristic' }
  try {
    const res = await proxyFetch('hf', 'models/facebook/bart-large-mnli/pipeline/zero-shot-classification', {
      inputs: text.slice(0, 1500),
      parameters: { candidate_labels: labels },
    }, signal)
    if (!res.ok) throw new Error(`HF ${res.status}`)
    const data = await res.json()
    return { label: data.labels?.[0] || 'Engineering', score: data.scores?.[0] || 0, source: 'huggingface' }
  } catch {
    return { label: heuristicFamily(text), score: 0.5, source: 'heuristic' }
  }
}

function heuristicFamily(text) {
  const t = (text || '').toLowerCase()
  const buckets = {
    Trading: ['trader', 'trading', 'equity', 'equities', 'derivatives', 'bloomberg', 'market making', 'portfolio', 'hedge', 'securities', 'technical analysis'],
    Finance: ['finance', 'financial', 'accounting', 'audit', 'cfa', 'valuation', 'fp&a', 'modeling', 'budget', 'forecast'],
    Sales: ['sales', 'account executive', 'quota', 'crm', 'pipeline', 'revenue', 'b2b', 'lead generation', 'negotiation', 'prospecting'],
    HR: ['recruit', 'human resources', 'talent', 'onboarding', 'payroll', 'hris', 'employee relations'],
  }
  let best = 'Finance'
  let max = 0
  for (const [fam, kws] of Object.entries(buckets)) {
    const n = kws.reduce((acc, k) => acc + (t.includes(k) ? 1 : 0), 0)
    if (n > max) {
      max = n
      best = fam
    }
  }
  return best
}
