import { useMedia } from '../media/media.ts'
import type { PageProps } from './types.ts'

export default function ResumePage({ content }: PageProps<'resume'>) {
  const media = useMedia()
  const { pdf, sections } = content
  return (
    <div className="page gutter">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <h1 className="page-title mb-0!">Resume</h1>
          {pdf ? (
            <a className="button" href={media(pdf.key)} download={pdf.fileName}>
              Download Resume
            </a>
          ) : (
            <button type="button" className="button" disabled>
              Download Resume (coming soon)
            </button>
          )}
        </div>
        {sections.map((section) => (
          <section key={section.id} className="mt-12" aria-labelledby={`section-${section.id}`}>
            <h2 id={`section-${section.id}`} className="section-title mb-4 wrap-anywhere">
              {section.title}
            </h2>
            <ul>
              {section.items.map((item) => (
                <li key={item.id} className="resume-row">
                  <span className="font-medium">{item.primary}</span>
                  {(item.secondary || item.tertiary) && <span>{item.secondary}</span>}
                  {item.tertiary && <span>{item.tertiary}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
