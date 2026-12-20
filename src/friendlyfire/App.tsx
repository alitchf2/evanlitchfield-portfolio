import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { DOWNLOADS, formatSize, loadRelease, type Release } from './release.ts'

const DESCRIPTION = 'Merry Christmas, ya filthy animal!'

// Touch screens without a mouse, which in practice means no keyboard either.
const PHONE = '(hover: none) and (pointer: coarse)'
const phoneQuery = () => window.matchMedia(PHONE)
const subscribe = (change: () => void) => {
  const query = phoneQuery()
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}
const usePhone = () => useSyncExternalStore(subscribe, () => phoneQuery().matches)

export default function App() {
  const [release, setRelease] = useState<Release | null | undefined>(undefined)
  const phone = usePhone()

  useEffect(() => {
    void loadRelease().then(setRelease)
  }, [])

  return (
    <main className="page gutter min-h-screen">
      <div className="mx-auto max-w-6xl">
        <h1 className="page-title text-center">Friendly Fire</h1>
        {release === null && <p className="text-center text-xl">Coming soon</p>}
        {release && (
          <>
            {DESCRIPTION && <p className="mx-auto mb-8 max-w-prose text-center">{DESCRIPTION}</p>}
            {phone ? (
              <p className="text-center text-xl">
                Friendly Fire is played with a keyboard. Visit this page on a computer to play.
              </p>
            ) : (
              <Game release={release} />
            )}
          </>
        )}
      </div>
    </main>
  )
}

function Game({ release }: { release: Release }) {
  const { width, height } = release.stage
  return (
    <>
      <iframe
        src="/game/index.html"
        title="Friendly Fire"
        allow="fullscreen; autoplay; gamepad"
        allowFullScreen
        className="game-frame"
        style={{ aspectRatio: `${width} / ${height}`, '--stage-ratio': width / height } as CSSProperties}
      />
      {release.downloads.length > 0 && (
        <section aria-labelledby="downloads" className="mt-10">
          <h2 id="downloads" className="section-title mb-4">
            Downloads
          </h2>
          <ul className="flex flex-wrap gap-3">
            {release.downloads.map(({ id, file, bytes }) => (
              <li key={id}>
                <a className="button" href={`/downloads/${file}`} download={file}>
                  {DOWNLOADS[id]}&nbsp;<span className="font-normal">({formatSize(bytes)})</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
