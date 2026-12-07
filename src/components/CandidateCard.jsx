import React, { useState } from 'react'
import { Check, X, RotateCw, Mail, Phone, Sparkles, Layers, FileSearch, Star, FileText, Loader2 } from 'lucide-react'
import { ScoreRing, RadarScores } from './widgets.jsx'
import { Badge, recColor, statusColor } from './ui.jsx'
import { DIMENSIONS } from './widgets.jsx'
import { getCVSignedUrl } from '../lib/storage.js'

// Strict maroon + neutral: recommendation shown by maroon shade / neutral, not hue.
const recGradient = {
  'Strong Hire': 'linear-gradient(135deg, rgba(34,86,117,0.07) 0%, rgba(34,86,117,0.02) 100%)',
  'Consider':    'linear-gradient(135deg, rgba(46,100,137,0.06) 0%, rgba(46,100,137,0.02) 100%)',
  'Reject':      'linear-gradient(135deg, rgba(100,116,139,0.06) 0%, rgba(100,116,139,0.02) 100%)',
}
const recBorder = {
  'Strong Hire': 'rgba(34,86,117,0.20)',
  'Consider':    'rgba(46,100,137,0.18)',
  'Reject':      'rgba(100,116,139,0.20)',
}
const recStrip = {
  'Strong Hire': 'linear-gradient(90deg, #1B475F, #225675, #5472D2)',
  'Consider':    'linear-gradient(90deg, #225675, #2E6489, #4E86B4)',
  'Reject':      'linear-gradient(90deg, #64748B, #94A3B8, #CBD5E1)',
}

// Dimension score → maroon intensity (high) down to neutral gray (low)
function scoreColor(v) {
  if (v >= 7) return '#225675'
  if (v >= 4) return '#5472D2'
  return '#94A3B8'
}

/**
 * 3D flip candidate card.
 * Front → summary + decision controls.
 * Back  → full radar, reasoning, strengths/weaknesses, interview Qs, RAG sections.
 */
export default function CandidateCard({ candidate: c, onAccept, onReject }) {
  const [flipped, setFlipped] = useState(false)
  const [loadingCV, setLoadingCV] = useState(false)

  const bg     = recGradient[c.recommendation] || 'rgba(20,38,52,0.02)'
  const border = recBorder[c.recommendation]   || 'rgba(20,38,52,0.08)'

  const viewCV = async () => {
    if (!c.cvPath || loadingCV) return
    setLoadingCV(true)
    try {
      const url = await getCVSignedUrl(c.cvPath)
      if (url) window.open(url, '_blank', 'noopener,noreferrer')
    } finally {
      setLoadingCV(false)
    }
  }

  return (
    <div className="flip-card" style={{ height: 480 }}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transform: flipped ? 'rotateY(180deg)' : 'none',
          transition: 'transform 0.72s cubic-bezier(0.4,0.2,0.2,1)',
          transformStyle: 'preserve-3d',
        }}
      >

        {/* ─── FRONT ─────────────────────────────────────────────────────── */}
        <div
          className="flip-face flex flex-col overflow-hidden rounded-[16px]"
          style={{
            background: `#FFFFFF`,
            backgroundImage: bg,
            border: `1px solid ${border}`,
            boxShadow: '0 4px 20px rgba(20,38,52,0.06), 0 1px 3px rgba(20,38,52,0.04)',
          }}
        >
          {/* Top gradient strip */}
          <div
            className="h-1 w-full shrink-0"
            style={{ background: recStrip[c.recommendation] || 'linear-gradient(90deg,#225675,#5472D2)' }}
          />

          <div className="flex flex-col flex-1 p-5">
            {/* Header: name + score */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-txt truncate text-base font-display tracking-tight">{c.name}</h3>
                <p className="text-xs text-muted truncate flex items-center gap-1 mt-0.5">
                  <Mail size={10} /> {c.email || '—'}
                </p>
                <p className="text-xs text-muted truncate flex items-center gap-1">
                  <Phone size={10} /> {c.phone || '—'}
                </p>
                <p className="text-xs text-primary font-semibold mt-1">{c.appliedRole}</p>
              </div>
              <ScoreRing score={c.matchScore} size={90} stroke={8} />
            </div>

            {/* Verdict — the signature: recommendation as a financial verdict line */}
            <div className="mt-3">
              <div
                className="flex items-center justify-between"
                style={{ borderTop: '0.5px solid rgba(34,86,117,0.18)', paddingTop: '6px' }}
              >
                <span
                  className="text-[10px] font-semibold uppercase tracking-[0.12em] font-display"
                  style={{ color: recColor(c.recommendation) === 'success' ? '#225675' : recColor(c.recommendation) === 'warning' ? '#2E6489' : '#64748B' }}
                >
                  {c.recommendation}
                </span>
                {c.confidence != null && (
                  <span className="text-[11px] text-muted font-num tabular-nums">
                    {c.confidence}%
                  </span>
                )}
              </div>
              {c.status !== 'Pending' && (
                <div className="mt-1.5">
                  <Badge color={statusColor(c.status)}>{c.status}</Badge>
                </div>
              )}
            </div>

            {/* Skills */}
            <div className="mt-3 space-y-1.5">
              <div className="flex flex-wrap gap-1">
                {(c.skillsFound || []).slice(0, 5).map((s) => (
                  <span
                    key={s}
                    className="chip text-maroon-700"
                    style={{
                      background: 'rgba(34,86,117,0.07)',
                      border: '1px solid rgba(34,86,117,0.18)',
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
              {(c.skillsMissing || []).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {c.skillsMissing.slice(0, 4).map((s) => (
                    <span
                      key={s}
                      className="chip text-slate-500"
                      style={{
                        background: 'rgba(100,116,139,0.07)',
                        border: '1px solid rgba(100,116,139,0.20)',
                      }}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Summary */}
            <p className="text-sm text-muted mt-3 line-clamp-3 flex-1 leading-relaxed">
              {c.summary}
            </p>

            {/* Action buttons — Accept = maroon, Reject = gray outline */}
            <div className="flex gap-2 mt-4">
              <button onClick={() => onAccept(c)} className="btn-success flex-1 text-xs">
                <Check size={14} /> Accept
              </button>
              <button onClick={() => onReject(c)} className="btn-danger flex-1 text-xs">
                <X size={14} /> Reject
              </button>
              {c.cvPath && (
                <button
                  onClick={viewCV}
                  disabled={loadingCV}
                  aria-label="View original CV"
                  title={c.cvName || 'View original CV'}
                  className="btn-outline shrink-0 px-3"
                >
                  {loadingCV ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                </button>
              )}
              <button onClick={() => setFlipped(true)} aria-label="View full analysis" className="btn-outline shrink-0 px-3">
                <Layers size={14} />
              </button>
            </div>

            <button
              onClick={() => setFlipped(true)}
              className="text-[11px] text-primary hover:text-maroon-700 mt-2 transition-colors text-center font-medium"
            >
              Full Analysis →
            </button>
          </div>
        </div>

        {/* ─── BACK ──────────────────────────────────────────────────────── */}
        <div
          className="flip-face flex flex-col overflow-y-auto rounded-[16px]"
          style={{
            transform: 'rotateY(180deg)',
            background: '#FFFFFF',
            border: '1px solid rgba(34,86,117,0.16)',
            boxShadow: '0 4px 20px rgba(20,38,52,0.07), 0 1px 3px rgba(20,38,52,0.04)',
          }}
        >
          {/* Header strip */}
          <div
            className="h-1 w-full shrink-0"
            style={{ background: 'linear-gradient(90deg, #1B475F, #225675, #5472D2)' }}
          />

          <div className="flex flex-col flex-1 p-5">
            {/* Back header */}
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-txt flex items-center gap-2 text-sm">
                <Sparkles size={14} className="text-primary" /> Full Analysis
              </h3>
              <button onClick={() => setFlipped(false)} aria-label="Back to summary" className="btn-ghost p-1.5 text-xs">
                <RotateCw size={13} />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs mb-1">
              <Badge color="primary">{c.jobFamily || '—'}</Badge>
              <span className="text-muted text-[10px]">
                via {c.embeddingSource === 'huggingface'
                  ? 'HF embeddings'
                  : c.embeddingSource === 'tfidf'
                  ? 'TF-IDF fallback'
                  : 'sentence-transformers'}
              </span>
            </div>

            {/* Radar */}
            <div className="-mx-2">
              <RadarScores scores={c.scores} height={165} />
            </div>

            {/* Dimension scores */}
            <div className="space-y-1.5 mb-3">
              {DIMENSIONS.map((d) => (
                <div key={d.key} className="text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-muted">{d.label}</span>
                    <span
                      className="font-semibold text-[11px] tabular-nums font-num"
                      style={{ color: scoreColor(c.scores?.[d.key] ?? 0) }}
                    >
                      {c.scores?.[d.key] ?? 0}/10
                    </span>
                  </div>
                  {c.reasoning?.[d.key] && (
                    <p className="text-[10px] text-muted leading-snug">{c.reasoning[d.key]}</p>
                  )}
                </div>
              ))}
            </div>

            {/* Strengths / Weaknesses */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <p className="text-[11px] font-bold text-maroon-700 mb-1.5 uppercase tracking-wider">Strengths</p>
                <ul className="text-[11px] text-muted space-y-0.5 list-disc list-inside">
                  {(c.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Weaknesses</p>
                <ul className="text-[11px] text-muted space-y-0.5 list-disc list-inside">
                  {(c.weaknesses || []).map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>

            {/* Interview Qs */}
            <div className="mb-3">
              <p className="text-[11px] font-bold text-primary mb-1.5 uppercase tracking-wider">
                Interview Questions
              </p>
              <ol className="text-[11px] text-muted space-y-1 list-decimal list-inside">
                {(c.interviewQuestions || []).map((q, i) => <li key={i}>{q}</li>)}
              </ol>
            </div>

            {/* RAG sections */}
            {(c.retrievedChunks || []).length > 0 && (
              <div className="mb-2">
                <p className="text-[11px] font-bold text-txt mb-1.5 flex items-center gap-1 uppercase tracking-wider">
                  <FileSearch size={11} /> CV Matches (RAG)
                </p>
                <div className="space-y-1.5">
                  {c.retrievedChunks.slice(0, 3).map((r, i) => (
                    <div
                      key={i}
                      className="rounded-xl p-2"
                      style={{
                        background: 'rgba(34,86,117,0.03)',
                        border: '1px solid rgba(34,86,117,0.10)',
                      }}
                    >
                      <div className="flex justify-between text-[10px] text-muted mb-0.5">
                        <span>Section {i + 1}</span>
                        <span className="text-primary font-semibold font-num tabular-nums">{(r.score * 100).toFixed(0)}% sim</span>
                      </div>
                      <p className="text-[11px] text-muted line-clamp-2 leading-relaxed">
                        {r.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button onClick={() => setFlipped(false)} aria-label="Back to summary" className="btn-outline mt-auto text-xs">
              <RotateCw size={12} /> Back to summary
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
