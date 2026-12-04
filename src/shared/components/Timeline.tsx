import { useEffect, useMemo, useRef, useState } from 'react'
import type { PageContent } from '../content/schemas.ts'
import { formatDate, isUpcoming, orderTimeline } from '../content/timeline.ts'

type Entry = PageContent['about']['timeline'][number]

export default function Timeline({ entries }: { entries: Entry[] }) {
  const [today] = useState(() => new Date())
  const sorted = useMemo(() => orderTimeline(entries), [entries])
  const latestPast = sorted.findLastIndex((entry) => !isUpcoming(entry.date, today))
  const track = useRef<HTMLOListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  // Opens at the latest past event.
  useEffect(() => {
    const list = track.current!
    const item = list.children[Math.max(0, latestPast)] as HTMLElement | undefined
    if (item) list.scrollLeft = item.offsetLeft - 24
  }, [latestPast, sorted.length])

  useEffect(() => {
    const list = track.current!
    const update = () =>
      setEdges({
        start: list.scrollLeft <= 1,
        end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
      })
    list.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(list)
    return () => {
      list.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [sorted.length])

  const scroll = (direction: 1 | -1) => {
    const list = track.current!
    const step = (list.firstElementChild as HTMLElement).offsetWidth
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    list.scrollBy({ left: direction * step, behavior: calm ? 'auto' : 'smooth' })
  }

  return (
    <section className="mt-14 min-w-0" aria-labelledby="timeline-title">
      <div className="flex items-end justify-between gap-4">
        <h2 id="timeline-title" className="section-title">
          Timeline
        </h2>
        {!(edges.start && edges.end) && (
          <div className="flex gap-2">
            <button
              type="button"
              className="round-button"
              aria-label="Earlier events"
              disabled={edges.start}
              onClick={() => scroll(-1)}
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              type="button"
              className="round-button"
              aria-label="Later events"
              disabled={edges.end}
              onClick={() => scroll(1)}
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>
      {/* Focusable so keyboard users can scroll it. */}
      <ol
        ref={track}
        className="timeline-track"
        tabIndex={0}
        aria-label="Timeline, scrolls sideways"
      >
        {sorted.map((entry) => {
          const upcoming = isUpcoming(entry.date, today)
          return (
            <li key={entry.id} className={upcoming ? 'upcoming' : undefined}>
              <p className="text-bulb">{formatDate(entry.date)}</p>
              <p className="leading-snug font-medium">{entry.event}</p>
              {upcoming && <p className="text-bulb text-sm font-semibold">Upcoming</p>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
