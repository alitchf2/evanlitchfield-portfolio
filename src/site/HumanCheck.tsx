import { useEffect, useRef, useState } from 'react'

interface Turnstile {
  render(element: HTMLElement, options: Record<string, unknown>): string
  remove(widget: string): void
}

declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<Turnstile> | undefined

/** Loads Cloudflare's script once, and only on the contact page. */
function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('No Turnstile')))
    script.onerror = () => {
      loading = undefined
      script.remove()
      reject(new Error('Turnstile did not load'))
    }
    document.head.append(script)
  })
  return loading
}

/**
 * The bot check. Calls onPass with a one-time pass, or null when it expires.
 * Give it a new key to start a fresh check.
 */
export default function HumanCheck({ siteKey, onPass }: {
  siteKey: string | null
  onPass: (token: string | null) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const report = useRef(onPass)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    report.current = onPass
  })

  useEffect(() => {
    if (!siteKey) return
    let widget: string | undefined
    let gone = false
    loadTurnstile().then(
      (turnstile) => {
        if (gone || !box.current) return
        widget = turnstile.render(box.current, {
          sitekey: siteKey,
          action: 'contact',
          theme: 'dark',
          callback: (token: string) => report.current(token),
          'expired-callback': () => report.current(null),
          // Cloudflare retries on its own.
          'error-callback': () => report.current(null),
        })
      },
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
      if (widget) window.turnstile?.remove(widget)
    }
  }, [siteKey])

  if (!siteKey) return <TestCheck onPass={onPass} />
  if (failed) {
    return (
      <p role="alert" className="text-bulb">
        The bot check couldn't load. If you use an ad or script blocker, allow
        challenges.cloudflare.com and reload the page.
      </p>
    )
  }
  // Cloudflare's widget is 65px tall; reserving it stops the page jumping.
  return <div ref={box} className="min-h-[65px]" />
}

/** Stands in for Cloudflare's check during local testing only. */
function TestCheck({ onPass }: { onPass: (token: string | null) => void }) {
  return (
    <label className="flex min-h-11 w-fit items-center gap-3 rounded border border-dashed border-current px-4">
      <input
        type="checkbox"
        className="size-5"
        onChange={(event) => onPass(event.target.checked ? 'test-pass' : null)}
      />
      Bot check (local test stand-in)
    </label>
  )
}
