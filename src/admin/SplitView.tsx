import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useWidth } from './useWidth.ts'


const STORAGE_KEY = 'admin-split'
const HANDLE = 20
const STEP = 40

function savedShare(fallback: number): number {
  const stored = Number(localStorage.getItem(STORAGE_KEY))
  return stored > 0 && stored < 1 ? stored : fallback
}

/**
 * Two areas side by side with a handle between them that can be dragged, or moved
 * with the arrow keys, to share the width. Neither side gets narrower than its
 * minimum; when the window is too narrow for both, they stack instead.
 */
export default function SplitView({ left, right, minLeft, minRight, label }: {
  left: ReactNode
  right: ReactNode
  minLeft: number
  minRight: number
  label: string
}) {
  const box = useRef<HTMLDivElement | null>(null)
  const [measure, width] = useWidth<HTMLDivElement>()
  const setBox = useCallback(
    (node: HTMLDivElement | null) => {
      box.current = node
      measure(node)
    },
    [measure],
  )
  const [share, setShare] = useState(() => savedShare(0.4))
  const [dragging, setDragging] = useState(false)
  const sideBySide = width >= minLeft + minRight + HANDLE
  const maxLeft = width - minRight - HANDLE
  const leftWidth = Math.round(Math.min(Math.max(share * width, minLeft), maxLeft))

  const setLeftWidth = (pixels: number) => {
    const next = Math.min(Math.max(pixels, minLeft), maxLeft) / width
    setShare(next)
    localStorage.setItem(STORAGE_KEY, String(next))
  }

  const follow = (event: PointerEvent) => {
    if (!dragging) return
    setLeftWidth(event.clientX - box.current!.getBoundingClientRect().left - HANDLE / 2)
  }

  const onKey = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowLeft: leftWidth - STEP,
      ArrowRight: leftWidth + STEP,
      Home: minLeft,
      End: maxLeft,
    }
    if (event.key in moves) {
      event.preventDefault()
      setLeftWidth(moves[event.key])
    }
  }

  return (
    <div
      ref={setBox}
      className={sideBySide ? 'flex items-start' : 'space-y-6'}>
      {/* While dragging, the previews mustn't catch the pointer. */}
      <div
        className={`min-w-0 space-y-5 ${dragging ? 'pointer-events-none select-none' : ''}`}
        style={sideBySide ? { width: leftWidth, flex: 'none' } : undefined}
      >
        {left}
      </div>
      {sideBySide && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={label}
          aria-valuemin={Math.round((minLeft / width) * 100)}
          aria-valuemax={Math.round((maxLeft / width) * 100)}
          aria-valuenow={Math.round((leftWidth / width) * 100)}
          aria-valuetext={`Editing side ${Math.round((leftWidth / width) * 100)}% of the width`}
          tabIndex={0}
          title="Drag to resize"
          onKeyDown={onKey}
          onDoubleClick={() => setLeftWidth(0.4 * width)}
          onPointerDown={(event) => {
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            setDragging(true)
          }}
          onPointerMove={follow}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          className="group sticky top-4 flex h-[calc(100svh-8rem)] flex-none cursor-col-resize touch-none justify-center self-start focus:outline-none"
          style={{ width: HANDLE }}
        >
          <span className={`h-full w-px transition-colors ${dragging ? 'bg-[#4d0f1b]' : 'bg-stone-300 group-hover:bg-stone-500 group-focus-visible:bg-[#4d0f1b]'}`} />
          <span
            aria-hidden="true"
            className={`absolute top-1/2 grid h-12 w-3 -translate-y-1/2 place-items-center rounded-full border bg-white shadow-sm transition-colors ${dragging ? 'border-[#4d0f1b]' : 'border-stone-400 group-hover:border-stone-600 group-focus-visible:border-[#4d0f1b] group-focus-visible:outline-3 group-focus-visible:outline-[#4d0f1b]'}`}
          >
            <span className="h-6 w-px bg-stone-400" />
          </span>
        </div>
      )}
      <div
        // Stays in view while the editing side scrolls; scrolls itself if taller than the window.
        className={`min-w-0 flex-1 ${sideBySide ? 'sticky top-4 max-h-[calc(100svh-7rem)] overflow-y-auto' : ''} ${dragging ? 'pointer-events-none select-none' : ''}`}
      >
        {right}
      </div>
    </div>
  )
}
