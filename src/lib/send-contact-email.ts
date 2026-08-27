import { contactEmail } from '@/data/landing'
import { createServiceClient } from '@/lib/supabase/admin'
import type { ContactFormValues } from '@/types/landing'

export type SendContactResult = {
  ok: boolean
  error?: string
  /** When set, the browser must finish delivery (FormSubmit blocks Vercel IPs). */
  deliverViaBrowser?: boolean
  /** Inbox for browser FormSubmit delivery. */
  to?: string
}

/**
 * Escapes plain text for safe inclusion in HTML email bodies.
 * @param value - Raw user-supplied string
 */
const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

/**
 * Builds plain-text and HTML bodies for a contact inquiry.
 * @param values - Contact form payload
 */
const buildBodies = (values: ContactFormValues) => {
  const text = [
    values.body.trim(),
    '',
    '—',
    `Name: ${values.name.trim()}`,
    `Company: ${values.companyName.trim()}`,
    `Email: ${values.email.trim()}`,
  ].join('\n')

  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; color: #1a1a1a; line-height: 1.5;">
        <p>${escapeHtml(values.body.trim()).replaceAll('\n', '<br />')}</p>
        <hr />
        <p><strong>Name:</strong> ${escapeHtml(values.name.trim())}</p>
        <p><strong>Company:</strong> ${escapeHtml(values.companyName.trim())}</p>
        <p><strong>Email:</strong> ${escapeHtml(values.email.trim())}</p>
      </body>
    </html>
  `

  return { text, html }
}

/**
 * Persists the inquiry in Supabase (best-effort; missing table must not block send).
 * @param values - Contact form payload
 */
const storeInquiry = async (values: ContactFormValues) => {
  try {
    const supabase = createServiceClient()
    const { error } = await supabase.from('contact_inquiries').insert({
      name: values.name.trim(),
      company_name: values.companyName.trim(),
      email: values.email.trim(),
      subject: values.subject.trim(),
      body: values.body.trim(),
    })
    if (error) {
      console.error('contact_inquiries insert failed:', error.message)
    }
  } catch (error) {
    console.error('contact_inquiries store failed:', error)
  }
}

/**
 * Sends via Brevo transactional API when BREVO_API_KEY is configured.
 * @param values - Contact form payload
 * @param to - Destination inbox
 */
const sendWithBrevo = async (
  values: ContactFormValues,
  to: string,
): Promise<SendContactResult> => {
  const apiKey = process.env.BREVO_API_KEY?.trim()
  if (!apiKey) return { ok: false, error: 'Brevo is not configured' }

  const fromEmail =
    process.env.CONTACT_FROM_EMAIL?.trim() || 'noreply@integratetechnotrade.com'
  const fromName = process.env.CONTACT_FROM_NAME?.trim() || 'Integrate Techno Trade'
  const { text, html } = buildBodies(values)
  const subject = values.subject.trim() || 'Website inquiry'

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: to }],
      replyTo: { email: values.email.trim(), name: values.name.trim() },
      subject: `[Contact] ${subject}`,
      htmlContent: html,
      textContent: text,
    }),
  })

  if (!response.ok) {
    const detail = await response.text()
    return {
      ok: false,
      error: detail.slice(0, 300) || `Brevo error (${response.status})`,
    }
  }

  return { ok: true }
}

/**
 * Sends via Resend when RESEND_API_KEY is configured.
 * @param values - Contact form payload
 * @param to - Destination inbox
 */
const sendWithResend = async (
  values: ContactFormValues,
  to: string,
): Promise<SendContactResult> => {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return { ok: false, error: 'Resend is not configured' }

  const fromEmail =
    process.env.CONTACT_FROM_EMAIL?.trim() || 'Integrate Techno Trade <onboarding@resend.dev>'
  const { text, html } = buildBodies(values)
  const subject = values.subject.trim() || 'Website inquiry'

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail.includes('<')
        ? fromEmail
        : `Integrate Techno Trade <${fromEmail}>`,
      to: [to],
      reply_to: values.email.trim(),
      subject: `[Contact] ${subject}`,
      html,
      text,
    }),
  })

  if (!response.ok) {
    const detail = await response.text()
    return {
      ok: false,
      error: detail.slice(0, 300) || `Resend error (${response.status})`,
    }
  }

  return { ok: true }
}

/**
 * Stores the inquiry and delivers email via Brevo/Resend, or signals browser FormSubmit.
 * FormSubmit must run in the browser — their CDN returns 403 from Vercel server IPs.
 * @param values - Validated contact form values
 */
export const sendContactEmail = async (
  values: ContactFormValues,
): Promise<SendContactResult> => {
  const to = process.env.CONTACT_TO_EMAIL?.trim() || contactEmail.trim()

  if (!to) {
    return { ok: false, error: 'Contact destination email is not configured' }
  }

  await storeInquiry(values)

  if (process.env.BREVO_API_KEY?.trim()) {
    return sendWithBrevo(values, to)
  }

  if (process.env.RESEND_API_KEY?.trim()) {
    return sendWithResend(values, to)
  }

  return { ok: true, deliverViaBrowser: true, to }
}
