import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Briefcase,
  Inbox,
  Database,
  Settings as SettingsIcon,
  Menu,
  X,
  Download,
  Upload,
  Sparkles,
  AlertCircle,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'jobs',      label: 'Job Postings', icon: Briefcase },
  { key: 'inbox',     label: 'CV Inbox',     icon: Inbox },
  { key: 'candidates',label: 'Candidates',   icon: Database },
  { key: 'settings',  label: 'Settings',     icon: SettingsIcon },
]

const sidebarStyle = {
  background:
    'radial-gradient(120% 80% at 0% 0%, rgba(30,107,255,0.22) 0%, transparent 46%),' +
    'linear-gradient(180deg, #13304A 0%, #0E2539 52%, #0A1B2A 100%)',
  borderRight: '1px solid rgba(255,255,255,0.06)',
}

const headerStyle = {
  background: 'rgba(238, 242, 248, 0.72)',
  backdropFilter: 'blur(22px) saturate(140%)',
  WebkitBackdropFilter: 'blur(22px) saturate(140%)',
  borderBottom: '1px solid #E2E8F2',
}

export default function Layout({ page, setPage, children }) {
  const { settings, exportToExcel, importFromExcel, candidates } = useApp()
  const [mobileOpen, setMobileOpen] = useState(false)
  const importRef = React.useRef(null)

  const keysMissing = !settings.groqApiKey
  const displayName = settings.company?.hrManager || 'HR'
  const initials = displayName
    .split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'HR'

  const Sidebar = (
    <aside className="flex h-full w-64 flex-col" style={sidebarStyle}>
      {/* Logo — TalentHR (custom inline mark + wordmark) */}
      <div className="flex items-center justify-center px-4 pt-6 pb-5 relative">
        {settings.company?.logoUrl ? (
          <img
            src={settings.company.logoUrl}
            alt={settings.company?.name || 'TalentHR'}
            className="w-auto object-contain"
            style={{ maxHeight: 84, maxWidth: '88%' }}
          />
        ) : (
          <svg viewBox="0 0 250 64" role="img" aria-label="TalentHR" style={{ height: 44, width: 'auto', maxWidth: '92%' }}>
            <g>
              <circle cx="32" cy="8" r="4.4" fill="#34D399" />
              <path d="M32 15 L10 56 L21 56 L32 33 Z" fill="#4D85FF" />
              <path d="M32 15 L54 56 L43 56 L32 33 Z" fill="#1E6BFF" />
              <rect x="18" y="43" width="28" height="6" rx="3" fill="#7BA6FF" />
            </g>
            <text x="70" y="42" fontFamily="Sora, Inter, sans-serif" fontWeight="700" fontSize="30" letterSpacing="-0.8">
              <tspan fill="#F3F7FC">Talent</tspan><tspan fill="#4D85FF" dx="3">HR</tspan>
            </text>
          </svg>
        )}
      </div>

      {/* Separator */}
      <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.14), transparent)' }} />

      {/* Nav */}
      <nav className="flex-1 px-3 py-5 space-y-1">
        {NAV.map((item) => {
          const active = page === item.key
          return (
            <button
              key={item.key}
              onClick={() => { setPage(item.key); setMobileOpen(false) }}
              className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-display transition-all duration-200 ${
                active
                  ? 'text-white font-semibold'
                  : 'text-slate-400 font-medium hover:text-white hover:bg-white/[0.06]'
              }`}
              style={active ? {
                background: 'linear-gradient(135deg, rgba(30,107,255,0.22) 0%, rgba(30,107,255,0.08) 100%)',
                border: '1px solid rgba(30,107,255,0.32)',
                boxShadow: '0 6px 20px -6px rgba(30,107,255,0.45)',
              } : {
                background: 'transparent',
                border: '1px solid transparent',
              }}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full"
                  style={{ background: 'linear-gradient(180deg, #34D399, #1E6BFF)' }}
                />
              )}
              <item.icon size={17} style={active ? { color: '#6AA0FF' } : undefined} />
              <span>{item.label}</span>
              {item.key === 'settings' && keysMissing && (
                <AlertCircle size={13} className="ml-auto text-amber-400 animate-pulse" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Bottom actions */}
      <div className="p-3 space-y-2" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <button
          onClick={exportToExcel}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-200 bg-white/[0.06] border border-white/10 hover:bg-white/[0.12] hover:text-white transition-colors"
        >
          <Download size={13} /> Export Excel
        </button>
        <button
          onClick={() => importRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <Upload size={13} /> Import Excel
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => e.target.files[0] && importFromExcel(e.target.files[0]).catch(() => {})}
        />
        <p className="text-center text-[10px] text-slate-500 pt-1 font-mono tracking-wide">
          {candidates.length} candidates in DB
        </p>
      </div>
    </aside>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-bg relative">

      {/* ── Desktop sidebar ── */}
      <div className="hidden md:block relative" style={{ zIndex: 10 }}>{Sidebar}</div>

      {/* ── Mobile drawer ── */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-40 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.div
              id="mobile-nav"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 280, damping: 30 }}
              className="absolute left-0 top-0 h-full"
            >
              {Sidebar}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Content column ── */}
      <div className="flex flex-1 flex-col overflow-hidden relative" style={{ zIndex: 10 }}>

        {/* Top bar */}
        <header className="flex h-16 items-center justify-between px-4 md:px-6" style={headerStyle}>
          <div className="flex items-center gap-3">
            <button
              className="md:hidden text-muted hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <div>
              <p className="hidden sm:block text-[10px] text-muted font-semibold uppercase tracking-[0.18em]">
                {settings.company?.name}
              </p>
              <h1 className="text-lg font-bold capitalize text-txt font-display tracking-tight leading-tight">
                {NAV.find((n) => n.key === page)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {keysMissing && (
              <button
                onClick={() => setPage('settings')}
                className="hidden sm:flex chip bg-amber-500/10 text-amber-600 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
              >
                <AlertCircle size={13} /> Add Groq API key
              </button>
            )}
            <div
              className="chip font-mono text-[11px] tracking-tight"
              style={{
                color: '#145AE0',
                background: 'rgba(30,107,255,0.08)',
                border: '1px solid rgba(30,107,255,0.24)',
              }}
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70 animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              <Sparkles size={12} />
              {settings.groqModel?.split('/').pop() || 'Groq'}
            </div>
            <div
              className="grid h-9 w-9 place-items-center rounded-full text-xs font-bold text-white select-none font-display"
              title={displayName}
              style={{
                background: 'linear-gradient(135deg, #2F7BFF, #1B4D77)',
                boxShadow: '0 4px 14px -2px rgba(30,107,255,0.5)',
              }}
            >
              {initials}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="p-4 md:p-6"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  )
}
