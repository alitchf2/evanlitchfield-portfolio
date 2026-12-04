import { useEffect, useId, useRef, useState } from 'react'
import { Button } from './ui.tsx'

/** A circle with the first letter of the signed-in email; opens who is signed in and Sign out. */
export default function AccountMenu({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-label="Account"
        aria-expanded={open}
        aria-controls={panelId}
        title={email}
        onClick={() => setOpen(!open)}
        className="grid size-11 place-items-center rounded-full bg-[#4d0f1b] text-lg font-semibold text-white uppercase shadow-sm ring-offset-2 hover:bg-[#6d1020] aria-expanded:ring-2 aria-expanded:ring-[#4d0f1b]"
      >
        <span aria-hidden="true">{email.charAt(0) || '?'}</span>
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute top-full left-0 z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] space-y-3 rounded-lg border border-stone-300 bg-white p-4 text-sm shadow-xl"
        >
          <p>
            Signed in as
            <br />
            <strong className="break-all">{email}</strong>
          </p>
          <Button className="w-full" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      )}
    </div>
  )
}
