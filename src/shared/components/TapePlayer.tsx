import Overlay from './Overlay.tsx'
import type { Tape } from './TapeCard.tsx'

export default function TapePlayer({ tape, onClose }: { tape: Tape; onClose: () => void }) {
  return (
    <Overlay label={tape.title} onClose={onClose}>
      <div className="grid h-full place-content-center justify-items-center gap-4" data-dismiss="">
        {/* YouTube refuses to play (error 153) without a referrer. */}
        <iframe
          className="player"
          src={`https://www.youtube.com/embed/${tape.videoId}?autoplay=1&rel=0`}
          title={tape.title}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
        <p className="max-w-[92vw] text-center font-medium">{tape.title}</p>
      </div>
    </Overlay>
  )
}
