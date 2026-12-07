import React, { useState, useRef, useMemo } from 'react'
import { UploadCloud, FileText, Loader2, CheckCircle2, AlertCircle, X, Inbox } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { PipelineStepper } from '../components/widgets.jsx'
import { Badge, EmptyState } from '../components/ui.jsx'
import CandidateCard from '../components/CandidateCard.jsx'
import EmailModal from '../components/EmailModal.jsx'
import { NODE_SEQUENCE } from '../lib/pipeline.js'

export default function CVInbox({ goTo }) {
  const { jobs, activeJobId, setActiveJobId, enqueueFiles, processingQueue, retryQueueItem, candidates, updateCandidateStatus, clearQueue, settings } = useApp()
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef(null)
  const [emailModal, setEmailModal] = useState({ open: false, candidate: null, type: 'acceptance' })

  const job = jobs.find((j) => j.id === activeJobId) || jobs[0]

  const onFiles = (files) => {
    if (!job) return
    // Images/scans are supported too — they go through OCR during extraction.
    const valid = Array.from(files).filter((f) => /\.(pdf|docx|txt|png|jpe?g|bmp)$/i.test(f.name))
    if (!valid.length) return
    enqueueFiles(valid, job)
  }

  // candidates produced this session (from the queue) + show their cards
  const sessionCandidateIds = useMemo(
    () => processingQueue.filter((q) => q.candidateId).map((q) => q.candidateId),
    [processingQueue]
  )
  const sessionCards = candidates.filter((c) => sessionCandidateIds.includes(c.id))

  const handleAccept = (c) => {
    updateCandidateStatus(c.id, 'Accepted')
    setEmailModal({ open: true, candidate: c, type: 'acceptance' })
  }
  const handleReject = (c) => {
    updateCandidateStatus(c.id, 'Rejected')
    setEmailModal({ open: true, candidate: c, type: 'rejection' })
  }

  return (
    <div className="space-y-6">
      {/* upload section */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <div className="flex-1">
            <label className="label">Select Job Posting for these CVs</label>
            <select className="input max-w-md" value={job?.id || ''} onChange={(e) => setActiveJobId(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title} — {j.department}</option>
              ))}
            </select>
          </div>
          {!settings.groqApiKey && (
            <button onClick={() => goTo('settings')} className="chip bg-maroon-500/10 text-maroon-600 border border-maroon-500/25 self-start">
              <AlertCircle size={14} /> Groq API key needed for live analysis
            </button>
          )}
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); onFiles(e.dataTransfer.files) }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-all ${
            dragOver ? 'border-primary bg-primary/10 scale-[1.01]' : 'border-border hover:border-primary/50'
          }`}
        >
          <UploadCloud size={40} className={`mx-auto mb-3 ${dragOver ? 'text-primary' : 'text-muted'}`} />
          <p className="font-medium text-txt">Drag & drop CVs here, or click to browse</p>
          <p className="text-xs text-muted mt-1">PDF, DOCX, TXT or scans/images (PNG, JPG) · OCR for scanned CVs · multiple files</p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.bmp"
            multiple
            className="hidden"
            onChange={(e) => onFiles(e.target.files)}
          />
        </div>
      </div>

      {/* processing queue */}
      {processingQueue.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-txt">Pipeline Queue</h3>
            <button onClick={clearQueue} className="btn-ghost text-xs">Clear</button>
          </div>
          <div className="space-y-4">
            {processingQueue.map((item) => (
              <QueueItem key={item.id} item={item} onRetry={() => retryQueueItem(item.id)} />
            ))}
          </div>
        </div>
      )}

      {/* analysis cards */}
      {sessionCards.length > 0 ? (
        <div>
          <h3 className="font-semibold text-txt mb-3">Analysis Results ({sessionCards.length})</h3>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {sessionCards.map((c) => (
              <CandidateCard key={c.id} candidate={c} onAccept={handleAccept} onReject={handleReject} />
            ))}
          </div>
        </div>
      ) : processingQueue.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No CVs in this session yet"
          description="Upload candidate CVs above to run them through the 7-agent LangGraph pipeline. Results appear here as cards you can accept or reject."
        />
      ) : null}

      <EmailModal
        open={emailModal.open}
        candidate={emailModal.candidate}
        type={emailModal.type}
        onClose={() => setEmailModal((m) => ({ ...m, open: false }))}
      />
    </div>
  )
}

const STAGE_LABEL = {
  extractor: 'Extracting text…',
  entity_extraction: 'Extracting entities…',
  embedding: 'Embedding chunks…',
  rag_retrieval: 'RAG retrieval…',
  scoring: 'Scoring candidate…',
  recommendation: 'Generating recommendation…',
  email_draft: 'Drafting emails…',
}

function QueueItem({ item, onRetry }) {
  const status = item.state?.node_status || {}
  const doneCount = NODE_SEQUENCE.filter((n) => status[n.key] === 'done').length
  const pct = Math.round((doneCount / NODE_SEQUENCE.length) * 100)
  const runningNode = NODE_SEQUENCE.find((n) => status[n.key] === 'running')
  const isError = item.status === 'error'
  const isDone = item.status === 'done'

  return (
    <div className="rounded-lg border border-border bg-bg/40 p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileText size={16} className="text-primary shrink-0" />
          <span className="text-sm text-txt truncate">{item.fileName}</span>
        </div>
        {isDone ? (
          <Badge color="success"><CheckCircle2 size={12} /> Complete</Badge>
        ) : isError ? (
          <Badge color="danger"><AlertCircle size={12} /> Error</Badge>
        ) : item.status === 'queued' ? (
          <Badge color="neutral">Queued</Badge>
        ) : (
          <Badge color="primary"><Loader2 size={12} className="animate-spin" /> {pct}%</Badge>
        )}
      </div>

      <PipelineStepper nodeStatus={status} timings={item.state?.node_timings || {}} compact onRetry={isError ? onRetry : undefined} />

      {!isDone && !isError && item.state?.node_retry ? (
        <p className="text-xs text-warning mt-1 flex items-center gap-1">
          <Loader2 size={12} className="animate-spin" />
          Rate limit — auto-retrying in {Math.ceil((item.state.node_retry.waitMs || 0) / 1000)}s (attempt{' '}
          {item.state.node_retry.attempt})
        </p>
      ) : !isDone && !isError ? (
        <p className="text-xs text-muted mt-1">
          {runningNode ? (item.state?.extract_status || STAGE_LABEL[runningNode.key]) : 'Waiting in queue…'}
        </p>
      ) : null}
      {isError && (
        <div className="mt-2 flex items-center justify-between">
          <p className="text-xs text-danger">{item.error}</p>
          <button onClick={onRetry} className="btn-outline text-xs py-1">Retry</button>
        </div>
      )}
    </div>
  )
}
