import { useEffect, useRef, useState } from 'react'
import type { PageName } from '../shared/content/schemas.ts'
import type { PreviewMessage, ReadyMessage } from './preview/protocol.ts'

export type Device = 'desktop' | 'phone'

const SIZES: Record<Device, { width: number; height: number }> = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 390, height: 844 },
}

interface PreviewFrameProps {
  title: string
  page: PageName
  content: unknown
  isPlaceholder: boolean
  device: Device
  /** Where to find each file the content uses. */
  files: Record<string, string>
}

/** The real page, drawn at real screen size inside a frame and scaled to fit. */
export default function PreviewFrame(props: PreviewFrameProps) {
  const { title, device } = props
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [available, setAvailable] = useState(0)
  const [ready, setReady] = useState(false)
  const size = SIZES[device]
  const scale = available ? Math.min(1, available / size.width) : 0

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const listen = (event: MessageEvent<ReadyMessage>) => {
      if (event.source === frame.current?.contentWindow && event.data?.type === 'preview-ready') {
        setReady(true)
      }
    }
    addEventListener('message', listen)
    return () => removeEventListener('message', listen)
  }, [])

  const { page, content, isPlaceholder, files } = props
  useEffect(() => {
    if (!ready) return
    const message: PreviewMessage = {
      type: 'show-page',
      page,
      content,
      isPlaceholder,
      files,
    }
    frame.current?.contentWindow?.postMessage(message, location.origin)
  }, [ready, page, content, isPlaceholder, files])

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 font-semibold">{title}</figcaption>
      <div ref={box} className="w-full">
        <div
          className="mx-auto overflow-hidden rounded border border-stone-400 bg-[#1c080e]"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <iframe
            ref={frame}
            src="/preview.html"
            title={title}
            className="origin-top-left border-0"
            style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </figure>
  )
}
