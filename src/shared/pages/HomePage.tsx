import type { CSSProperties } from 'react'
import { useMedia } from '../media/media.ts'
import type { PageProps } from './types.ts'

export default function HomePage({ content }: PageProps<'home'>) {
  const media = useMedia()
  const { title, subtitle, background } = content
  return (
    <section className="hero gutter">
      {background ? (
        <div className="hero-backdrop has-photo">
          <img src={media(background.key)} alt="" fetchPriority="high" />
        </div>
      ) : (
        <div className="hero-backdrop curtain" />
      )}
      <div className="max-w-full">
        <h1 className="hero-title" style={{ '--title-length': title.length } as CSSProperties}>
          {title}
        </h1>
        {subtitle && <p className="hero-subtitle">{subtitle}</p>}
      </div>
    </section>
  )
}
