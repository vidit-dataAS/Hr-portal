import React, { createContext, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react'

// ---- Badge ---------------------------------------------------------------
// Honest status hues: emerald / amber / slate so decisions read at a glance.
const badgeColors = {
  success: 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/30', // Strong Hire / Accepted
  warning: 'bg-amber-500/10 text-amber-700 border border-amber-500/30',       // Consider / Pending
  danger:  'bg-slate-500/10 text-slate-600 border border-slate-400/40',       // Reject / Rejected
  primary: 'bg-azure-500/10 text-azure-700 border border-azure-500/30',
  neutral: 'bg-slate-500/8 text-muted border border-border',
}
export function Badge({ children, color = 'neutral', className = '' }) {
  return <span className={`chip ${badgeColors[color]} ${className}`}>{children}</span>
}

export function recColor(rec) {
  if (rec === 'Strong Hire') return 'success'
  if (rec === 'Consider') return 'warning'
  if (rec === 'Reject') return 'danger'
  return 'neutral'
}
export function statusColor(status) {
  if (status === 'Accepted') return 'success'
  if (status === 'Rejected') return 'danger'
  if (status === 'Pending') return 'warning'
  return 'neutral'
}

// ---- Progress ------------------------------------------------------------
export function Progress({ value = 0, className = '', color = 'bg-primary' }) {
  return (
    <div className={`h-2 w-full rounded-full bg-border/60 overflow-hidden ${className}`}>
      <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

// ---- Tabs ----------------------------------------------------------------
const TabsCtx = createContext(null)
export function Tabs({ tabs, value, onChange, children }) {
  return (
    <TabsCtx.Provider value={{ value, onChange }}>
      <div className="flex gap-1 border-b border-border mb-4 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
              value === t.value ? 'border-primary text-txt' : 'border-transparent text-muted hover:text-txt'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {children}
    </TabsCtx.Provider>
  )
}

// ---- Modal / Dialog ------------------------------------------------------
export function Modal({ open, onClose, title, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])


  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className={`relative card w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[88vh] flex flex-col shadow-2xl`}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold text-txt">{title}</h3>
              <button onClick={onClose} aria-label="Close" className="text-muted hover:text-txt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">{children}</div>
            {footer && <div className="px-5 py-4 border-t border-border flex justify-end gap-2">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

// ---- Sheet (slide-over) --------------------------------------------------
export function Sheet({ open, onClose, title, children, width = 'max-w-2xl' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            className={`absolute right-0 top-0 h-full w-full ${width} bg-card border-l border-border flex flex-col shadow-2xl`}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold text-txt">{title}</h3>
              <button onClick={onClose} aria-label="Close" className="text-muted hover:text-txt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

// ---- Tooltip -------------------------------------------------------------
export function Tooltip({ label, children }) {
  const [show, setShow] = useState(false)
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {children}
      {show && (
        <span role="tooltip" className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 whitespace-nowrap rounded bg-bg border border-border px-2 py-1 text-xs text-txt shadow-lg">
          {label}
        </span>
      )}
    </span>
  )
}

// ---- Toasts --------------------------------------------------------------
const toastIcon = { success: CheckCircle2, warning: AlertTriangle, error: XCircle, info: Info }
const toastColor = {
  success: 'border-emerald-500/40 text-emerald-700',
  warning: 'border-amber-500/40 text-amber-700',
  error:   'border-red-400/50 text-red-600',
  info:    'border-azure-500/40 text-azure-700',
}
export function ToastContainer({ toasts, onDismiss }) {
  return createPortal(
    <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 w-80">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = toastIcon[t.type] || Info
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className={`card border ${toastColor[t.type]} px-4 py-3 flex items-start gap-3 shadow-xl`}
            >
              <Icon size={18} className="mt-0.5 shrink-0" />
              <p className="text-sm text-txt flex-1">{t.message}</p>
              <button onClick={() => onDismiss(t.id)} aria-label="Dismiss" className="text-muted hover:text-txt">
                <X size={14} />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>,
    document.body
  )
}

// ---- Empty state ---------------------------------------------------------
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      {Icon && (
        <div className="mb-4 rounded-2xl bg-primary/10 border border-primary/20 p-4">
          <Icon size={32} className="text-primary" />
        </div>
      )}
      <h3 className="font-semibold text-txt">{title}</h3>
      {description && <p className="text-sm text-muted mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ---- Skeleton ------------------------------------------------------------
export function Skeleton({ className = '' }) {
  return <div className={`skeleton rounded-md ${className}`} />
}

// ---- Toggle / Switch -----------------------------------------------------
export function Switch({ checked, onChange, label }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${checked ? 'bg-primary' : 'bg-border'}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
      />
    </button>
  )
}
