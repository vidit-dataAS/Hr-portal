// ---------------------------------------------------------------------------
// LangGraph-style multi-agent pipeline: CVAnalysisPipeline
// A stateful graph where each node is an async function mutating a shared
// state object. Node status + timing are streamed back via onUpdate so the UI
// can animate the live stepper.
// ---------------------------------------------------------------------------

import { llmComplete } from './llm.js'
import {
  embedTexts,
  cosineSimilarity,
  keywordOverlap,
  InMemoryVectorStore,
  classifyJobFamily,
} from './embeddings.js'
import { loadDocument } from './documents.js'
import { JsonOutputParser } from './langchain.js'
import {
  ENTITY_EXTRACTION_PROMPT,
  SCORING_PROMPT,
  RECOMMENDATION_PROMPT,
  EMAIL_DRAFT_PROMPT,
} from './prompts.js'

export const NODE_SEQUENCE = [
  { key: 'extractor', label: 'Extract', icon: 'FileText' },
  { key: 'entity_extraction', label: 'Entities', icon: 'ScanText' },
  { key: 'embedding', label: 'Embed', icon: 'Boxes' },
  { key: 'rag_retrieval', label: 'RAG', icon: 'Search' },
  { key: 'scoring', label: 'Score', icon: 'Gauge' },
  { key: 'recommendation', label: 'Recommend', icon: 'Sparkles' },
  // Email drafting is optional: if it gets rate-limited, the analysis (scores +
  // recommendation) is still kept and the pipeline completes. Emails can be
  // regenerated later via re-analyze or the email modal.
  { key: 'email_draft', label: 'Email', icon: 'Mail', optional: true },
]

const jsonParser = new JsonOutputParser()

function initialState(file, job, settings) {
  return {
    file,
    job,
    settings,
    raw_text: '',
    chunks: [],
    candidate_profile: {},
    cv_embeddings: [],
    jd_embedding: [],
    vector_store: null,
    retrieved_context: '',
    similarity_scores: [],
    retrieved_chunks: [],
    embedding_source: '',
    scores: {},
    weighted_total: 0,
    reasoning: {},
    skills_found: [],
    skills_missing: [],
    recommendation: '',
    confidence: 0,
    summary: '',
    strengths: [],
    weaknesses: [],
    interview_questions: [],
    acceptance_email_draft: '',
    rejection_email_draft: '',
    acceptance_subject: '',
    rejection_subject: '',
    job_family: '',
    node_status: NODE_SEQUENCE.reduce((acc, n) => ({ ...acc, [n.key]: 'pending' }), {}),
    node_timings: {},
    errors: [],
  }
}

// ---- Node implementations ------------------------------------------------

async function nodeExtractor(state) {
  // Surface OCR / extraction progress to the live stepper (scanned PDFs are slow).
  const onProgress = (msg) => {
    state.extract_status = msg
    state.ctx?.onUpdate?.({ ...state, node_status: { ...state.node_status } })
  }
  const { raw_text, chunks, file_metadata } = await loadDocument(state.file, onProgress)
  state.raw_text = raw_text
  state.chunks = chunks
  state.file_metadata = file_metadata
  state.extract_status = ''
}

async function nodeEntityExtraction(state) {
  const { groqApiKey, groqModel, maxTokens } = state.settings
  const prompt = ENTITY_EXTRACTION_PROMPT.format({ cv_text: state.raw_text.slice(0, 6500) })
  const out = await llmComplete({
    apiKey: groqApiKey,
    model: groqModel,
    system: 'You output only valid JSON.',
    prompt,
    temperature: 0,
    maxTokens: Math.min(maxTokens || 2000, 900),
    json: true,
  })
  state.candidate_profile = await jsonParser.parse(out)
}

async function nodeEmbedding(state) {
  const { hfToken, hfModel } = state.settings
  const cvRes = await embedTexts(state.chunks, { hfToken, model: hfModel })
  state.cv_embeddings = cvRes.embeddings
  state.embedding_source = cvRes.source

  const jdText = `${state.job.title}. ${state.job.description}. Skills: ${(state.job.requiredSkills || []).join(', ')}`
  // Reuse the JD embedding cached on the job when present and dims match.
  if (state.job.jdEmbedding && state.job.jdEmbedding.length === (state.cv_embeddings[0]?.length || 0)) {
    state.jd_embedding = state.job.jdEmbedding
  } else {
    const jdRes = await embedTexts([jdText], { hfToken, model: hfModel })
    state.jd_embedding = jdRes.embeddings[0]
  }

  const store = new InMemoryVectorStore()
  store.addDocuments(state.chunks, state.cv_embeddings)
  state.vector_store = store
}

async function nodeRagRetrieval(state) {
  let results
  if (state.embedding_source === 'tfidf') {
    // dims differ between independent TF-IDF runs, so score by keyword overlap
    const jdText = `${state.job.title} ${state.job.description} ${(state.job.requiredSkills || []).join(' ')}`
    results = state.chunks
      .map((content, index) => ({ content, score: keywordOverlap(jdText, content), metadata: { index } }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
  } else {
    results = state.vector_store.similaritySearch(state.jd_embedding, 5)
  }
  state.retrieved_chunks = results
  state.similarity_scores = results.map((r) => Number(r.score.toFixed(4)))
  // Keep the context sent to the scoring LLM compact to stay under the
  // free-tier tokens-per-minute budget (trim each chunk).
  state.retrieved_context = results
    .slice(0, 3)
    .map((r, i) => `[Section ${i + 1} | sim=${r.score.toFixed(3)}]\n${r.content.slice(0, 450)}`)
    .join('\n\n')

  // job-family classification (HF zero-shot, heuristic fallback)
  const fam = await classifyJobFamily(state.raw_text, { hfToken: state.settings.hfToken })
  state.job_family = fam.label
  state.job_family_score = fam.score
}

async function nodeScoring(state) {
  const { groqApiKey, groqModel, maxTokens, scoringWeights } = state.settings
  const prompt = SCORING_PROMPT.format({
    job_title: state.job.title,
    job_description: state.job.description,
    required_skills: (state.job.requiredSkills || []).join(', '),
    min_experience: state.job.minExperience ?? 0,
    candidate_profile: JSON.stringify(state.candidate_profile),
    // Full CV text is the primary source of truth (CVs are short, 1-2 pages) —
    // this grounds the model far better than trimmed RAG snippets alone.
    // Capped to keep provider output within the configured token budget.
    cv_text: (state.raw_text || '').slice(0, 5000),
    retrieved_context: state.retrieved_context,
  })
  const out = await llmComplete({
    apiKey: groqApiKey,
    model: groqModel,
    system: 'You output only valid JSON. You never invent facts not present in the CV.',
    prompt,
    temperature: 0, // deterministic, evidence-grounded scoring
    // gpt-oss reasoning models spend tokens thinking before the JSON, so give
    // the structured output enough room to finish (truncation => invalid JSON).
    maxTokens: Math.min(maxTokens || 2000, 2500),
    json: true,
  })
  const parsed = await jsonParser.parse(out)
  state.scores = parsed.scores || {}
  state.reasoning = parsed.reasoning || {}
  state.skills_found = parsed.skills_found || []
  state.skills_missing = parsed.skills_missing || []
  state.weighted_total = computeWeightedTotal(state.scores, scoringWeights)
}

export function computeWeightedTotal(scores, weights) {
  // scores are 0-10; weights are percentages summing to 100 -> result 0-100
  const map = {
    skills_match: weights.skills_match,
    experience_relevance: weights.experience_relevance,
    education_fit: weights.education_fit,
    cultural_indicators: weights.cultural_indicators,
    communication_quality: weights.communication_quality,
    leadership_signals: weights.leadership_signals,
  }
  let total = 0
  let wsum = 0
  for (const key of Object.keys(map)) {
    const w = map[key] ?? 0
    const s = Number(scores[key]) || 0
    total += s * 10 * (w / 100)
    wsum += w
  }
  // normalize if weights don't sum to 100
  if (wsum > 0 && wsum !== 100) total = (total * 100) / wsum
  return Math.round(Math.max(0, Math.min(100, total)))
}

async function nodeRecommendation(state) {
  const { groqApiKey, groqModel, maxTokens } = state.settings
  const prompt = RECOMMENDATION_PROMPT.format({
    job_title: state.job.title,
    job_description: state.job.description,
    candidate_profile: JSON.stringify(state.candidate_profile),
    scores: JSON.stringify(state.scores),
    total: state.weighted_total,
  })
  try {
    const out = await llmComplete({
      apiKey: groqApiKey,
      model: groqModel,
      system: 'You output only valid JSON. You never invent facts not present in the CV.',
      prompt,
      temperature: 0.2,
      // Headroom so the full recommendation JSON isn't truncated by reasoning tokens.
      maxTokens: Math.min(maxTokens || 2000, 2500),
      json: true,
    })
    const parsed = await jsonParser.parse(out)
    // trust the numeric total for the band, but keep the model's narrative
    state.recommendation = parsed.recommendation || bandFromTotal(state.weighted_total)
    state.confidence = parsed.confidence ?? Math.round(Math.abs(state.weighted_total - 50) * 1.6 + 20)
    state.summary = parsed.summary || ''
    state.strengths = parsed.strengths || []
    state.weaknesses = parsed.weaknesses || []
    state.interview_questions = parsed.interview_questions || []
  } catch (e) {
    // Rate limits / auth errors still bubble up (the runner retries or fails).
    // A one-off malformed-JSON response must NOT discard a completed analysis —
    // fall back to the numeric verdict so the candidate still gets scored.
    const isJsonIssue = /JSON|failed_generation|Unexpected token|not valid|parse/i.test(e?.message || '')
    if (e?.retriable !== false && !isJsonIssue) throw e
    if (!isJsonIssue) throw e
    state.recommendation = bandFromTotal(state.weighted_total)
    state.confidence = Math.round(Math.abs(state.weighted_total - 50) * 1.6 + 20)
    state.summary = `Verdict derived from the weighted match score (${state.weighted_total}/100). The AI narrative could not be generated this time — re-analyze to retry.`
    state.strengths = (state.skills_found || []).slice(0, 3)
    state.weaknesses = (state.skills_missing || []).slice(0, 3)
    state.interview_questions = []
  }
}

export function bandFromTotal(total) {
  if (total > 80) return 'Strong Hire'
  if (total >= 50) return 'Consider'
  return 'Reject'
}

async function nodeEmailDraft(state) {
  const { groqApiKey, groqModel, maxTokens, company } = state.settings
  const prompt = EMAIL_DRAFT_PROMPT.format({
    company_name: company?.name || 'Our Company',
    job_title: state.job.title,
    candidate_name: state.candidate_profile?.name || 'Candidate',
    top_strength: state.strengths?.[0] || 'your background',
    hr_manager: company?.hrManager || 'HR Team',
  })
  const out = await llmComplete({
    apiKey: groqApiKey,
    model: groqModel,
    system: 'You output only valid JSON.',
    prompt,
    temperature: 0.5,
    maxTokens: Math.min(maxTokens || 2000, 1800),
    json: true,
  })
  const parsed = await jsonParser.parse(out)
  state.acceptance_subject = parsed.acceptance_email?.subject || `Update on your ${state.job.title} application`
  state.acceptance_email_draft = parsed.acceptance_email?.body || ''
  state.rejection_subject = parsed.rejection_email?.subject || `Update on your ${state.job.title} application`
  state.rejection_email_draft = parsed.rejection_email?.body || ''
}

const NODE_FNS = {
  extractor: nodeExtractor,
  entity_extraction: nodeEntityExtraction,
  embedding: nodeEmbedding,
  rag_retrieval: nodeRagRetrieval,
  scoring: nodeScoring,
  recommendation: nodeRecommendation,
  email_draft: nodeEmailDraft,
}

// ---- Graph runner --------------------------------------------------------

/**
 * Run the full pipeline.
 * @param {File} file
 * @param {Object} job
 * @param {Object} settings  resolved app settings (keys, model, weights, company)
 * @param {Object} hooks
 * @param {(state)=>void} hooks.onUpdate  called after every node status change
 * @param {(log)=>void}   hooks.onLog     called with a Pipeline_Logs entry
 * @param {number}        hooks.maxRetries per-node retry attempts (default 1)
 */
export async function runCVPipeline(file, job, settings, hooks = {}) {
  const { onUpdate = () => {}, onLog = () => {}, maxRetries = 4, signal } = hooks
  const state = initialState(file, job, settings)
  state.ctx = { onUpdate } // lets nodes stream sub-step progress (e.g. OCR)
  onUpdate(state)

  for (const node of NODE_SEQUENCE) {
    if (signal?.aborted) throw new Error('Pipeline aborted')
    state.node_status[node.key] = 'running'
    onUpdate({ ...state, node_status: { ...state.node_status } })

    const started = performance.now()
    let attempt = 0
    let lastErr = null
    while (attempt <= maxRetries) {
      try {
        await NODE_FNS[node.key](state)
        lastErr = null
        break
      } catch (e) {
        lastErr = e
        attempt++
        // don't retry non-retriable auth errors
        if (e?.retriable === false || attempt > maxRetries) break
        // For provider 429s, wait as long as the provider's retry hint says to
        // refill (from the rate-limit headers); otherwise exponential backoff.
        const waitMs = e?.retryAfterMs ? Math.min(e.retryAfterMs + 400, 60000) : 700 * attempt
        state.node_retry = { node: node.key, attempt, waitMs, message: e.message }
        onUpdate({ ...state, node_status: { ...state.node_status } })
        await new Promise((r) => setTimeout(r, waitMs))
        state.node_retry = null
      }
    }

    const duration = Math.round(performance.now() - started)
    state.node_timings[node.key] = duration

    if (lastErr) {
      state.node_status[node.key] = 'error'
      state.errors.push(`${node.label}: ${lastErr.message}`)
      onLog({ node: node.key, status: 'error', duration, error: lastErr.message })
      onUpdate({ ...state, node_status: { ...state.node_status } })
      // Optional steps (e.g. email drafting) must not discard a completed
      // analysis — skip and finish the pipeline instead of failing the CV.
      if (node.optional) continue
      const err = new Error(`Pipeline failed at ${node.label}: ${lastErr.message}`)
      err.state = state
      err.failedNode = node.key
      throw err
    }

    state.node_status[node.key] = 'done'
    onLog({ node: node.key, status: 'done', duration, error: '' })
    onUpdate({ ...state, node_status: { ...state.node_status } })
  }

  return state
}

/** Re-run only the LLM/scoring nodes against existing extracted text. */
export async function rerunFromText(rawText, chunks, job, settings, hooks = {}) {
  const fakeFile = { name: 'cached.txt', _raw: rawText }
  // Build a minimal state that skips extraction.
  const { onUpdate = () => {}, onLog = () => {} } = hooks
  const state = initialState(fakeFile, job, settings)
  state.raw_text = rawText
  state.chunks = chunks?.length ? chunks : [rawText]
  state.node_status.extractor = 'done'
  onUpdate({ ...state })

  for (const node of NODE_SEQUENCE.slice(1)) {
    state.node_status[node.key] = 'running'
    onUpdate({ ...state, node_status: { ...state.node_status } })
    const started = performance.now()
    try {
      await NODE_FNS[node.key](state)
      state.node_status[node.key] = 'done'
    } catch (e) {
      state.node_status[node.key] = 'error'
      state.errors.push(`${node.label}: ${e.message}`)
      onLog({ node: node.key, status: 'error', duration: Math.round(performance.now() - started), error: e.message })
      onUpdate({ ...state, node_status: { ...state.node_status } })
      if (node.optional) continue
      const err = new Error(`Re-analysis failed at ${node.label}: ${e.message}`)
      err.state = state
      throw err
    }
    const duration = Math.round(performance.now() - started)
    state.node_timings[node.key] = duration
    onLog({ node: node.key, status: 'done', duration, error: '' })
    onUpdate({ ...state, node_status: { ...state.node_status } })
  }
  return state
}
