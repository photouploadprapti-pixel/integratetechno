'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import { sendContactViaFormSubmitBrowser } from '@/lib/formsubmit-browser'
import type { ContactFormValues } from '@/types/landing'

const initialValues: ContactFormValues = {
  name: '',
  companyName: '',
  email: '',
  subject: '',
  body: '',
}

type ContactFormProps = {
  /** Destination email used for browser FormSubmit delivery. */
  contactEmail: string
  /**
   * Called synchronously at submit start (same click gesture).
   * Use for brochure / download openers that would otherwise be popup-blocked.
   */
  onBeforeSend?: (values: ContactFormValues) => void
  /** Called after a successful send. */
  onSuccess?: (values: ContactFormValues) => void
  /** Optional className for the outer form wrapper. */
  className?: string
  /** Submit button label when idle. */
  submitLabel?: string
}

/**
 * Shared Contact Us form (Name, Company Name, Email, Subject, Body).
 * Uses `/api/contact` first, then browser FormSubmit when no server mail API is configured.
 * @param contactEmail - Destination inbox for browser delivery
 * @param onBeforeSend - Optional sync callback at submit start (user gesture)
 * @param onSuccess - Optional callback after a successful send
 * @param className - Optional wrapper class
 * @param submitLabel - Idle submit button text
 */
export const ContactForm = ({
  contactEmail,
  onBeforeSend,
  onSuccess,
  className,
  submitLabel = 'Send',
}: ContactFormProps) => {
  const [values, setValues] = useState<ContactFormValues>(initialValues)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  /**
   * Stores the inquiry via API, then delivers email (server provider or browser FormSubmit).
   * @param event - Submit event from the contact form
   */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    setSubmitting(true)
    setError('')
    setSent(false)

    // Keep brochure / download openers inside the same click gesture.
    onBeforeSend?.(values)

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })

      const payload = (await response.json().catch(() => null)) as {
        error?: string
        deliverViaBrowser?: boolean
        to?: string | null
      } | null

      if (!response.ok) {
        setError(payload?.error || 'Failed to send your message. Please try again.')
        return
      }

      if (payload?.deliverViaBrowser) {
        const to = (payload.to || contactEmail).trim()
        const delivered = await sendContactViaFormSubmitBrowser(values, to)
        if (!delivered.ok) {
          setError(delivered.error || 'Failed to send your message. Please try again.')
          return
        }
      }

      onSuccess?.(values)
      setSent(true)
      setValues(initialValues)
    } catch {
      setError('Network error while sending. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={className ?? 'flex flex-col gap-4'} onSubmit={handleSubmit}>
      <p className="sr-only">Messages are delivered to {contactEmail}</p>

      <label className="flex flex-col gap-1.5 text-sm font-light text-[#1a1a1a]">
        Name:
        <input
          required
          type="text"
          placeholder="Enter Your Name.."
          value={values.name}
          onChange={(event) => setValues({ ...values, name: event.target.value })}
          className="min-h-12 rounded-[10px] border-2 border-[#e6e6e6] px-3 text-base outline-none transition-colors focus:border-[#0c29ab]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-light text-[#1a1a1a]">
        Company Name:
        <input
          required
          type="text"
          placeholder="Enter Your Company Name.."
          value={values.companyName}
          onChange={(event) =>
            setValues({ ...values, companyName: event.target.value })
          }
          className="min-h-12 rounded-[10px] border-2 border-[#e6e6e6] px-3 text-base outline-none transition-colors focus:border-[#0c29ab]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-light text-[#1a1a1a]">
        Email:
        <input
          required
          type="email"
          placeholder="Enter Your Email.."
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
          className="min-h-12 rounded-[10px] border-2 border-[#e6e6e6] px-3 text-base outline-none transition-colors focus:border-[#0c29ab]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-light text-[#1a1a1a]">
        Subject:
        <input
          required
          type="text"
          placeholder="Enter Subject..."
          value={values.subject}
          onChange={(event) => setValues({ ...values, subject: event.target.value })}
          className="min-h-12 rounded-[10px] border-2 border-[#e6e6e6] px-3 text-base outline-none transition-colors focus:border-[#0c29ab]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-light text-[#1a1a1a]">
        Body:
        <textarea
          required
          rows={5}
          placeholder="Write your message..."
          value={values.body}
          onChange={(event) => setValues({ ...values, body: event.target.value })}
          className="rounded-[10px] border-2 border-[#e6e6e6] px-3 py-3 text-base outline-none transition-colors focus:border-[#0c29ab]"
        />
      </label>

      {error ? (
        <p className="rounded-xl bg-[#ef2f15]/10 px-3 py-2 text-sm text-[#ef2f15]">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-[20px] bg-[#0c29ab] px-8 text-base font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto sm:self-start"
      >
        {submitting ? 'Sending…' : sent ? 'Mail Sent!' : submitLabel}
      </button>
    </form>
  )
}
