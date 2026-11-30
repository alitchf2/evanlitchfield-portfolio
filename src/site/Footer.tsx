import { Link } from 'react-router'
import { useMedia } from '../shared/media/media.ts'
import { usePage } from './pageContext.ts'

const links = [
  ['Home', '/'],
  ['About', '/about'],
  ['Resume', '/resume'],
  ['Tapes', '/tapes'],
  ['Gallery', '/gallery'],
] as const

// The Contact link is added with the contact page in phase 5.
export default function Footer() {
  const media = useMedia()
  const resume = usePage('resume')
  const pdf = resume.status === 'ready' ? resume.content.data.pdf : null
  return (
    <footer className="site-footer gutter mt-auto">
      <div className="flex flex-wrap justify-between gap-x-12 gap-y-4">
        <nav aria-label="Footer">
          <ul>
            {links.map(([label, to]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        {pdf && (
          <ul>
            <li>
              <a href={media(pdf.key)} download={pdf.fileName}>
                Download Resume
              </a>
            </li>
          </ul>
        )}
      </div>
      <div className="text-muted mt-7 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm">
        <p>© {new Date().getFullYear()} Evan Litchfield. All rights reserved.</p>
        <p>
          Website by{' '}
          <a
            className="underline underline-offset-4"
            href="https://alexlitchfield.com"
            target="_blank"
            rel="noopener"
          >
            Alex Litchfield
          </a>
        </p>
      </div>
    </footer>
  )
}
