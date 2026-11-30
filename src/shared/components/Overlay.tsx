import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface OverlayProps {
  label: string
  onClose: () => void
  onKey?: (key: string) => void
  children: ReactNode
}

/** Full-screen dialog. The browser handles focus trapping and returning focus. */
export default function Overlay({ label, onClose, onKey, children }: OverlayProps) {
  const ref = useRef<HTMLDialogElement>(null)

  // A layout effect closes the dialog before it is removed, which returns focus.
  useLayoutEffect(() => {
    const dialog = ref.current!
    const root = document.documentElement
    const { overflow } = root.style
    if (!dialog.open) dialog.showModal()
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = overflow
      dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="overlay"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => onKey?.(event.key)}
      onClick={(event) => {
        // Only clicks on the empty area around the content close it.
        if ((event.target as HTMLElement).hasAttribute('data-dismiss')) onClose()
      }}
    >
      <button
        type="button"
        className="round-button overlay-close"
        aria-label="Close"
        onClick={onClose}
      >
        <span aria-hidden="true">✕</span>
      </button>
      {children}
    </dialog>
  )
}
