// Groq Chat Completions client.
// Same call surface the rest of the app expects: llmComplete({ apiKey, model,
// system, prompt, temperature, maxTokens, json }).

import { proxyFetch } from './aiProxy.js'
import { APP_CONFIG } from '../appConfig.js'

// Models available on Groq's free/standard tier. Keep this list to models that
// reliably resolve — a model the key can't access returns a hard 404 and fails
// the pipeline. gpt-oss-20b is the confirmed-working default.
export const GROQ_MODELS = [
  { id: 'openai/gpt-oss-20b', label: 'GPT OSS 20B — fast (default)' },
  { id: 'openai/gpt-oss-120b', label: 'GPT OSS 120B — most capable' },
]

export class LLMError extends Error {
  constructor(message, { status, retriable, retryAfterMs } = {}) {
    super(message)
    this.name = 'LLMError'
    this.status = status
    this.retriable = retriable
    this.retryAfterMs = retryAfterMs
  }
}

// ---- client-side rate limiter -------------------------------------------
// The provider key still has a per-minute quota, and the CV pipeline fires
// ~4 Groq calls per candidate, so we serialize EVERY request onto one promise
// chain and enforce a minimum gap to avoid cascading 429s. This is now purely a
// throughput knob; tune APP_CONFIG.groq.minIntervalMs for your Groq plan.
const MIN_REQUEST_INTERVAL_MS = APP_CONFIG.groq?.minIntervalMs ?? 2000
let _rlChain = Promise.resolve()
let _lastRequestAt = 0

function rateLimitGate() {
  // Chain onto the previous gate so requests are strictly serialized, then wait
  // out the remaining gap since the last request actually went out.
  const gate = _rlChain.then(async () => {
    const wait = _lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    _lastRequestAt = Date.now()
  })
  // Keep the chain alive even if a waiter is cancelled/rejected upstream.
  _rlChain = gate.catch(() => {})
  return gate
}

/**
 * Low-level Groq Chat Completions call.
 * @param {Object} opts
 * @param {string} opts.apiKey
 * @param {string} opts.model
 * @param {Array<{role,content}>} opts.messages  OpenAI-style; role system|user|assistant
 * @param {number} [opts.temperature]
 * @param {number} [opts.maxTokens]
 * @param {boolean} [opts.json] force a JSON object response
 */
export async function llmChat({
  apiKey,
  model = APP_CONFIG.groq.model,
  messages,
  temperature = 0.3,
  maxTokens = 2000,
  json = false,
  signal,
}) {
  // The real key lives in the local Vite server; `apiKey` remains accepted for
  // call-site compatibility but is not used in the browser.
  const chatMessages = messages.map(({ role, content }) => ({ role, content }))

  // gpt-oss are REASONING models: they spend completion tokens "thinking" before
  // the answer, so a low token cap starves the JSON and trips Groq's strict JSON
  // validator (400 "failed to generate/validate JSON"). Give them a token floor
  // and ask for low reasoning effort — these are extraction/scoring tasks, not
  // puzzles — which keeps output reliable and fast.
  const isReasoning = /gpt-oss/i.test(model)
  const effectiveMax = isReasoning ? Math.max(maxTokens, 2200) : maxTokens

  const sendOnce = async (useJson) => {
    const body = {
      model,
      messages: chatMessages,
      temperature,
      max_completion_tokens: effectiveMax,
      ...(isReasoning ? { reasoning_effort: 'low' } : {}),
      ...(useJson ? { response_format: { type: 'json_object' } } : {}),
    }
    // Stay under the project's per-minute quota before firing the request.
    await rateLimitGate()
    if (signal?.aborted) throw new LLMError('Request aborted', { retriable: false })
    try {
      return await proxyFetch('groq', 'chat/completions', body, signal)
    } catch (e) {
      throw new LLMError(`Network error reaching AI proxy: ${e.message}`, { retriable: true })
    }
  }

  let res = await sendOnce(json)

  // If strict JSON mode trips the validator, retry once WITHOUT it — the prompts
  // already demand JSON and JsonOutputParser extracts it leniently from text.
  if (json && res.status === 400) {
    const peek = await res.clone().text().catch(() => '')
    if (/json|failed_generation|validate|generate/i.test(peek)) {
      res = await sendOnce(false)
    }
  }

  if (res.status === 429) {
    const raw = await res.text().catch(() => '')
    let message = raw
    try {
      message = JSON.parse(raw)?.error?.message || raw
    } catch {
      // Fall back to the provider's raw error body.
    }
    const retryMs =
      parseRetry(res.headers.get('retry-after')) ??
      parseRetryDuration(res.headers.get('x-ratelimit-reset-requests')) ??
      5000
    throw new LLMError(`Groq rate limit reached for ${model}: ${message}`, {
      status: 429,
      retriable: true,
      retryAfterMs: retryMs,
    })
  }
  if (!res.ok) {
    const raw = await res.text().catch(() => '')
    let detail = raw
    try {
      const err = JSON.parse(raw)
      detail = err?.error?.message || JSON.stringify(err)
    } catch {
      // Fall back to the provider's raw error body.
    }
    // 400/401/403 are usually a bad/rejected API key — not worth retrying.
    const retriable = res.status >= 500
    throw new LLMError(`Groq API error (${res.status}): ${detail}`, { status: res.status, retriable })
  }

  const data = await res.json()
  const choice = data?.choices?.[0]
  if (!choice) {
    throw new LLMError('Groq returned no completion choices', { retriable: false })
  }
  const content = choice.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    throw new LLMError(choice.message?.refusal || 'Groq returned no content', { retriable: false })
  }
  return { content, usage: data?.usage, raw: data }
}

/** Convenience helper: single system+user prompt -> text (or JSON string). */
export async function llmComplete({ apiKey, model, system, prompt, temperature, maxTokens, json, signal }) {
  const messages = []
  if (system) messages.push({ role: 'system', content: system })
  messages.push({ role: 'user', content: prompt })
  const { content } = await llmChat({ apiKey, model, messages, temperature, maxTokens, json, signal })
  return content
}

/** Test connection — returns latency in ms and the model's reply. */
export async function testLLMConnection({ apiKey, model }) {
  const start = performance.now()
  const content = await llmComplete({
    apiKey,
    model,
    prompt: 'Reply with the single word: Hello',
    temperature: 0,
    maxTokens: 10,
  })
  return { latencyMs: Math.round(performance.now() - start), reply: content.trim() }
}

// `retry-after` is in seconds; clamp to a sane window.
function parseRetry(retryAfter) {
  if (!retryAfter) return null
  const s = parseFloat(retryAfter)
  if (Number.isNaN(s)) return parseRetryDuration(retryAfter)
  return Math.min(Math.max(s * 1000, 800), 60000)
}

// Groq may send its reset interval as a duration such as "2s".
function parseRetryDuration(value) {
  if (!value) return null
  const seconds = parseFloat(value)
  if (Number.isNaN(seconds)) return null
  const ms = seconds * 1000
  return Math.min(Math.max(ms, 800), 60000)
}
