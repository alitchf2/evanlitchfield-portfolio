import RichTextView from '../components/RichTextView.tsx'
import Silhouette from '../components/Silhouette.tsx'
import Timeline from '../components/Timeline.tsx'
import { useMedia } from '../media/media.ts'
import type { PageProps } from './types.ts'

export default function AboutPage({ content, isPlaceholder }: PageProps<'about'>) {
  const media = useMedia()
  const { headshot, body, timeline } = content
  return (
    <div className="page gutter about">
      <div>
        <div className="headshot">
          {headshot ? (
            <img
              src={media(headshot.key)}
              width={headshot.width}
              height={headshot.height}
              alt="Headshot of Evan Litchfield"
            />
          ) : (
            <Silhouette />
          )}
        </div>
      </div>
      <div className="about-words min-w-0">
        <h1 className="page-title">About</h1>
        <RichTextView value={body} />
        {timeline.length > 0 && <Timeline entries={timeline} />}
        {timeline.length === 0 && isPlaceholder && (
          <p className="text-muted mt-14">Timeline coming soon.</p>
        )}
      </div>
    </div>
  )
}
