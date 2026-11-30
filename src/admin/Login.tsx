import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { authMessage, isStrongPassword, PASSWORD_HINT, type Auth } from './auth.ts'

type Step = 'sign-in' | 'first-password' | 'request-reset' | 'finish-reset'

const titles: Record<Step, string> = {
  'sign-in': 'Sign in',
  'first-password': 'Choose your password',
  'request-reset': 'Reset your password',
  'finish-reset': 'Enter your reset code',
}

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  autoComplete: string
  hint?: string
}

function Field({ label, value, onChange, type = 'text', autoComplete, hint }: FieldProps) {
  const hintId = useId()
  return (
    <div className="mt-4">
      <label className="block">
        <span className="font-medium">{label}</span>
        <input
          className="mt-1 block min-h-11 w-full rounded border border-stone-400 bg-white px-3"
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          aria-describedby={hint && hintId}
          required
        />
      </label>
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-stone-600">
          {hint}
        </p>
      )}
    </div>
  )
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="mt-4 min-h-11 underline underline-offset-4" onClick={onClick}>
      {children}
    </button>
  )
}

export default function Login({ auth, onSignedIn }: { auth: Auth; onSignedIn: () => void }) {
  const [step, setStep] = useState<Step>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const go = (next: Step, message = '') => {
    setStep(next)
    setPassword('')
    setRepeat('')
    setCode('')
    setError('')
    setNotice(message)
  }

  const run = async () => {
    const choosing = step === 'first-password' || step === 'finish-reset'
    if (choosing && !isStrongPassword(password)) return setError(PASSWORD_HINT)
    if (choosing && password !== repeat) return setError("The passwords don't match.")
    setBusy(true)
    setError('')
    try {
      switch (step) {
        case 'sign-in':
          if ((await auth.signIn(email, password)) === 'done') onSignedIn()
          else go('first-password')
          break
        case 'first-password':
          await auth.setFirstPassword(password)
          onSignedIn()
          break
        case 'request-reset':
          await auth.requestReset(email)
          go('finish-reset', 'If that email has an account, a code is on its way to it.')
          break
        case 'finish-reset':
          await auth.finishReset(email, code, password)
          go('sign-in', 'Your password was changed. Sign in with the new one.')
      }
    } catch (failure) {
      setError(authMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run()
  }

  const newPasswordFields = (
    <>
      <Field
        label="New password"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        hint={PASSWORD_HINT}
      />
      <Field
        label="Repeat new password"
        type="password"
        value={repeat}
        onChange={setRepeat}
        autoComplete="new-password"
      />
    </>
  )

  return (
    <main className="grid min-h-svh place-items-center bg-stone-200 p-4 text-stone-900">
      <form className="w-full max-w-md rounded-lg bg-stone-50 p-6 sm:p-8" onSubmit={submit}>
        <p className="text-stone-600">evanlitchfield.com admin</p>
        <h1 className="text-2xl font-semibold">{titles[step]}</h1>
        {notice && (
          <p className="mt-4" role="status">
            {notice}
          </p>
        )}

        {(step === 'sign-in' || step === 'request-reset') && (
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="username"
          />
        )}
        {step === 'sign-in' && (
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
        )}
        {step === 'finish-reset' && (
          <Field
            label="Code from the email"
            value={code}
            onChange={setCode}
            autoComplete="one-time-code"
          />
        )}
        {(step === 'first-password' || step === 'finish-reset') && newPasswordFields}

        {error && (
          <p className="mt-4 font-medium text-red-800" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-6 min-h-11 w-full rounded bg-[#4d0f1b] px-4 font-semibold text-white hover:bg-[#6d1020] disabled:opacity-60"
        >
          {busy ? 'Please wait...' : step === 'request-reset' ? 'Email me a code' : 'Continue'}
        </button>
        {step === 'sign-in' ? (
          <TextButton onClick={() => go('request-reset')}>Forgot your password?</TextButton>
        ) : (
          <TextButton onClick={() => go('sign-in')}>Back to sign in</TextButton>
        )}
      </form>
    </main>
  )
}
