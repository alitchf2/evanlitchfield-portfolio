import { createContext, useContext } from 'react'
import type { ContactField, ContactForm } from '../shared/content/contact.ts'

/** Why a message wasn't sent, in words for the visitor. */
export class SendError extends Error {
  /** The form field at fault, if one is. */
  readonly field?: ContactField
  /** The bot check has to be done again. */
  readonly retryCheck: boolean
  constructor(message: string, options: { field?: ContactField; retryCheck?: boolean } = {}) {
    super(message)
    this.name = 'SendError'
    this.field = options.field
    this.retryCheck = options.retryCheck ?? false
  }
}

export interface ContactSetup {
  send(form: ContactForm): Promise<void>
  /** Cloudflare Turnstile's public key. Null shows a stand-in check for local testing. */
  siteKey: string | null
}

/** Null until the contact form is set up (AWS guide, part E). */
export const ContactContext = createContext<ContactSetup | null>(null)
export const useContact = () => useContext(ContactContext)

const fields = new Set<string>(['name', 'email', 'subject', 'message'])

export function createContactSender(apiUrl: string): ContactSetup['send'] {
  return async (form) => {
    let response: Response
    try {
      response = await fetch(`${apiUrl.replace(/\/$/, '')}/contact`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
        signal: AbortSignal.timeout(30_000),
      })
    } catch {
      throw new SendError("Your message couldn't be sent. Check your connection and try again.")
    }
    if (response.ok) return
    const body = (await response.json().catch(() => ({}))) as {
      message?: string
      field?: string
      retryCheck?: boolean
      issues?: { path: (string | number)[] }[]
    }
    const field = body.field ?? body.issues?.[0]?.path[0]
    if (response.status === 429) {
      throw new SendError('Too many messages are being sent right now. Please try again in a minute.', {
        retryCheck: true,
      })
    }
    if (response.status < 500 && body.message) {
      throw new SendError(body.message, {
        field: typeof field === 'string' && fields.has(field) ? (field as ContactField) : undefined,
        retryCheck: body.retryCheck,
      })
    }
    throw new SendError("Your message couldn't be sent. Please try again in a few minutes.", {
      retryCheck: true,
    })
  }
}

/** Local development: pretends to send, and lets tests try the error paths. */
export function createMockSender(): ContactSetup['send'] {
  return async (form) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    if (form.email.endsWith('@nomail.example')) {
      throw new SendError("That email address can't receive mail. Check it for typos.", { field: 'email' })
    }
    if (form.subject === 'fail') {
      throw new SendError("Your message couldn't be sent. Please try again in a few minutes.", {
        retryCheck: true,
      })
    }
    console.info('Contact message (not sent, local test):', form)
  }
}
