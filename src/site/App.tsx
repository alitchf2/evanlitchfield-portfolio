import { useEffect, useRef } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import AboutPage from '../shared/pages/AboutPage.tsx'
import GalleryPage from '../shared/pages/GalleryPage.tsx'
import HomePage from '../shared/pages/HomePage.tsx'
import ResumePage from '../shared/pages/ResumePage.tsx'
import TapesPage from '../shared/pages/TapesPage.tsx'
import ContactPage from './ContactPage.tsx'
import Footer from './Footer.tsx'
import Header from './Header.tsx'
import PageView from './PageView.tsx'

const SITE = 'Evan Litchfield'
const titles: Record<string, string> = {
  '/': SITE,
  '/about': `About | ${SITE}`,
  '/resume': `Resume | ${SITE}`,
  '/tapes': `Tapes | ${SITE}`,
  '/gallery': `Gallery | ${SITE}`,
  '/contact': `Contact | ${SITE}`,
}

function NotFound() {
  return (
    <div className="page gutter grid min-h-[70svh] place-content-center justify-items-center gap-6 text-center">
      <h1 className="page-title mb-0!">Page not found</h1>
      <p>There's nothing at this address.</p>
      <Link to="/" className="button">
        Go to the home page
      </Link>
    </div>
  )
}

export default function App() {
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, '') || '/'
  const main = useRef<HTMLElement>(null)
  const shownPath = useRef(path)

  useEffect(() => {
    document.title = titles[path] ?? `Page not found | ${SITE}`
    if (shownPath.current === path) return
    shownPath.current = path
    // A new page starts at the top, and screen readers start from its content.
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [path])

  return (
    <div className="flex min-h-svh flex-col">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header overPhoto={path === '/'} />
      <main ref={main} id="main" tabIndex={-1} className="flex-1">
        <Routes>
          <Route path="/" element={<PageView page="home" component={HomePage} />} />
          <Route path="/about" element={<PageView page="about" component={AboutPage} />} />
          <Route path="/resume" element={<PageView page="resume" component={ResumePage} />} />
          <Route path="/tapes" element={<PageView page="tapes" component={TapesPage} />} />
          <Route path="/gallery" element={<PageView page="gallery" component={GalleryPage} />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}
