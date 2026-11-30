import type { PageContent } from '../content/schemas.ts'

export type Tape = PageContent['tapes']['tapes'][number]

export default function TapeCard({ tape, onPlay }: { tape: Tape; onPlay: (tape: Tape) => void }) {
  return (
    <button type="button" className="tape" onClick={() => onPlay(tape)}>
      <span className="tape-thumb">
        <img
          src={`https://i.ytimg.com/vi/${tape.videoId}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          draggable={false}
        />
        <svg className="tape-play" viewBox="0 0 64 64" aria-hidden="true">
          <path d="M26 20v24l20-12z" fill="currentColor" />
        </svg>
      </span>
      <span className="tape-title">
        <span className="sr-only">Play </span>
        {tape.title}
      </span>
    </button>
  )
}
