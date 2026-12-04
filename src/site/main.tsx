import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { createMockBackend } from '../shared/content/mockBackend.ts'
import { createPageStore } from '../shared/content/pageStore.ts'
import { createPublicBackend } from '../shared/content/publicBackend.ts'
import type { ContentBackend } from '../shared/content/store.ts'
import { MediaContext, type ResolveMedia } from '../shared/media/media.ts'
import './index.css'
import App from './App.tsx'
import {
  ContactContext,
  createContactSender,
  createMockSender,
  type ContactSetup,
} from './contact.ts'
import { StoreContext } from './pageContext.ts'

// Until GitHub is told where the AWS backend is, nothing can have been saved,
// so the site shows placeholders.
const mediaUrl = import.meta.env.VITE_MEDIA_URL
let backend: ContentBackend = mediaUrl
  ? createPublicBackend(mediaUrl)
  : {
      read: async () => null,
      write: () => Promise.reject(new Error('The public site is read-only')),
    }
let media: ResolveMedia | undefined

// The form appears once both the API and the bot check are set up (AWS guide, part E).
const apiUrl = import.meta.env.VITE_API_URL
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
let contact: ContactSetup | null =
  apiUrl && siteKey ? { send: createContactSender(apiUrl), siteKey } : null

if (import.meta.env.DEV) {
  contact ??= { send: createMockSender(), siteKey: null }
  if (new URLSearchParams(location.search).has('demo')) {
    const demo = await import('./demo.ts')
    backend = demo.demoBackend
    media = demo.demoMedia
  } else {
    backend = createMockBackend(localStorage)
  }
}

const app = (
  <StoreContext value={createPageStore(backend)}>
    <ContactContext value={contact}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ContactContext>
  </StoreContext>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>{media ? <MediaContext value={media}>{app}</MediaContext> : app}</StrictMode>,
)
