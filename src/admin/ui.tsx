import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

/** Shared building blocks for the admin screens. */

type Tone = 'primary' | 'secondary' | 'danger' | 'quiet'

const tones: Record<Tone, string> = {
  primary: 'bg-[#4d0f1b] text-white hover:bg-[#6d1020]',
  secondary: 'border border-stone-400 bg-white hover:bg-stone-100',
  danger: 'border border-red-800 bg-white text-red-800 hover:bg-red-50',
  quiet: 'underline underline-offset-4 hover:text-[#6d1020]',
}

export function Button({
  tone = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  const shape = tone === 'quiet' ? 'px-1' : 'rounded px-4 font-semibold'
  return (
    <button
      type="button"
      className={`min-h-11 ${shape} disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}
      {...props}
    />
  )
}

interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  error?: string
  maxLength?: number
  multiline?: boolean
  placeholder?: string
  type?: string
  required?: boolean
  /** Adds "(optional)" to the label of a field that isn't required. */
  markOptional?: boolean
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  maxLength,
  multiline,
  placeholder,
  type = 'text',
  required,
  markOptional = true,
}: TextFieldProps) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  const common = {
    id,
    value,
    maxLength,
    placeholder,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
    className: `block w-full rounded border bg-white px-3 py-2 ${error ? 'border-red-700' : 'border-stone-400'}`,
  }
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
        {!required && markOptional && <span className="font-normal text-stone-600"> (optional)</span>}
      </label>
      {multiline ? (
        <textarea {...common} rows={3} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input
          {...common}
          type={type}
          onChange={(event) => onChange(event.target.value)}
          className={`${common.className} min-h-11`}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-stone-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-800">
          {error}
        </p>
      )}
    </div>
  )
}

export function Panel({ title, children, actions }: {
  title: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <section className="rounded-lg border border-stone-300 bg-white p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {actions}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: ReactNode }) {
  const style =
    tone === 'error' ? 'border-red-700 bg-red-50 text-red-900' : 'border-amber-600 bg-amber-50'
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded border-l-4 p-3 ${style}`}>
      {children}
    </div>
  )
}

/** A box over the page. Escape, the Close button, or clicking outside closes it. */
export function Dialog({ title, onClose, children }: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => {
      dialog.close()
      opener?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className="m-auto max-h-[92svh] w-[min(46rem,94vw)] rounded-lg bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-black/60"
    >
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <Button onClick={onClose}>Close</Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** A visually hidden file input behind a normal button. */
export function FilePicker({ label, accept, multiple, onFiles, disabled }: {
  label: string
  accept: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <span>
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="peer sr-only"
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])])
          event.target.value = ''
        }}
      />
      <label
        htmlFor={id}
        className="inline-flex min-h-11 cursor-pointer items-center rounded border border-stone-400 bg-white px-4 font-semibold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#4d0f1b] hover:bg-stone-100 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
      >
        {label}
      </label>
    </span>
  )
}
