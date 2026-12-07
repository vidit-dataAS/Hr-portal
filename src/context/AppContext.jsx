import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import {
  DEFAULT_SETTINGS,
  DUMMY_JOBS,
  DUMMY_CANDIDATES,
  DUMMY_EMAIL_LOGS,
  makePipelineLogs,
  makeHistory,
  buildInitialActivity,
} from '../lib/dummyData.js'
import { runCVPipeline, rerunFromText, bandFromTotal } from '../lib/pipeline.js'
import { embedTexts } from '../lib/embeddings.js'
import { exportToExcel as xlsxExport, importFromExcel as xlsxImport } from '../lib/excel.js'
import { sendCandidateEmail } from '../lib/email.js'
import { APP_CONFIG } from '../appConfig.js'
import { db, fetchAll, seedWorkspace, wipeWorkspace, newId } from '../lib/db.js'
import { uploadCV } from '../lib/storage.js'
import { GROQ_MODELS } from '../lib/llm.js'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

// Settings and local-mode workspace data stay in this browser's localStorage.
const LS_KEYS = {
  settings: 'tl_settings_v3',
}

// src/config.js is the source of truth for proxy mode + company branding. These
// fields always override whatever was persisted, so editing config.js takes
// effect on the next reload (and they are never editable from the UI).
// When a provider runs through the local server proxy, the client no longer
// holds its key — but the app's "is it configured?" checks look at these
// fields. Use a non-secret sentinel so those checks pass; the libs ignore the
// value and call the local proxy (which supplies the real key).
const PROXY = '__via_proxy__'
function applyConfigOverrides(base) {
  const settings = { ...base }
  delete settings.geminiApiKey
  delete settings.geminiModel
  // Guard against a saved model that no longer exists / the key can't access
  // (Groq returns a hard 404). Fall back to the known-good default.
  const savedModelOk = GROQ_MODELS.some((m) => m.id === base.groqModel)
  return {
    ...settings,
    groqApiKey: APP_CONFIG.groq.useProxy ? PROXY : APP_CONFIG.groq.apiKey,
    groqModel: savedModelOk ? base.groqModel : APP_CONFIG.groq.model,
    hfToken: APP_CONFIG.huggingface.useProxy ? PROXY : APP_CONFIG.huggingface.token,
    hfModel: APP_CONFIG.huggingface.model,
    emailjs: { ...base.emailjs, ...APP_CONFIG.emailjs },
    company: { ...base.company, ...APP_CONFIG.company },
    _demo: false,
  }
}

// IDs are client-generated UUIDs so state updates can persist under the same key.
const nextId = (_prefix) => newId()

function loadLS(key, fallback) {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : fallback
  } catch {
    return fallback
  }
}

export function AppProvider({ children }) {
  // ---- persisted settings (API keys etc.) -------------------------------
  const [settings, setSettings] = useState(() => applyConfigOverrides(loadLS(LS_KEYS.settings, DEFAULT_SETTINGS)))

  // ---- core data --------------------------------------------------------
  const history = useRef(makeHistory())
  const [jobs, setJobs] = useState([])
  const [candidates, setCandidates] = useState([])
  const [emailLogs, setEmailLogs] = useState([])
  const [pipelineLogs, setPipelineLogs] = useState([])
  const [activity, setActivity] = useState([])
  const [dataLoading, setDataLoading] = useState(true)

  const [activeJobId, setActiveJobId] = useState(null)
  const [processingQueue, setProcessingQueue] = useState([]) // [{id, fileName, jobId, state, status, error}]
  const [toasts, setToasts] = useState([])

  // ---- settings persistence (per-device) --------------------------------
  useEffect(() => {
    localStorage.setItem(LS_KEYS.settings, JSON.stringify(settings))
  }, [settings])

  // Load the workspace. In local mode, seed demo data on first run.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setDataLoading(true)
      try {
        let data = await fetchAll()
        if (!data.jobs.length && !data.candidates.length) {
          data = await seedWorkspace({
            jobs: DUMMY_JOBS,
            candidates: DUMMY_CANDIDATES,
            activity: buildInitialActivity(),
          })
        }
        if (cancelled) return
        setJobs(data.jobs)
        setCandidates(data.candidates)
        setEmailLogs(data.emailLogs)
        setPipelineLogs(data.pipelineLogs)
        setActivity(data.activity)
        setActiveJobId(data.jobs[0]?.id ?? null)
      } catch (e) {
        if (!cancelled) toast(`Could not load workspace: ${e.message}`, 'error')
      } finally {
        if (!cancelled) setDataLoading(false)
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- toasts -----------------------------------------------------------
  const toast = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const pushActivity = useCallback((type, text) => {
    const item = { id: newId(), type, text, time: new Date().toISOString().slice(0, 16).replace('T', ' ') }
    setActivity((a) => [item, ...a].slice(0, 60))
    db.insertActivity(item)
  }, [])

  // ---- settings ---------------------------------------------------------
  const updateSettings = useCallback((patch) => {
    setSettings((s) => {
      const next = typeof patch === 'function' ? patch(s) : { ...s, ...patch, _demo: false }
      return next
    })
  }, [])

  const resolvedSettings = useCallback(
    () => ({
      groqApiKey: settings.groqApiKey,
      groqModel: settings.groqModel,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
      hfToken: settings.hfToken,
      hfModel: settings.hfModel,
      scoringWeights: settings.scoringWeights,
      thresholds: settings.thresholds,
      company: settings.company,
    }),
    [settings]
  )

  // ---- jobs -------------------------------------------------------------
  const addJob = useCallback((job) => {
    const id = nextId('JOB')
    const record = {
      id,
      title: job.title,
      department: job.department || '',
      requiredSkills: job.requiredSkills || [],
      minExperience: job.minExperience || 0,
      description: job.description || '',
      status: job.status || 'Active',
      jdEmbedded: false,
      createdDate: new Date().toISOString().slice(0, 10),
      cvCount: 0,
    }
    setJobs((j) => [record, ...j])
    db.upsertJob(record)
    pushActivity('job', `Job created: ${record.title}`)
    return record
  }, [pushActivity])

  const updateJob = useCallback((id, patch) => {
    setJobs((j) => j.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    db.patchJob(id, patch)
  }, [])

  const deleteJob = useCallback((id) => {
    setJobs((j) => j.filter((x) => x.id !== id))
    db.deleteJob(id)
    pushActivity('job', `Job deleted`)
  }, [pushActivity])

  // Embed a job's JD and cache the vector on the record.
  const embedJob = useCallback(
    async (id) => {
      const job = jobs.find((j) => j.id === id)
      if (!job) return
      const text = `${job.title}. ${job.description}. Skills: ${(job.requiredSkills || []).join(', ')}`
      const { embeddings, source } = await embedTexts([text], { hfToken: settings.hfToken, model: settings.hfModel })
      updateJob(id, { jdEmbedding: embeddings[0], jdEmbedded: true, jdEmbedSource: source })
      return source
    },
    [jobs, settings.hfToken, settings.hfModel, updateJob]
  )

  // ---- pipeline logging -------------------------------------------------
  const logPipeline = useCallback((candidateId, { node, status, duration, error }) => {
    const entry = {
      id: nextId('PLG'),
      candidateId,
      node,
      status,
      duration,
      error: error || '',
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
    }
    setPipelineLogs((logs) => [entry, ...logs].slice(0, 500))
    db.insertPipeLog(entry)
  }, [])

  // ---- run the LangGraph pipeline on a file -----------------------------
  // Returns the produced candidate record (also appended to state).
  const runPipeline = useCallback(
    async (file, job, { queueId } = {}) => {
      const setQ = (patch) =>
        setProcessingQueue((q) => q.map((item) => (item.id === queueId ? { ...item, ...patch } : item)))

      const candidateId = nextId('CAND')
      try {
        const finalState = await runCVPipeline(file, job, resolvedSettings(), {
          onUpdate: (st) => setQ({ state: st, status: 'running' }),
          onLog: (entry) => logPipeline(candidateId, entry),
          maxRetries: 8, // free-tier 429s recover as the token bucket refills
        })

        const total = finalState.weighted_total
        const candidate = stateToCandidate(candidateId, finalState, job)
        // Store the original CV file (best-effort) and attach its path.
        const cvPath = await uploadCV(file, candidateId)
        if (cvPath) {
          candidate.cvPath = cvPath
          candidate.cvName = file.name
          candidate.cvType = file.type || ''
          candidate.cvSize = file.size || null
        }
        setCandidates((c) => [candidate, ...c])
        db.upsertCandidate(candidate)
        setJobs((j) => j.map((x) => (x.id === job.id ? { ...x, cvCount: (x.cvCount || 0) + 1 } : x)))
        db.patchJob(job.id, { cvCount: (job.cvCount || 0) + 1 })
        pushActivity('analyze', `${candidate.name} analyzed — score ${total} (${candidate.recommendation})`)
        setQ({ status: 'done', state: finalState, candidateId })
        if (total <= settings.thresholds.autoReject) {
          toast(`${candidate.name} scored ${total}% — below auto-reject threshold, flagged for review`, 'warning')
        } else if (total >= settings.thresholds.autoFlag) {
          toast(`${candidate.name} scored ${total}% — flagged as top candidate`, 'success')
        } else {
          toast(`${candidate.name} analyzed — ${candidate.recommendation} (${total}%)`, 'success')
        }
        return candidate
      } catch (e) {
        setQ({ status: 'error', error: e.message, state: e.state })
        toast(`Analysis failed: ${e.message}`, 'error')
        throw e
      }
    },
    [resolvedSettings, settings.thresholds, logPipeline, pushActivity, toast]
  )

  // Enqueue files and process sequentially (respects Groq rate limits).
  const enqueueFiles = useCallback(
    async (files, job) => {
      const items = Array.from(files).map((file) => ({
        id: Math.random().toString(36).slice(2),
        file,
        fileName: file.name,
        jobId: job.id,
        status: 'queued',
        state: null,
        error: null,
      }))
      setProcessingQueue((q) => [...items, ...q])
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        try {
          // eslint-disable-next-line no-await-in-loop
          await runPipeline(item.file, job, { queueId: item.id })
        } catch {
          /* error already surfaced + recorded on the queue item */
        }
        // Pace between CVs to reduce provider rate limits across a batch.
        if (i < items.length - 1) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise((r) => setTimeout(r, 4000))
        }
      }
    },
    [runPipeline]
  )

  const retryQueueItem = useCallback(
    async (queueId) => {
      const item = processingQueue.find((q) => q.id === queueId)
      const job = jobs.find((j) => j.id === item?.jobId)
      if (!item || !job || !item.file) return
      setProcessingQueue((q) => q.map((x) => (x.id === queueId ? { ...x, status: 'queued', error: null } : x)))
      try {
        await runPipeline(item.file, job, { queueId })
      } catch {
        /* surfaced */
      }
    },
    [processingQueue, jobs, runPipeline]
  )

  const clearQueue = useCallback(() => setProcessingQueue([]), [])

  // Re-analyze an existing candidate from stored raw text.
  const reanalyzeCandidate = useCallback(
    async (candidateId) => {
      const cand = candidates.find((c) => c.id === candidateId)
      const job = jobs.find((j) => j.id === cand?.jobId)
      if (!cand || !job) {
        toast('Cannot re-analyze: missing candidate or job', 'error')
        return
      }
      toast(`Re-analyzing ${cand.name}...`, 'info')
      try {
        const st = await rerunFromText(cand.rawText || cand.summary, cand.chunks, job, resolvedSettings(), {
          onLog: (entry) => logPipeline(candidateId, entry),
        })
        const updated = stateToCandidate(candidateId, st, job)
        const merged = { ...cand, ...updated, status: cand.status, emailSent: cand.emailSent }
        setCandidates((c) => c.map((x) => (x.id === candidateId ? merged : x)))
        db.upsertCandidate(merged)
        pushActivity('analyze', `${cand.name} re-analyzed — score ${st.weighted_total}`)
        toast(`${cand.name} re-analyzed — score ${st.weighted_total}`, 'success')
      } catch (e) {
        toast(`Re-analysis failed: ${e.message}`, 'error')
      }
    },
    [candidates, jobs, resolvedSettings, logPipeline, pushActivity, toast]
  )

  // ---- decisions --------------------------------------------------------
  const updateCandidateStatus = useCallback(
    (id, status) => {
      const date = new Date().toISOString().slice(0, 10)
      setCandidates((c) => c.map((x) => (x.id === id ? { ...x, status, decisionDate: date } : x)))
      db.patchCandidate(id, { status, decisionDate: date })
      const cand = candidates.find((c) => c.id === id)
      if (cand) pushActivity(status === 'Accepted' ? 'accept' : 'reject', `${cand.name} ${status.toLowerCase()} for ${cand.appliedRole}`)
    },
    [candidates, pushActivity]
  )

  const bulkUpdateStatus = useCallback(
    (ids, status) => {
      const date = new Date().toISOString().slice(0, 10)
      setCandidates((c) => c.map((x) => (ids.includes(x.id) ? { ...x, status, decisionDate: date } : x)))
      db.patchCandidatesStatus(ids, status, date)
      pushActivity(status === 'Accepted' ? 'accept' : 'reject', `${ids.length} candidates ${status.toLowerCase()} (bulk)`)
      toast(`${ids.length} candidates ${status.toLowerCase()}`, status === 'Accepted' ? 'success' : 'info')
    },
    [pushActivity, toast]
  )

  // ---- email ------------------------------------------------------------
  const sendEmail = useCallback(
    async (candidateId, type, override = {}) => {
      const cand = candidates.find((c) => c.id === candidateId)
      if (!cand) throw new Error('Candidate not found')
      const job = jobs.find((j) => j.id === cand.jobId)
      const subject = override.subject ?? (type === 'acceptance' ? cand.acceptanceSubject : cand.rejectionSubject) ?? `Update on your ${cand.appliedRole} application`
      const body = override.body ?? (type === 'acceptance' ? cand.acceptanceEmail : cand.rejectionEmail) ?? ''

      const logBase = {
        id: nextId('EML'),
        candidateId,
        name: cand.name,
        email: cand.email,
        type,
        subject,
        sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
      try {
        await sendCandidateEmail(settings.emailjs, { type, toEmail: cand.email, toName: cand.name, subject, body })
        const entry = { ...logBase, status: 'Sent', error: '' }
        setEmailLogs((l) => [entry, ...l])
        db.insertEmailLog(entry)
        setCandidates((c) => c.map((x) => (x.id === candidateId ? { ...x, emailSent: true } : x)))
        db.patchCandidate(candidateId, { emailSent: true })
        pushActivity('email', `${type} email sent to ${cand.name}`)
        toast(`Email sent to ${cand.name}`, 'success')
        return { ok: true }
      } catch (e) {
        const entry = { ...logBase, status: 'Failed', error: e.message }
        setEmailLogs((l) => [entry, ...l])
        db.insertEmailLog(entry)
        toast(`Email failed: ${e.message}`, 'error')
        return { ok: false, error: e.message }
      }
    },
    [candidates, jobs, settings.emailjs, pushActivity, toast]
  )

  // ---- excel ------------------------------------------------------------
  const exportToExcel = useCallback(() => {
    xlsxExport({ candidates, jobs, emailLogs, pipelineLogs })
    toast('Excel database exported', 'success')
  }, [candidates, jobs, emailLogs, pipelineLogs, toast])

  // Import adds the spreadsheet's jobs & candidates to the local workspace
  // (ids are remapped to fresh uuids), then reloads from the DB.
  const importFromExcel = useCallback(
    async (file) => {
      try {
        const data = await xlsxImport(file)
        const fresh = await seedWorkspace({ jobs: data.jobs || [], candidates: data.candidates || [] })
        setJobs(fresh.jobs)
        setCandidates(fresh.candidates)
        setEmailLogs(fresh.emailLogs)
        setPipelineLogs(fresh.pipelineLogs)
        setActivity(fresh.activity)
        setActiveJobId(fresh.jobs[0]?.id ?? null)
        toast(`Imported ${data.candidates?.length || 0} candidates, ${data.jobs?.length || 0} jobs`, 'success')
      } catch (e) {
        toast(`Import failed: ${e.message}`, 'error')
        throw e
      }
    },
    [toast]
  )

  // Destructive: clears the workspace and reseeds it with demo data.
  const resetDemo = useCallback(async () => {
    try {
      await wipeWorkspace()
      const fresh = await seedWorkspace({
        jobs: DUMMY_JOBS,
        candidates: DUMMY_CANDIDATES,
        activity: buildInitialActivity(),
      })
      setJobs(fresh.jobs)
      setCandidates(fresh.candidates)
      setEmailLogs(fresh.emailLogs)
      setPipelineLogs(fresh.pipelineLogs)
      setActivity(fresh.activity)
      setActiveJobId(fresh.jobs[0]?.id ?? null)
      history.current = makeHistory()
      toast('Demo data restored', 'info')
    } catch (e) {
      toast(`Reset failed: ${e.message}`, 'error')
    }
  }, [toast])

  const value = {
    // state
    settings,
    jobs,
    candidates,
    emailLogs,
    pipelineLogs,
    activity,
    history: history.current,
    activeJobId,
    processingQueue,
    toasts,
    dataLoading,
    // setters / actions
    setActiveJobId,
    updateSettings,
    addJob,
    updateJob,
    deleteJob,
    embedJob,
    enqueueFiles,
    retryQueueItem,
    clearQueue,
    reanalyzeCandidate,
    updateCandidateStatus,
    bulkUpdateStatus,
    sendEmail,
    exportToExcel,
    importFromExcel,
    resetDemo,
    toast,
    dismissToast,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// Map a finished pipeline state object to a candidate record.
function stateToCandidate(id, st, job) {
  const p = st.candidate_profile || {}
  return {
    id,
    name: p.name || st.file_metadata?.name?.replace(/\.[^.]+$/, '') || 'Unknown Candidate',
    email: p.email || '',
    phone: p.phone || '',
    appliedRole: job.title,
    jobId: job.id,
    matchScore: st.weighted_total,
    scores: st.scores,
    reasoning: st.reasoning,
    skillsFound: st.skills_found || [],
    skillsMissing: st.skills_missing || [],
    summary: st.summary,
    recommendation: st.recommendation || bandFromTotal(st.weighted_total),
    confidence: st.confidence,
    strengths: st.strengths || [],
    weaknesses: st.weaknesses || [],
    interviewQuestions: st.interview_questions || [],
    status: 'Pending',
    appliedDate: new Date().toISOString().slice(0, 10),
    decisionDate: '',
    emailSent: false,
    jobFamily: st.job_family || '',
    rawText: st.raw_text || '',
    chunks: st.chunks || [],
    retrievedChunks: (st.retrieved_chunks || []).map((r) => ({ content: r.content, score: r.score })),
    embeddingSource: st.embedding_source,
    acceptanceEmail: st.acceptance_email_draft,
    acceptanceSubject: st.acceptance_subject,
    rejectionEmail: st.rejection_email_draft,
    rejectionSubject: st.rejection_subject,
    profile: p,
  }
}
