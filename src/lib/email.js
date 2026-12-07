// EmailJS client-side sending (no backend).
import emailjs from '@emailjs/browser'

/**
 * Send a candidate email via EmailJS.
 * @param {Object} cfg  emailjs config { serviceId, acceptTemplateId, rejectTemplateId, publicKey, fromName, fromEmail }
 * @param {Object} payload { type:'acceptance'|'rejection', toEmail, toName, subject, body }
 */
export async function sendCandidateEmail(cfg, payload) {
  if (!cfg?.serviceId || !cfg?.publicKey) {
    throw new Error('EmailJS is not configured. Add Service ID and Public Key in Settings.')
  }
  const templateId = payload.type === 'acceptance' ? cfg.acceptTemplateId : cfg.rejectTemplateId
  if (!templateId) throw new Error(`No ${payload.type} template ID configured in Settings.`)

  // Send a generous set of param names so the EmailJS template's "To email"
  // and body fields resolve regardless of which variable name was used there.
  const templateParams = {
    to_name: payload.toName,
    to_email: payload.toEmail,
    email: payload.toEmail,
    recipient: payload.toEmail,
    user_email: payload.toEmail,
    subject: payload.subject,
    message: payload.body,
    from_name: cfg.fromName || 'HR Team',
    reply_to: cfg.fromEmail || '',
  }

  try {
    const res = await emailjs.send(cfg.serviceId, templateId, templateParams, { publicKey: cfg.publicKey })
    return { ok: res.status === 200, status: res.status, text: res.text }
  } catch (err) {
    // EmailJS rejects with an EmailJSResponseStatus { status, text } — NOT an
    // Error, so err.message is undefined. Surface the real reason.
    const reason =
      err?.text ||
      err?.message ||
      (typeof err === 'string' ? err : '') ||
      `EmailJS request failed (status ${err?.status ?? 'unknown'})`
    throw new Error(reason)
  }
}

export async function testEmail(cfg) {
  return sendCandidateEmail(cfg, {
    type: 'acceptance',
    toEmail: cfg.fromEmail || 'test@example.com',
    toName: 'Test Recipient',
    subject: 'TalentHR — Test Email',
    body: 'This is a test email from your TalentHR portal. EmailJS is working correctly.',
  })
}
