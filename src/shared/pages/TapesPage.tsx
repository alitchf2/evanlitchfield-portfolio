import { useMemo, useState } from 'react'
import FeaturedTapes from '../components/FeaturedTapes.tsx'
import TapeCard, { type Tape } from '../components/TapeCard.tsx'
import TapePlayer from '../components/TapePlayer.tsx'
import type { PageProps } from './types.ts'

export default function TapesPage({ content, isPlaceholder }: PageProps<'tapes'>) {
  const [playing, setPlaying] = useState<Tape | null>(null)
  const { tapes, featuredIds } = content
  const featured = useMemo(
    () => featuredIds.flatMap((id) => tapes.find((tape) => tape.id === id) ?? []),
    [tapes, featuredIds],
  )
  return (
    <div>
      <h1 className="sr-only">Tapes</h1>
      {featured.length > 0 && (
        <FeaturedTapes tapes={featured} onPlay={setPlaying} hold={playing !== null} />
      )}
      <section className="page gutter" aria-labelledby="all-tapes-title">
        <h2 id="all-tapes-title" className="section-title mb-6">
          All Tapes
        </h2>
        {tapes.length > 0 && (
          <ul className="tape-grid">
            {tapes.map((tape) => (
              <li key={tape.id}>
                <TapeCard tape={tape} onPlay={setPlaying} />
              </li>
            ))}
          </ul>
        )}
        {tapes.length === 0 && isPlaceholder && (
          <ul className="tape-grid">
            {[1, 2, 3].map((tile) => (
              <li key={tile} className="blank-tile aspect-video">
                Coming soon
              </li>
            ))}
          </ul>
        )}
        {tapes.length === 0 && !isPlaceholder && <p>No tapes have been posted yet.</p>}
      </section>
      {playing && <TapePlayer tape={playing} onClose={() => setPlaying(null)} />}
    </div>
  )
}
