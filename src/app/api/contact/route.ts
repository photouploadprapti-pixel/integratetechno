import { NextResponse } from 'next/server'

import { sendContactEmail } from '@/lib/send-contact-email'
import type { ContactFormValues } from '@/types/landing'

/**
 * Reads a trimmed string field from an unknown JSON body.
 * @param value - Raw field value
 */
const asTrimmedString = (value: unknown) =>
  typeof value === 'string' ? value.trim() : ''

/**
 * Public contact endpoint — stores the inquiry and sends email (or signals browser delivery).
 */
export const POST = async (request: Request) => {
  try {
    const body = (await request.json()) as Partial<ContactFormValues>
    const values: ContactFormValues = {
      name: asTrimmedString(body.name),
      companyName: asTrimmedString(body.companyName),
      email: asTrimmedString(body.email),
      subject: asTrimmedString(body.subject),
      body: asTrimmedString(body.body),
    }

    if (
      !values.name ||
      !values.companyName ||
      !values.email ||
      !values.subject ||
      !values.body
    ) {
      return NextResponse.json(
        { error: 'Please fill in all contact fields.' },
        { status: 400 },
      )
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 },
      )
    }

    const result = await sendContactEmail(values)
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'Failed to send message.' },
        { status: 502 },
      )
    }

    return NextResponse.json({
      ok: true,
      deliverViaBrowser: Boolean(result.deliverViaBrowser),
      to: result.to || null,
    })
  } catch {
    return NextResponse.json(
      { error: 'Unexpected error while sending your message.' },
      { status: 500 },
    )
  }
}
