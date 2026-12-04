import { useEffect, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router'
import type { PageName } from '../../shared/content/schemas.ts'
import { MediaContext } from '../../shared/media/media.ts'
import AboutPage from '../../shared/pages/AboutPage.tsx'
import GalleryPage from '../../shared/pages/GalleryPage.tsx'
import HomePage from '../../shared/pages/HomePage.tsx'
import ResumePage from '../../shared/pages/ResumePage.tsx'
import TapesPage from '../../shared/pages/TapesPage.tsx'
import type { PageProps } from '../../shared/pages/types.ts'
import Header from '../../site/Header.tsx'
import type { PreviewMessage, ReadyMessage } from './protocol.ts'

const pages: { [P in PageName]: ComponentType<PageProps<P>> } = {
  home: HomePage,
  about: AboutPage,
  resume: ResumePage,
  tapes: TapesPage,
  gallery: GalleryPage,
}

/** Draws a page exactly as the site would, from content the admin sends in. */
export default function Preview() {
  const [message, setMessage] = useState<PreviewMessage | null>(null)

  useEffect(() => {
    const receive = (event: MessageEvent<PreviewMessage>) => {
      // Only the admin page that holds this preview may control it.
      if (event.origin !== location.origin || event.source !== parent) return
      if (event.data?.type === 'show-page') setMessage(event.data)
    }
    addEventListener('message', receive)
    parent.postMessage({ type: 'preview-ready' } satisfies ReadyMessage, location.origin)
    return () => removeEventListener('message', receive)
  }, [])

  if (!message) return null
  const Page = pages[message.page] as ComponentType<PageProps<PageName>>
  const media = (key: string) => message.files[key] ?? ''

  return (
    <MediaContext value={media}>
      <MemoryRouter>
        {/* Links are shown but don't go anywhere inside a preview. */}
        <div
          className="flex min-h-svh flex-col"
          onClickCapture={(event) => {
            if ((event.target as HTMLElement).closest('a')) event.preventDefault()
          }}
        >
          <Header overPhoto={message.page === 'home'} />
          <main className="flex-1">
            <Page
              content={message.content as never}
              isPlaceholder={message.isPlaceholder}
            />
          </main>
        </div>
      </MemoryRouter>
    </MediaContext>
  )
}

