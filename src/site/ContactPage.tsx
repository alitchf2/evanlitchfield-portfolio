import { useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  contactFields,
  MESSAGE_MAX,
  type ContactField,
} from '../shared/content/contact.ts'
import { SendError, useContact } from './contact.ts'
import HumanCheck from './HumanCheck.tsx'

type Values = Record<ContactField, string>
const EMPTY: Values = { name: '', email: '', subject: '', message: '' }
const ORDER: ContactField[] = ['name', 'email', 'subject', 'message']

function problemWith(field: ContactField, value: string): string | null {
  const result = contactFields[field].safeParse(value)
  return result.success ? null : result.error.issues[0].message
}

const note = (
  <p className="text-muted max-w-prose">
    To get in touch with Evan, send a message here or use the email address in{' '}
    <Link to="/resume" className="text-ink underline underline-offset-4">
      his resume
    </Link>
    .
  </p>
)

export default function ContactPage() {
  const contact = useContact()
  const [values, setValues] = useState<Values>(EMPTY)
  // Errors show once a field has been left, so nobody is scolded while typing.
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({})
  const [serverProblem, setServerProblem] = useState<{ field?: ContactField; text: string } | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [checkRound, setCheckRound] = useState(0)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const status = useRef<HTMLParagraphElement>(null)
  const inputs = useRef<Partial<Record<ContactField, HTMLInputElement | HTMLTextAreaElement | null>>>({})

  const problems = Object.fromEntries(
    ORDER.map((field) => [field, problemWith(field, values[field])]),
  ) as Record<ContactField, string | null>
  const valid = ORDER.every((field) => !problems[field])
  const ready = valid && token !== null && !sending

  if (!contact) {
    return (
      <Shell>
        {note}
        <p className="mt-6">The contact form isn't available yet.</p>
      </Shell>
    )
  }

  const change = (field: ContactField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (serverProblem?.field === field) setServerProblem(null)
  }

  const send = async () => {
    if (!ready) return
    setSending(true)
    setServerProblem(null)
    try {
      await contact.send({ ...values, token })
      setSent(true)
      setValues(EMPTY)
      setTouched({})
    } catch (error) {
      const problem =
        error instanceof SendError
          ? { field: error.field, text: error.message }
          : { text: "Your message couldn't be sent. Please try again in a few minutes." }
      setServerProblem(problem)
      if (!(error instanceof SendError) || error.retryCheck) {
        setToken(null)
        setCheckRound((round) => round + 1)
      }
      if (problem.field) inputs.current[problem.field]?.focus()
      else status.current?.focus()
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <Shell>
        <div className="max-w-prose space-y-6">
          <p ref={(element) => element?.focus()} tabIndex={-1} role="status" className="text-xl">
            Thank you. Your message has been sent to Evan.
          </p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setSent(false)
              setToken(null)
              setCheckRound((round) => round + 1)
            }}
          >
            Send another message
          </button>
        </div>
      </Shell>
    )
  }

  const errorFor = (field: ContactField) =>
    serverProblem?.field === field ? serverProblem.text : touched[field] ? problems[field] : null

  return (
    <Shell>
      {note}
      <form
        noValidate
        className="mt-10 grid max-w-2xl gap-6"
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Name" error={errorFor('name')}>
            {(props) => (
              <input
                {...props}
                ref={(element) => void (inputs.current.name = element)}
                autoComplete="name"
                maxLength={100}
                value={values.name}
                onChange={(event) => change('name', event.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              />
            )}
          </Field>
          <Field label="Email" error={errorFor('email')}>
            {(props) => (
              <input
                {...props}
                ref={(element) => void (inputs.current.email = element)}
                type="email"
                autoComplete="email"
                spellCheck={false}
                maxLength={254}
                value={values.email}
                onChange={(event) => change('email', event.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              />
            )}
          </Field>
        </div>
        <Field label="Subject" error={errorFor('subject')}>
          {(props) => (
            <input
              {...props}
              ref={(element) => void (inputs.current.subject = element)}
              maxLength={150}
              value={values.subject}
              onChange={(event) => change('subject', event.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, subject: true }))}
            />
          )}
        </Field>
        <Field label="Message" error={errorFor('message')}>
          {(props) => (
            <textarea
              {...props}
              ref={(element) => void (inputs.current.message = element)}
              rows={8}
              maxLength={MESSAGE_MAX}
              value={values.message}
              onChange={(event) => change('message', event.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, message: true }))}
            />
          )}
        </Field>
        <HumanCheck key={checkRound} siteKey={contact.siteKey} onPass={setToken} />
        <p ref={status} tabIndex={-1} role="alert" className="text-bulb empty:hidden focus:outline-none">
          {serverProblem && !serverProblem.field ? serverProblem.text : ''}
        </p>
        <div>
          <button type="submit" className="button" disabled={!ready}>
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </form>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="page gutter">
      <div className="mx-auto max-w-5xl">
        <h1 className="page-title">Contact</h1>
        {children}
      </div>
    </div>
  )
}

interface ControlProps {
  id: string
  className: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
  required: true
}

function Field({ label, error, children }: {
  label: string
  error: string | null
  children: (props: ControlProps) => ReactNode
}) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="grid content-start gap-2">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children({
        id,
        className: `contact-input${error ? ' invalid' : ''}`,
        'aria-invalid': !!error,
        'aria-describedby': error ? errorId : undefined,
        required: true,
      })}
      {error && (
        <p id={errorId} className="text-bulb text-sm">
          {error}
        </p>
      )}
    </div>
  )
}
