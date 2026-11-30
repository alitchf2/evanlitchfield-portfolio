import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { createMockBackend } from '../shared/content/mockBackend.ts'
import { createPageStore } from '../shared/content/pageStore.ts'
import type { ContentBackend } from '../shared/content/store.ts'
import { MediaContext, type ResolveMedia } from '../shared/media/media.ts'
import './index.css'
import App from './App.tsx'
import { StoreContext } from './pageContext.ts'

// Until the AWS backend exists (phase 3) nothing has been saved, so the
// published site shows placeholders.
let backend: ContentBackend = {
  read: async () => null,
  write: () => Promise.reject(new Error('The public site is read-only')),
}
let media: ResolveMedia | undefined

if (import.meta.env.DEV) {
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
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StoreContext>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>{media ? <MediaContext value={media}>{app}</MediaContext> : app}</StrictMode>,
)
