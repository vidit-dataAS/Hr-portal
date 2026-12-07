import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart, Bar,
  XAxis, YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
  PieChart, Pie, Cell,
  LineChart, Line,
  CartesianGrid,
} from 'recharts'
import {
  FileStack, CheckCircle2, XCircle, Clock, TrendingUp,
  Activity, UserPlus, Mail, Briefcase,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { MetricCard, RadarScores, PipelineStepper, DIMENSIONS } from '../components/widgets.jsx'
import { Badge } from '../components/ui.jsx'

const PIE_COLORS = {
  Accepted: '#0E9F6E', // emerald
  Rejected: '#94A3B8', // slate
  Pending:  '#F59E0B', // amber
}

const tooltipStyle = {
  background:   'rgba(255, 255, 255, 0.98)',
  border:       '1px solid rgba(30,107,255,0.20)',
  borderRadius: 12,
  color:        '#0C1A28',
  fontSize:     12,
  fontFamily:   "'JetBrains Mono', monospace",
  boxShadow:    '0 12px 32px -8px rgba(20,58,92,0.22)',
  backdropFilter: 'blur(12px)',
}

// Stagger variants
const fade = {
  hidden:  { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { type: 'spring', stiffness: 290, damping: 28, delay: i * 0.07 },
  }),
}

function SectionCard({ title, children, className = '', custom = 0 }) {
  return (
    <motion.div
      variants={fade}
      custom={custom}
      initial="hidden"
      animate="visible"
      className={`card p-5 ${className}`}
    >
      {title && (
        <h3 className="font-bold text-txt/90 mb-4 text-sm flex items-center gap-2">{title}</h3>
      )}
      {children}
    </motion.div>
  )
}

export default function Dashboard({ goTo }) {
  const { candidates, history, processingQueue, activity } = useApp()

  const stats = useMemo(() => {
    const total    = candidates.length
    const accepted = candidates.filter((c) => c.status === 'Accepted').length
    const rejected = candidates.filter((c) => c.status === 'Rejected').length
    const pending  = candidates.filter((c) => c.status === 'Pending').length
    const avg      = total
      ? Math.round(candidates.reduce((s, c) => s + (c.matchScore || 0), 0) / total)
      : 0
    return { total, accepted, rejected, pending, avg }
  }, [candidates])

  const avgDims = useMemo(() => {
    const out = {}
    DIMENSIONS.forEach((d) => {
      const vals = candidates.map((c) => Number(c.scores?.[d.key]) || 0).filter(Boolean)
      out[d.key] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
    })
    return out
  }, [candidates])

  const pieData = [
    { name: 'Accepted', value: stats.accepted },
    { name: 'Rejected', value: stats.rejected },
    { name: 'Pending',  value: stats.pending },
  ].filter((d) => d.value > 0)

  const activePipe = processingQueue.find((q) => q.status === 'running')

  return (
    <div className="space-y-6">

      {/* ── Metric cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { icon: FileStack,    label: 'Total CVs',  value: stats.total,     accent: '#1B4D77' },
          { icon: CheckCircle2, label: 'Accepted',   value: stats.accepted,  accent: '#0E9F6E' },
          { icon: XCircle,      label: 'Rejected',   value: stats.rejected,  accent: '#64748B' },
          { icon: Clock,        label: 'Pending',    value: stats.pending,   accent: '#E08A00' },
          { icon: TrendingUp,   label: 'Avg Match',  value: `${stats.avg}%`, accent: '#1E6BFF' },
        ].map((m, i) => (
          <MetricCard key={m.label} {...m} />
        ))}
      </div>

      {/* ── Charts row 1 ── */}
      <div className="grid lg:grid-cols-3 gap-4">
        <SectionCard
          title={<><Activity size={15} className="text-primary" /> CVs Received — Last 7 Days</>}
          className="lg:col-span-2"
          custom={1}
        >
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={history.perDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,38,52,0.06)" vertical={false} />
              <XAxis dataKey="day"  tick={{ fill: '#8795A6', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#8795A6', fontSize: 11, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <RTooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(34,86,117,0.06)' }} />
              <Bar
                dataKey="cvs"
                fill="url(#barGrad)"
                radius={[6, 6, 0, 0]}
              />
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#2F7BFF" stopOpacity={1} />
                  <stop offset="100%" stopColor="#1B4D77" stopOpacity={0.75} />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Decision Ratio" custom={2}>
          {pieData.length ? (
            <>
              <ResponsiveContainer width="100%" height={210}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {pieData.map((d) => (
                      <Cell
                        key={d.name}
                        fill={PIE_COLORS[d.name]}
                        style={{ filter: `drop-shadow(0 0 8px ${PIE_COLORS[d.name]}55)` }}
                      />
                    ))}
                  </Pie>
                  <RTooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-1">
                {Object.entries(PIE_COLORS).map(([k, c]) => (
                  <span key={k} className="flex items-center gap-1.5 text-xs text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: c }} />
                    {k}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted/60 text-center py-16">No decisions yet</p>
          )}
        </SectionCard>
      </div>

      {/* ── Charts row 2 ── */}
      <div className="grid lg:grid-cols-3 gap-4">
        <SectionCard title="Avg Scores by Dimension" custom={3}>
          <RadarScores scores={avgDims} height={250} />
        </SectionCard>

        <SectionCard title="Avg Match Score — Last 30 Days" className="lg:col-span-2" custom={4}>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={history.trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,38,52,0.06)" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: '#8795A6', fontSize: 10 }}
                axisLine={false} tickLine={false}
                interval={4}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: '#8795A6', fontSize: 11, fontFamily: 'Inter' }}
                axisLine={false} tickLine={false}
              />
              <RTooltip contentStyle={tooltipStyle} />
              <defs>
                <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%"   stopColor="#1E6BFF" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>
              <Line
                type="monotone"
                dataKey="avgScore"
                stroke="url(#lineGrad)"
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 5, fill: '#1E6BFF', strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </SectionCard>
      </div>

      {/* ── Pipeline + Activity ── */}
      <div className="grid lg:grid-cols-3 gap-4">
        <SectionCard className="lg:col-span-2" custom={5}
          title={
            <div className="flex items-center justify-between w-full">
              <span className="flex items-center gap-2">
                <Activity size={15} className="text-primary" /> Agent Pipeline Status
              </span>
              {activePipe ? (
                <Badge color="primary">Processing {activePipe.fileName}</Badge>
              ) : (
                <Badge color="neutral">Idle</Badge>
              )}
            </div>
          }
        >
          <PipelineStepper
            nodeStatus={activePipe?.state?.node_status || {}}
            timings={activePipe?.state?.node_timings || {}}
          />
          <p className="text-[11px] text-muted/55 mt-3 leading-relaxed">
            {activePipe
              ? 'Live LangGraph execution — nodes light up as each agent completes.'
              : 'Upload a CV in the CV Inbox to watch the 7-agent LangGraph pipeline run live.'}
          </p>
        </SectionCard>

        <SectionCard title="Recent Activity" custom={6}>
          <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
            {activity.slice(0, 10).map((a) => (
              <div key={a.id} className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0">{activityIcon(a.type)}</span>
                <div className="min-w-0">
                  <p className="text-sm text-txt/90 truncate">{a.text}</p>
                  <p className="text-[10px] text-muted/60">{a.time}</p>
                </div>
              </div>
            ))}
            {activity.length === 0 && (
              <p className="text-sm text-muted/50 py-4 text-center">No activity yet</p>
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  )
}

function activityIcon(type) {
  const map = {
    accept:  <CheckCircle2 size={15} className="text-emerald-600" />,
    reject:  <XCircle      size={15} className="text-slate-500" />,
    analyze: <Activity     size={15} className="text-azure-500" />,
    email:   <Mail         size={15} className="text-primary" />,
    job:     <Briefcase    size={15} className="text-azure-600" />,
  }
  return map[type] || <UserPlus size={15} className="text-muted" />
}
