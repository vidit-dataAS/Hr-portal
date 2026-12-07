import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
} from 'recharts'
import { CheckCircle2, Loader2, AlertCircle, Circle } from 'lucide-react'
import { NODE_SEQUENCE } from '../lib/pipeline.js'

export const DIMENSIONS = [
  { key: 'skills_match',         label: 'Skills' },
  { key: 'experience_relevance', label: 'Experience' },
  { key: 'education_fit',        label: 'Education' },
  { key: 'cultural_indicators',  label: 'Culture' },
  { key: 'communication_quality',label: 'Communication' },
  { key: 'leadership_signals',   label: 'Leadership' },
]

// ── Animated SVG score ring ───────────────────────────────────────────────
export function ScoreRing({ score = 0, size = 120, stroke = 10 }) {
  const [display, setDisplay] = useState(0)
  const radius  = (size - stroke) / 2
  const circ    = 2 * Math.PI * radius
  // Score quality: strong = emerald, fair = azure, weak = slate
  const color   = score > 75 ? '#0E9F6E' : score >= 50 ? '#1E6BFF' : '#94A3B8'
  const glowHex = score > 75 ? 'rgba(14,159,110,0.38)' : score >= 50 ? 'rgba(30,107,255,0.34)' : 'rgba(148,163,184,0.30)'

  useEffect(() => {
    let raf
    const start = performance.now()
    const dur   = 950
    const tick  = (now) => {
      const p = Math.min(1, (now - start) / dur)
      setDisplay(Math.round(score * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [score])

  const offset = circ - (display / 100) * circ

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Track */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="rgba(20,38,52,0.08)" strokeWidth={stroke}
        />
        {/* Progress */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 0.08s linear',
            filter: `drop-shadow(0 0 6px ${glowHex})`,
          }}
        />
      </svg>
      <div className="absolute flex flex-col items-center pointer-events-none">
        <span className="text-2xl font-bold leading-none font-num tabular-nums" style={{ color }}>
          {display}
        </span>
        <span className="text-[9px] uppercase tracking-widest text-muted mt-0.5 font-display">match</span>
      </div>
    </div>
  )
}

// ── Radar chart ───────────────────────────────────────────────────────────
export function RadarScores({
  scores = {},
  height = 240,
  color = '#1E6BFF',
  compareScores,
  compareColor = '#0E9F6E',
}) {
  const data = DIMENSIONS.map((d) => ({
    dimension: d.label,
    value:   Number(scores[d.key]) || 0,
    compare: compareScores ? Number(compareScores[d.key]) || 0 : undefined,
  }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="rgba(20,38,52,0.10)" />
        <PolarAngleAxis dataKey="dimension" tick={{ fill: '#5C6B77', fontSize: 11 }} />
        <PolarRadiusAxis domain={[0, 10]} tick={{ fill: '#9A8A90', fontSize: 9 }} axisLine={false} />
        <Radar dataKey="value" stroke={color} fill={color} fillOpacity={0.20} strokeWidth={2} />
        {compareScores && (
          <Radar dataKey="compare" stroke={compareColor} fill={compareColor} fillOpacity={0.16} strokeWidth={2} />
        )}
      </RadarChart>
    </ResponsiveContainer>
  )
}

// ── Pipeline stepper ──────────────────────────────────────────────────────
const statusIcon = {
  done:    CheckCircle2,
  running: Loader2,
  error:   AlertCircle,
  pending: Circle,
}
const statusStyle = {
  done:    { color: '#0E9F6E', border: 'rgba(14,159,110,0.45)', bg: 'rgba(14,159,110,0.08)' },
  running: { color: '#1E6BFF', border: 'rgba(30,107,255,0.55)', bg: 'rgba(30,107,255,0.10)' },
  error:   { color: '#DC5A3C', border: 'rgba(220,90,60,0.5)',   bg: 'rgba(220,90,60,0.08)' },
  pending: { color: '#94A3B8', border: 'rgba(20,38,52,0.12)',   bg: 'rgba(20,38,52,0.02)' },
}

export function PipelineStepper({ nodeStatus = {}, timings = {}, compact = false, onRetry }) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto py-2">
      {NODE_SEQUENCE.map((node, i) => {
        const status = nodeStatus[node.key] || 'pending'
        const Icon   = statusIcon[status]
        const st     = statusStyle[status]
        const sz     = compact ? 32 : 40
        return (
          <React.Fragment key={node.key}>
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div
                className="flex items-center justify-center rounded-full border-2 transition-all duration-300"
                style={{
                  width: sz, height: sz,
                  color: st.color,
                  borderColor: st.border,
                  background: st.bg,
                  boxShadow: status === 'running' ? `0 0 14px ${st.border}` : 'none',
                }}
              >
                <Icon
                  size={compact ? 14 : 17}
                  className={status === 'running' ? 'animate-spin' : ''}
                />
              </div>
              <span className="text-[10px] font-medium" style={{ color: status === 'pending' ? '#94A3B8' : '#2B3A47' }}>
                {node.label}
              </span>
              {timings[node.key] != null && (
                <span className="text-[9px] text-muted font-mono tabular-nums">{timings[node.key]}ms</span>
              )}
              {status === 'error' && onRetry && (
                <button onClick={onRetry} className="text-[9px] text-danger underline">retry</button>
              )}
            </div>
            {i < NODE_SEQUENCE.length - 1 && (
              <div
                className="h-[2px] flex-1 min-w-[8px] rounded-full transition-all duration-500"
                style={{
                  background: nodeStatus[node.key] === 'done'
                    ? 'linear-gradient(90deg, #0E9F6E, rgba(14,159,110,0.25))'
                    : 'rgba(20,38,52,0.08)',
                }}
              />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}

// ── Tilt metric card — instrument readout ─────────────────────────────────
export function MetricCard({ icon: Icon, label, value, sub, accent = '#1E6BFF' }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false })

  const onMove = (e) => {
    const r  = e.currentTarget.getBoundingClientRect()
    const cx = (e.clientX - r.left) / r.width  - 0.5
    const cy = (e.clientY - r.top)  / r.height - 0.5
    setTilt({ rx: cy * -8, ry: cx * 8, active: true })
  }

  const onLeave = () => setTilt({ rx: 0, ry: 0, active: false })

  return (
    <motion.div
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 28 }}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(${tilt.active ? '8px' : '0px'})`,
        transition: tilt.active
          ? 'transform 0.07s ease'
          : 'transform 0.6s cubic-bezier(0.16,1,0.3,1)',
        boxShadow: tilt.active
          ? `0 24px 50px -18px ${accent}44, 0 0 0 1px ${accent}2e`
          : '0 1px 2px rgba(12,26,40,0.04), 0 10px 28px -14px rgba(12,26,40,0.16)',
        cursor: 'default',
      }}
      className="card group relative overflow-hidden p-5"
    >
      {/* Accent hairline along the top edge */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
        style={{ background: `linear-gradient(90deg, ${accent}, ${accent}00 92%)` }}
      />
      {/* Soft corner wash on hover */}
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl transition-opacity duration-300"
        style={{ opacity: tilt.active ? 0.5 : 0.18, background: accent }}
      />

      <div className="flex items-start justify-between relative z-10">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold text-muted uppercase tracking-[0.16em]">{label}</p>
          <p className="mt-2.5 text-[2.1rem] font-bold text-txt leading-none font-num tabular-nums">{value}</p>
          {sub && <p className="mt-1.5 text-xs text-muted">{sub}</p>}
        </div>

        {Icon && (
          <div
            className="grid place-items-center rounded-2xl h-11 w-11 shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3"
            style={{ background: `${accent}14`, color: accent, border: `1px solid ${accent}26` }}
          >
            <Icon size={20} />
          </div>
        )}
      </div>
    </motion.div>
  )
}
