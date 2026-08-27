import type { ContactFormValues } from '@/types/landing'

export type ContactSendResult = {
  ok: boolean
  error?: string
}

/**
 * Posts a contact inquiry through FormSubmit from the browser (valid Origin).
 * Server-side FormSubmit is blocked by their CDN with 403 on Vercel.
 * @param values - Contact form payload
 * @param to - Destination inbox
 */
export const sendContactViaFormSubmitBrowser = async (
  values: ContactFormValues,
  to: string,
): Promise<ContactSendResult> => {
  const subject = values.subject.trim() || 'Website inquiry'

  const response = await fetch(
    `https://formsubmit.co/ajax/${encodeURIComponent(to)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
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
        `Check ${to} for a FormSubmit “Activate Form” email, click the link once, ` +
        'then submit again.',
    }
  }

  const success = payload?.success === true || payload?.success === 'true'
  if (!response.ok || !success) {
    return {
      ok: false,
      error: message || `Email provider error (${response.status})`,
    }
  }

  return { ok: true }
}
