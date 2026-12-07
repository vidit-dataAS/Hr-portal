// Local data-access layer. The whole workspace (jobs, candidates, logs,
// activity) lives in this browser's localStorage — no backend, no network.
// IDs are generated client-side so UI updates can persist under the same key.

const LOCAL_WORKSPACE_KEY = 'talentlens_workspace_v1'

export const newId = () =>
  (crypto?.randomUUID?.() ??
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
    }))

// ── localStorage workspace helpers ─────────────────────────────────────
function emptyLocalWorkspace() {
  return { jobs: [], candidates: [], emailLogs: [], pipelineLogs: [], activity: [] }
}

function readLocalWorkspace() {
  try {
    const saved = localStorage.getItem(LOCAL_WORKSPACE_KEY)
    if (!saved) return emptyLocalWorkspace()
    return { ...emptyLocalWorkspace(), ...JSON.parse(saved) }
  } catch (error) {
    console.error('[db] readLocalWorkspace:', error.message)
    return emptyLocalWorkspace()
  }
}

function writeLocalWorkspace(workspace) {
  localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(workspace))
}

function updateLocalWorkspace(label, update) {
  try {
    const workspace = readLocalWorkspace()
    update(workspace)
    writeLocalWorkspace(workspace)
    return Promise.resolve({ error: null })
  } catch (error) {
    console.error(`[db] ${label}:`, error.message)
    return Promise.resolve({ error })
  }
}

function localUpsert(collection, record) {
  return updateLocalWorkspace(`upsert:${collection}`, (workspace) => {
    const items = workspace[collection]
    const index = items.findIndex((item) => item.id === record.id)
    if (index < 0) items.unshift(record)
    else items[index] = { ...items[index], ...record }
  })
}

// ── Bulk load everything for the workspace ─────────────────────────────
export async function fetchAll() {
  return readLocalWorkspace()
}

// ── Write-through helpers (fire-and-forget from the UI's perspective) ──
export const db = {
  upsertJob: (job) => localUpsert('jobs', job),
  patchJob: (id, patch) => updateLocalWorkspace('patchJob', (workspace) => {
    workspace.jobs = workspace.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job))
  }),
  deleteJob: (id) => updateLocalWorkspace('deleteJob', (workspace) => {
    workspace.jobs = workspace.jobs.filter((job) => job.id !== id)
  }),
  upsertCandidate: (candidate) => localUpsert('candidates', candidate),
  patchCandidate: (id, patch) => updateLocalWorkspace('patchCandidate', (workspace) => {
    workspace.candidates = workspace.candidates.map((candidate) =>
      candidate.id === id ? { ...candidate, ...patch } : candidate
    )
  }),
  patchCandidatesStatus: (ids, status, decisionDate) => updateLocalWorkspace('patchCandidatesStatus', (workspace) => {
    workspace.candidates = workspace.candidates.map((candidate) =>
      ids.includes(candidate.id) ? { ...candidate, status, decisionDate } : candidate
    )
  }),
  insertEmailLog: (entry) => updateLocalWorkspace('insertEmailLog', (workspace) => workspace.emailLogs.unshift(entry)),
  insertPipeLog: (entry) => updateLocalWorkspace('insertPipeLog', (workspace) => workspace.pipelineLogs.unshift(entry)),
  insertActivity: (entry) => updateLocalWorkspace('insertActivity', (workspace) => workspace.activity.unshift(entry)),
}

// Destructive: clears the workspace (used by "restore demo data").
export async function wipeWorkspace() {
  writeLocalWorkspace(emptyLocalWorkspace())
}

// ── One-time seed: populate an empty workspace from demo data ──────────
// Remaps demo string-ids ("JOB-001") to fresh uuids and rewires references.
export async function seedWorkspace({ jobs = [], candidates = [], activity = [] }) {
  const jobIdMap = new Map()
  const seededJobs = jobs.map((job) => {
    const id = newId()
    jobIdMap.set(job.id, id)
    return { ...job, id }
  })
  const seededCandidates = candidates.map((candidate) => ({
    ...candidate,
    id: newId(),
    jobId: jobIdMap.get(candidate.jobId) || null,
  }))
  const seededActivity = activity.map((entry) => ({ ...entry, id: newId() }))
  writeLocalWorkspace({
    ...emptyLocalWorkspace(),
    jobs: seededJobs,
    candidates: seededCandidates,
    activity: seededActivity,
  })
  return fetchAll()
}
