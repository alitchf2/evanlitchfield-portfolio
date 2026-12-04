import { z } from 'zod'

/** What a visitor sends from the contact page. Shared by the form and the API. */

// One line only, so nothing can be slipped into the email's headers.
const line = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Keep this under ${max} characters`).regex(/^[^\r\n]*$/, 'Use a single line')

export const MESSAGE_MAX = 5000

export const contactFields = {
  name: line(100, 'Enter your name'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address')
    .max(254, 'That email address is too long')
    .pipe(z.email('Enter a valid email address')),
  subject: line(150, 'Enter a subject'),
  message: z
    .string()
    .trim()
    .min(1, 'Enter a message')
    .max(MESSAGE_MAX, 'Keep your message under 5,000 characters'),
}

export const contactSchema = z.object({
  ...contactFields,
  /** The bot check's one-time pass. */
  token: z.string().min(1).max(2048),
})

export type ContactForm = z.infer<typeof contactSchema>
export type ContactField = keyof typeof contactFields

/** A message as owners see it in the admin inbox. */
export interface Message {
  id: string
  name: string
  email: string
  subject: string
  message: string
  /** ISO time. */
  sentAt: string
  read: boolean
  /** False if the email to Evan failed; the message is still kept here. */
  emailed: boolean
}

export interface MessagePage {
  messages: Message[]
  /** Pass back to get older messages. Null when there are no more. */
  next: string | null
}

/** Sortable by time and safe in a web address. */
export const messageIdPattern = /^\d{8}T\d{9}Z-[0-9a-f-]{36}$/

export function newMessageId(now: Date, uuid: string): string {
  return `${now.toISOString().replace(/[-:.]/g, '')}-${uuid}`
}

/** Messages are deleted automatically after this long. */
export const MESSAGE_DAYS = 365
