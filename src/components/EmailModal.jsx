import React, { useEffect, useState } from 'react'
import { Mail, Send, Loader2 } from 'lucide-react'
import { Modal } from './ui.jsx'
import { useApp } from '../context/AppContext.jsx'

/**
 * Email preview + edit + send modal. type is 'acceptance' | 'rejection'.
 * Pre-fills from the candidate's AI-drafted email.
 */
export default function EmailModal({ open, onClose, candidate, type }) {
  const { sendEmail, settings } = useApp()
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!candidate) return
    if (type === 'acceptance') {
      setSubject(candidate.acceptanceSubject || `Great news about your ${candidate.appliedRole} application`)
      setBody(candidate.acceptanceEmail || defaultAccept(candidate, settings))
    } else {
      setSubject(candidate.rejectionSubject || `Update on your ${candidate.appliedRole} application`)
      setBody(candidate.rejectionEmail || defaultReject(candidate, settings))
    }
  }, [candidate, type, settings])

  const onSend = async () => {
    setSending(true)
    const res = await sendEmail(candidate.id, type, { subject, body })
    setSending(false)
    if (res.ok) onClose()
  }

  if (!candidate) return null
  const accent = type === 'acceptance' ? 'text-success' : 'text-warning'

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={
        <span className="flex items-center gap-2">
          <Mail size={18} className={accent} />
          {type === 'acceptance' ? 'Acceptance Email' : 'Rejection Email'} — {candidate.name}
        </span>
      }
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={onSend} disabled={sending} className={type === 'acceptance' ? 'btn-success' : 'btn-primary'}>
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send Email
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3 text-xs text-muted">
          <span>To: <span className="text-txt">{candidate.email || '—'}</span></span>
          <span>From: <span className="text-txt">{settings.emailjs?.fromName} &lt;{settings.emailjs?.fromEmail}&gt;</span></span>
        </div>
        <div>
          <label className="label">Subject</label>
          <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </div>
        <div>
          <label className="label">Body (editable)</label>
          <textarea className="input min-h-[260px] resize-y leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
        {(!settings.emailjs?.serviceId || !settings.emailjs?.publicKey) && (
          <p className="text-xs text-warning">
            ⚠ EmailJS isn't configured in Settings — sending will fail. The draft is still saved and the decision is recorded.
          </p>
        )}
      </div>
    </Modal>
  )
}

function defaultAccept(c, settings) {
  return `Dear ${c.name},

Thank you for applying for the ${c.appliedRole} position at ${settings.company?.name}. We were impressed by ${c.strengths?.[0] || 'your background'} and would love to move you forward to the interview stage.

Our team will reach out shortly to schedule a conversation. We're excited to learn more about you.

Best regards,
${settings.company?.hrManager || 'HR Team'}
${settings.company?.name}`
}

function defaultReject(c, settings) {
  return `Dear ${c.name},

Thank you for your interest in the ${c.appliedRole} role at ${settings.company?.name} and for the time you invested in your application. While we were genuinely impressed by ${c.strengths?.[0] || 'your experience'}, we have decided to move forward with other candidates whose profiles more closely match our current needs.

We encourage you to apply for future openings that fit your strengths. We wish you the very best in your search.

Warm regards,
${settings.company?.hrManager || 'HR Team'}
${settings.company?.name}`
}
