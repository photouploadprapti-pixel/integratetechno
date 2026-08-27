import { contactEmail } from '@/data/landing'
import type { ContactFormValues } from '@/types/landing'

type SendContactResult = {
  ok: boolean
  error?: string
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
 * Sends via FormSubmit (no API key). First delivery may require inbox activation.
 * @param values - Contact form payload
 * @param to - Destination inbox
 */
const sendWithFormSubmit = async (
  values: ContactFormValues,
  to: string,
): Promise<SendContactResult> => {
  const subject = values.subject.trim() || 'Website inquiry'
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    'https://integratetechnotrade.vercel.app'

  const response = await fetch(
    `https://formsubmit.co/ajax/${encodeURIComponent(to)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: siteUrl,
        Referer: `${siteUrl}/`,
      },
      body: JSON.stringify({
        name: values.name.trim(),
        company: values.companyName.trim(),
        email: values.email.trim(),
        subject,
        message: values.body.trim(),
        _subject: `[Contact] ${subject}`,
        _template: 'table',
        _captcha: 'false',
        _replyto: values.email.trim(),
      }),
    },
  )

  const payload = (await response.json().catch(() => null)) as {
    success?: string | boolean
    message?: string
  } | null

  const message = payload?.message || ''
  if (message.toLowerCase().includes('activation')) {
    return {
      ok: false,
      error:
        `Activate the inbox once: open the FormSubmit email sent to ${to}, ` +
        'click “Activate Form”, then submit again.',
    }
  }

  const success =
    payload?.success === true ||
    payload?.success === 'true'

  if (!response.ok || !success) {
    return {
      ok: false,
      error: message || `Email provider error (${response.status})`,
    }
  }

  return { ok: true }
}

/**
 * Delivers a contact-form inquiry to the configured inbox (server-side only).
 * Prefers Brevo, then Resend, then FormSubmit so mailto is never required.
 * @param values - Validated contact form values
 */
export const sendContactEmail = async (
  values: ContactFormValues,
): Promise<SendContactResult> => {
  const to =
    process.env.CONTACT_TO_EMAIL?.trim() || contactEmail.trim()

  if (!to) {
    return { ok: false, error: 'Contact destination email is not configured' }
  }

  if (process.env.BREVO_API_KEY?.trim()) {
    return sendWithBrevo(values, to)
  }

  if (process.env.RESEND_API_KEY?.trim()) {
    return sendWithResend(values, to)
  }

  return sendWithFormSubmit(values, to)
}
