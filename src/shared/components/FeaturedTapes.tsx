import useEmblaCarousel from 'embla-carousel-react'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import TapeCard, { type Tape } from './TapeCard.tsx'

const ROTATE_MS = 6000
const motionQuery = () => matchMedia('(prefers-reduced-motion: reduce)')

function subscribeToMotion(notify: () => void) {
  const query = motionQuery()
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

interface FeaturedTapesProps {
  tapes: Tape[]
  onPlay: (tape: Tape) => void
  /** True while a tape is open, so the carousel doesn't move behind it. */
  hold: boolean
}

export default function FeaturedTapes({ tapes, onPlay, hold }: FeaturedTapesProps) {
  const calm = useSyncExternalStore(subscribeToMotion, () => motionQuery().matches)
  const [viewRef, api] = useEmblaCarousel({ loop: true, align: 'start', duration: calm ? 0 : 25 })
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  const subscribe = useCallback(
    (notify: () => void) => {
      api?.on('select', notify).on('reInit', notify)
      return () => {
        api?.off('select', notify).off('reInit', notify)
      }
    },
    [api],
  )
  const current = useSyncExternalStore(subscribe, () => api?.selectedScrollSnap() ?? 0)

  const snaps = useSyncExternalStore(subscribe, () => api?.scrollSnapList().length ?? 0)

  // When every tape already fits on screen there is nothing to rotate.
  const many = snaps > 1
  const rotating = many && !calm && !paused && !hovered && !focused && !hold
  useEffect(() => {
    if (!api || !rotating) return
    const timer = setInterval(() => api.scrollNext(), ROTATE_MS)
    return () => clearInterval(timer)
  }, [api, rotating])

  return (
    <section
      className="marquee gutter"
      aria-labelledby="featured-title"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
    >
      <h2 id="featured-title" className="section-title mb-5">
        Featured Tapes
      </h2>
      <div className="carousel-view" ref={viewRef}>
        <ul className="carousel-track">
          {tapes.map((tape) => (
            <li key={tape.id} className="carousel-slide">
              <TapeCard tape={tape} onPlay={onPlay} />
            </li>
          ))}
        </ul>
      </div>
      {many && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            className="round-button"
            aria-label="Previous featured tape"
            onClick={() => api?.scrollPrev()}
          >
            <span aria-hidden="true">←</span>
          </button>
          <button
            type="button"
            className="round-button"
            aria-label="Next featured tape"
            onClick={() => api?.scrollNext()}
          >
            <span aria-hidden="true">→</span>
          </button>
          <div className="flex flex-wrap">
            {tapes.slice(0, snaps).map((tape, index) => (
              <button
                key={tape.id}
                type="button"
                className="carousel-dot"
                aria-label={`Show featured tape ${index + 1}: ${tape.title}`}
                aria-current={index === current}
                onClick={() => api?.scrollTo(index)}
              />
            ))}
          </div>
          {!calm && (
            <button
              type="button"
              className="min-h-11 px-2 underline underline-offset-4"
              onClick={() => setPaused(!paused)}
            >
              {paused ? 'Resume rotation' : 'Pause rotation'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
