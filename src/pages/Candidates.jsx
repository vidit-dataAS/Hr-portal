import React, { useState, useMemo } from 'react'
import {
  Search,
  Download,
  Check,
  X,
  RotateCw,
  ArrowUpDown,
  GitCompare,
  Mail,
  Eye,
  Filter,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { Badge, Sheet, Modal, EmptyState, recColor, statusColor } from '../components/ui.jsx'
import { ScoreRing, RadarScores, DIMENSIONS } from '../components/widgets.jsx'
import EmailModal from '../components/EmailModal.jsx'
import { exportRows } from '../lib/excel.js'

export default function Candidates() {
  const { candidates, jobs, updateCandidateStatus, bulkUpdateStatus, reanalyzeCandidate, exportToExcel } = useApp()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [roleFilter, setRoleFilter] = useState('All')
  const [recFilter, setRecFilter] = useState('All')
  const [minScore, setMinScore] = useState(0)
  const [sort, setSort] = useState({ key: 'matchScore', dir: 'desc' })
  const [selected, setSelected] = useState([])
  const [detail, setDetail] = useState(null)
  const [compareMode, setCompareMode] = useState(false)
  const [showCompare, setShowCompare] = useState(false)
  const [emailModal, setEmailModal] = useState({ open: false, candidate: null, type: 'acceptance' })

  const roles = useMemo(() => [...new Set(candidates.map((c) => c.appliedRole))], [candidates])

  const filtered = useMemo(() => {
    let list = candidates.filter((c) => {
      const q = search.toLowerCase()
      const matchesSearch =
        !q ||
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.appliedRole?.toLowerCase().includes(q) ||
        (c.skillsFound || []).some((s) => s.toLowerCase().includes(q))
      const matchesStatus = statusFilter === 'All' || c.status === statusFilter
      const matchesRole = roleFilter === 'All' || c.appliedRole === roleFilter
      const matchesRec = recFilter === 'All' || c.recommendation === recFilter
      const matchesScore = (c.matchScore || 0) >= minScore
      return matchesSearch && matchesStatus && matchesRole && matchesRec && matchesScore
    })
    list = [...list].sort((a, b) => {
      const dir = sort.dir === 'asc' ? 1 : -1
      const av = a[sort.key] ?? ''
      const bv = b[sort.key] ?? ''
      if (typeof av === 'number') return (av - bv) * dir
      return String(av).localeCompare(String(bv)) * dir
    })
    return list
  }, [candidates, search, statusFilter, roleFilter, recFilter, minScore, sort])

  const toggleSort = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))
  const toggleSelect = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : compareMode && s.length >= 3 ? s : [...s, id]))

  const compareCandidates = candidates.filter((c) => selected.includes(c.id)).slice(0, 3)

  const exportFiltered = () => {
    const rows = filtered.map((c) => ({
      Name: c.name, Email: c.email, Role: c.appliedRole, Score: c.matchScore,
      Recommendation: c.recommendation, Status: c.status, ...flatScores(c.scores),
      Applied: c.appliedDate, Email_Sent: c.emailSent ? 'Yes' : 'No',
    }))
    exportRows(rows, 'Candidates', 'candidates_filtered.xlsx')
  }

  return (
    <div className="space-y-4">
      {/* toolbar */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input pl-9"
              placeholder="Search name, email, role, skills…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={() => { setCompareMode((m) => !m); setSelected([]) }}
            className={compareMode ? 'btn-primary' : 'btn-outline'}
          >
            <GitCompare size={16} /> Compare
          </button>
          <button onClick={exportFiltered} className="btn-outline"><Download size={16} /> Export View</button>
          <button onClick={exportToExcel} className="btn-outline"><Download size={16} /> Full DB</button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Filter size={15} className="text-muted" />
          <Select value={statusFilter} onChange={setStatusFilter} options={['All', 'Pending', 'Accepted', 'Rejected']} />
          <Select value={roleFilter} onChange={setRoleFilter} options={['All', ...roles]} />
          <Select value={recFilter} onChange={setRecFilter} options={['All', 'Strong Hire', 'Consider', 'Reject']} />
          <label className="flex items-center gap-2 text-xs text-muted">
            Min score {minScore}%
            <input type="range" min="0" max="100" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="accent-primary" />
          </label>
          <span className="text-xs text-muted ml-auto">{filtered.length} results</span>
        </div>
      </div>

      {/* bulk / compare bar */}
      {selected.length > 0 && (
        <div className="card p-3 flex items-center justify-between bg-primary/5 border-primary/30">
          <span className="text-sm text-txt">{selected.length} selected</span>
          <div className="flex gap-2">
            {compareMode ? (
              <button onClick={() => setShowCompare(true)} disabled={selected.length < 2} className="btn-primary">
                <GitCompare size={15} /> Compare {selected.length}
              </button>
            ) : (
              <>
                <button onClick={() => { bulkUpdateStatus(selected, 'Accepted'); setSelected([]) }} className="btn-success"><Check size={15} /> Accept</button>
                <button onClick={() => { bulkUpdateStatus(selected, 'Rejected'); setSelected([]) }} className="btn-danger"><X size={15} /> Reject</button>
              </>
            )}
            <button onClick={() => setSelected([])} className="btn-ghost">Clear</button>
          </div>
        </div>
      )}

      {/* table */}
      {filtered.length === 0 ? (
        <EmptyState icon={Search} title="No candidates match" description="Try adjusting your search or filters." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th className="p-3 w-8"></th>
                <Th onClick={() => toggleSort('name')}>Name</Th>
                <th className="p-3 hidden lg:table-cell">Role</th>
                <Th onClick={() => toggleSort('matchScore')}>Score</Th>
                <th className="p-3 hidden md:table-cell">Recommendation</th>
                <Th onClick={() => toggleSort('status')}>Status</Th>
                <th className="p-3 hidden xl:table-cell">Dimensions</th>
                <th className="p-3 hidden lg:table-cell">Applied</th>
                <th className="p-3">Email</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-border/60 hover:bg-border/20 transition-colors">
                  <td className="p-3">
                    <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggleSelect(c.id)} className="accent-primary" />
                  </td>
                  <td className="p-3 cursor-pointer" onClick={() => setDetail(c)}>
                    <p className="font-medium text-txt">{c.name}</p>
                    <p className="text-xs text-muted">{c.email}</p>
                  </td>
                  <td className="p-3 hidden lg:table-cell text-muted">{c.appliedRole}</td>
                  <td className="p-3">
                    <span className={`font-semibold ${c.matchScore > 75 ? 'text-success' : c.matchScore >= 50 ? 'text-warning' : 'text-danger'}`}>{c.matchScore}%</span>
                  </td>
                  <td className="p-3 hidden md:table-cell"><Badge color={recColor(c.recommendation)}>{c.recommendation}</Badge></td>
                  <td className="p-3"><Badge color={statusColor(c.status)}>{c.status}</Badge></td>
                  <td className="p-3 hidden xl:table-cell">
                    <div className="flex gap-0.5">
                      {DIMENSIONS.map((d) => (
                        <span key={d.key} title={`${d.label}: ${c.scores?.[d.key] ?? 0}/10`} className="h-7 w-2 rounded-sm bg-border overflow-hidden flex flex-col justify-end">
                          <span className="bg-primary w-full" style={{ height: `${((c.scores?.[d.key] ?? 0) / 10) * 100}%` }} />
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="p-3 hidden lg:table-cell text-xs text-muted">{c.appliedDate}</td>
                  <td className="p-3">{c.emailSent ? <Badge color="success">Sent</Badge> : <span className="text-xs text-muted">—</span>}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <button onClick={() => setDetail(c)} className="btn-ghost p-1.5" title="View"><Eye size={14} /></button>
                      <button onClick={() => updateCandidateStatus(c.id, 'Accepted')} className="btn-ghost p-1.5 hover:text-success" title="Accept"><Check size={14} /></button>
                      <button onClick={() => updateCandidateStatus(c.id, 'Rejected')} className="btn-ghost p-1.5 hover:text-danger" title="Reject"><X size={14} /></button>
                      <button onClick={() => reanalyzeCandidate(c.id)} className="btn-ghost p-1.5 hover:text-primary" title="Re-analyze"><RotateCw size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* detail slide-over */}
      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.name || ''}>
        {detail && <CandidateDetail c={detail} onEmail={(type) => setEmailModal({ open: true, candidate: detail, type })} onReanalyze={() => reanalyzeCandidate(detail.id)} onStatus={(s) => { updateCandidateStatus(detail.id, s); setDetail({ ...detail, status: s }) }} jobs={jobs} />}
      </Sheet>

      {/* compare modal */}
      <Modal open={showCompare} onClose={() => setShowCompare(false)} title="Compare Candidates" wide>
        <CompareView candidates={compareCandidates} />
      </Modal>

      <EmailModal open={emailModal.open} candidate={emailModal.candidate} type={emailModal.type} onClose={() => setEmailModal((m) => ({ ...m, open: false }))} />
    </div>
  )
}

function Th({ children, onClick }) {
  return (
    <th className="p-3 cursor-pointer select-none" onClick={onClick}>
      <span className="inline-flex items-center gap-1">{children} <ArrowUpDown size={11} className="text-muted" /></span>
    </th>
  )
}

function Select({ value, onChange, options }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-lg bg-bg border border-border px-2.5 py-1.5 text-xs text-txt">
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

function flatScores(s = {}) {
  return {
    Skills: s.skills_match, Experience: s.experience_relevance, Education: s.education_fit,
    Culture: s.cultural_indicators, Communication: s.communication_quality, Leadership: s.leadership_signals,
  }
}

function CandidateDetail({ c, onEmail, onReanalyze, onStatus, jobs }) {
  const job = jobs.find((j) => j.id === c.jobId)
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <ScoreRing score={c.matchScore} size={100} />
        <div className="space-y-1">
          <Badge color={recColor(c.recommendation)}>{c.recommendation}</Badge>
          <Badge color={statusColor(c.status)}>{c.status}</Badge>
          <p className="text-xs text-muted">{c.email}</p>
          <p className="text-xs text-muted">{c.phone}</p>
          <p className="text-xs text-primary">{c.appliedRole} · {job?.department}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => onStatus('Accepted')} className="btn-success flex-1"><Check size={15} /> Accept</button>
        <button onClick={() => onStatus('Rejected')} className="btn-danger flex-1"><X size={15} /> Reject</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => onEmail('acceptance')} className="btn-outline flex-1 text-xs"><Mail size={14} /> Acceptance Email</button>
        <button onClick={() => onEmail('rejection')} className="btn-outline flex-1 text-xs"><Mail size={14} /> Rejection Email</button>
        <button onClick={onReanalyze} className="btn-outline flex-1 text-xs"><RotateCw size={14} /> Re-analyze</button>
      </div>

      <div className="card p-4">
        <RadarScores scores={c.scores} height={220} />
      </div>

      <div>
        <p className="text-sm font-semibold text-txt mb-2">AI Summary</p>
        <p className="text-sm text-muted">{c.summary}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-semibold text-maroon-700 mb-1">Skills Found</p>
          <div className="flex flex-wrap gap-1">{(c.skillsFound || []).map((s) => <span key={s} className="chip bg-maroon-600/8 text-maroon-700 border border-maroon-600/20">{s}</span>)}</div>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 mb-1">Skills Missing</p>
          <div className="flex flex-wrap gap-1">{(c.skillsMissing || []).map((s) => <span key={s} className="chip bg-slate-500/8 text-slate-500 border border-slate-400/30">{s}</span>)}</div>
        </div>
      </div>

      {(c.strengths?.length > 0 || c.weaknesses?.length > 0) && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-semibold text-maroon-700 mb-1">Strengths</p>
            <ul className="text-xs text-muted list-disc list-inside space-y-1">{(c.strengths || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1">Weaknesses</p>
            <ul className="text-xs text-muted list-disc list-inside space-y-1">{(c.weaknesses || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        </div>
      )}

      {c.interviewQuestions?.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-txt mb-2">Suggested Interview Questions</p>
          <ol className="text-sm text-muted list-decimal list-inside space-y-1.5">{c.interviewQuestions.map((q, i) => <li key={i}>{q}</li>)}</ol>
        </div>
      )}
    </div>
  )
}

function CompareView({ candidates }) {
  if (candidates.length < 2) return <p className="text-sm text-muted">Select at least 2 candidates to compare.</p>
  return (
    <div className="space-y-4">
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${candidates.length}, minmax(0,1fr))` }}>
        {candidates.map((c) => (
          <div key={c.id} className="text-center">
            <ScoreRing score={c.matchScore} size={80} stroke={7} />
            <p className="font-medium text-txt text-sm mt-1 truncate">{c.name}</p>
            <Badge color={recColor(c.recommendation)}>{c.recommendation}</Badge>
          </div>
        ))}
      </div>
      <table className="w-full text-sm">
        <tbody>
          {DIMENSIONS.map((d) => (
            <tr key={d.key} className="border-b border-border/60">
              <td className="py-2 text-muted text-xs">{d.label}</td>
              {candidates.map((c) => {
                const v = c.scores?.[d.key] ?? 0
                const max = Math.max(...candidates.map((x) => x.scores?.[d.key] ?? 0))
                return (
                  <td key={c.id} className={`py-2 text-center font-medium ${v === max && max > 0 ? 'text-success' : 'text-txt'}`}>{v}/10</td>
                )
              })}
            </tr>
          ))}
          <tr>
            <td className="py-2 text-muted text-xs font-semibold">Match</td>
            {candidates.map((c) => <td key={c.id} className="py-2 text-center font-bold text-primary">{c.matchScore}%</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
