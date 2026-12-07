import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function localAiProxyPlugin(env) {
  return {
    name: 'local-ai-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res) => {
        const address = req.socket.remoteAddress || ''
        if (address !== '127.0.0.1' && address !== '::1' && !address.startsWith('::ffff:127.')) {
          return sendJson(res, 403, { error: { message: 'The local AI proxy only accepts connections from this computer.' } })
        }
        if (req.method !== 'POST') {
          return sendJson(res, 405, { error: { message: 'Use POST for AI requests.' } })
        }

        try {
          const request = await readJsonBody(req)
          if (!request || typeof request !== 'object' || Array.isArray(request) || !request.body || typeof request.body !== 'object') {
            return sendJson(res, 400, { error: { message: 'Invalid AI proxy request body.' } })
          }

          let target
          const headers = { 'Content-Type': 'application/json' }
          if (request.provider === 'groq' && request.path === 'chat/completions') {
            if (!env.GROQ_API_KEY) {
              return sendJson(res, 503, { error: { message: 'GROQ_API_KEY is missing. Add it to .env.local and restart the dev server.' } })
            }
            target = new URL('https://api.groq.com/openai/v1/chat/completions')
            headers.Authorization = `Bearer ${env.GROQ_API_KEY}`
          } else if (
            request.provider === 'hf' &&
            /^models\/[A-Za-z0-9._/-]+\/pipeline\/(?:feature-extraction|zero-shot-classification)$/.test(request.path || '') &&
            !request.path.split('/').includes('..')
          ) {
            if (!env.HF_TOKEN) {
              return sendJson(res, 503, { error: { message: 'HF_TOKEN is missing.' } })
            }
            target = new URL(`https://router.huggingface.co/hf-inference/${request.path}`)
            headers.Authorization = `Bearer ${env.HF_TOKEN}`
          } else {
            return sendJson(res, 400, { error: { message: 'Unsupported AI provider or model path.' } })
          }

          let upstream
          try {
            upstream = await fetch(target, {
              method: 'POST',
              headers,
              body: JSON.stringify(request.body),
            })
          } catch (error) {
            console.error('[ai-proxy] Upstream request failed:', error.message)
            return sendJson(res, 502, { error: { message: 'Could not reach the AI provider. Check this computer’s internet connection.' } })
          }

          res.statusCode = upstream.status
          res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json')
          res.end(await upstream.text())
        } catch (error) {
          sendJson(res, error.statusCode || 500, { error: { message: error.message } })
        }
      })
    },
  }
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1024 * 1024) {
      const error = new Error('Request body exceeds the 1 MB limit.')
      error.statusCode = 413
      throw error
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('Request body must be valid JSON.')
    error.statusCode = 400
    throw error
  }
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), localAiProxyPlugin(env)],
    optimizeDeps: {
      // pdfjs ships its own worker; keep it out of pre-bundling noise
      exclude: ['pdfjs-dist'],
    },
    server: {
      port: 5173,
      open: true,
    },
  }
})
