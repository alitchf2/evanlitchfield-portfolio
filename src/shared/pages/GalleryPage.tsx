import { useState } from 'react'
import Overlay from '../components/Overlay.tsx'
import { useMedia } from '../media/media.ts'
import type { PageProps } from './types.ts'

export default function GalleryPage({ content, isPlaceholder }: PageProps<'gallery'>) {
  const media = useMedia()
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const { photos } = content
  const open = openIndex === null ? undefined : photos[openIndex]
  const describe = (index: number) => photos[index].caption || `Photo ${index + 1}`
  const move = (step: 1 | -1) =>
    setOpenIndex((index) =>
      index === null ? null : (index + step + photos.length) % photos.length,
    )

  return (
    <div className="page gutter">
      <h1 className="page-title">Gallery</h1>
      {photos.length > 0 && (
        <ul className="photo-grid">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button"
                className="photo-tile"
                aria-label={`Enlarge ${describe(index)}`}
                onClick={() => setOpenIndex(index)}
              >
                <img
                  src={media(photo.image.thumbKey ?? photo.image.key)}
                  width={photo.image.width}
                  height={photo.image.height}
                  alt=""
                  loading="lazy"
                />
                {photo.caption && <span className="photo-caption">{photo.caption}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {photos.length === 0 && isPlaceholder && (
        <ul className="photo-grid">
          {[1, 2, 3, 4].map((tile) => (
            <li key={tile} className="blank-tile aspect-square">
              Coming soon
            </li>
          ))}
        </ul>
      )}
      {photos.length === 0 && !isPlaceholder && <p>No photos have been posted yet.</p>}

      {open && openIndex !== null && (
        <Overlay
          label="Photo gallery"
          onClose={() => setOpenIndex(null)}
          onKey={(key) => {
            if (key === 'ArrowRight') move(1)
            if (key === 'ArrowLeft') move(-1)
          }}
        >
          <div className="lightbox" data-dismiss="">
            {photos.length > 1 && (
              <button
                type="button"
                className="round-button previous"
                aria-label="Previous photo"
                onClick={() => move(-1)}
              >
                <span aria-hidden="true">←</span>
              </button>
            )}
            <figure data-dismiss="" className={photos.length > 1 ? undefined : 'col-span-full'}>
              <img
                key={open.id}
                src={media(open.image.key)}
                width={open.image.width}
                height={open.image.height}
                alt={describe(openIndex)}
              />
              {open.caption && <figcaption>{open.caption}</figcaption>}
              <p className="sr-only" aria-live="polite">
                {`Photo ${openIndex + 1} of ${photos.length}`}
              </p>
            </figure>
            {photos.length > 1 && (
              <button
                type="button"
                className="round-button next"
                aria-label="Next photo"
                onClick={() => move(1)}
              >
                <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
        </Overlay>
      )}
    </div>
  )
}
