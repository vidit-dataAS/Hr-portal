// Vercel serverless function — server-side AI proxy for TalentHR.
// Served at /api/ai in production. Keeps GROQ_API_KEY / HF_TOKEN out of the
// browser bundle and mirrors the local Vite dev proxy (vite.config.js) so dev
// and production behave identically. The client (src/lib/aiProxy.js) POSTs to
// the same /api/ai path in both environments, so no client code changes.

const HF_PATH_RE =
  /^models\/[A-Za-z0-9._/-]+\/pipeline\/(?:feature-extraction|zero-shot-classification)$/

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: { message: 'Use POST for AI requests.' } })
  }

  // Vercel parses JSON bodies automatically, but accept a raw string too.
  let request = req.body
  if (typeof request === 'string') {
    try {
      request = JSON.parse(request)
    } catch {
      return res.status(400).json({ error: { message: 'Request body must be valid JSON.' } })
    }
  }
  if (!request || typeof request !== 'object' || !request.body || typeof request.body !== 'object') {
    return res.status(400).json({ error: { message: 'Invalid AI proxy request body.' } })
  }

  let target
  const headers = { 'Content-Type': 'application/json' }

  if (request.provider === 'groq' && request.path === 'chat/completions') {
    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({
        error: { message: 'GROQ_API_KEY is not set. Add it in the Vercel project Environment Variables and redeploy.' },
      })
    }
    target = 'https://api.groq.com/openai/v1/chat/completions'
    headers.Authorization = `Bearer ${process.env.GROQ_API_KEY}`
  } else if (
    request.provider === 'hf' &&
    HF_PATH_RE.test(request.path || '') &&
    !request.path.split('/').includes('..')
  ) {
    if (!process.env.HF_TOKEN) {
      return res.status(503).json({ error: { message: 'HF_TOKEN is not set (optional — embeddings fall back to TF-IDF).' } })
    }
    target = `https://router.huggingface.co/hf-inference/${request.path}`
    headers.Authorization = `Bearer ${process.env.HF_TOKEN}`
  } else {
    return res.status(400).json({ error: { message: 'Unsupported AI provider or model path.' } })
  }

  let upstream
  try {
    upstream = await fetch(target, { method: 'POST', headers, body: JSON.stringify(request.body) })
  } catch {
    return res.status(502).json({ error: { message: 'Could not reach the AI provider.' } })
  }

  const text = await upstream.text()
  res.status(upstream.status)
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json')
  return res.send(text)
}
