import type { ContentBackend } from './store.ts'

const TIMEOUT_MS = 15_000

/** Reads saved content the way visitors do. Only a 404 means "never saved". */
export function createPublicBackend(mediaUrl: string): ContentBackend {
  const base = mediaUrl.replace(/\/$/, '')
  return {
    async read(page) {
      const response = await fetch(`${base}/content/${page}.json`, {
        cache: 'no-cache',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`Content request failed (${response.status})`)
      return { data: await response.json(), version: response.headers.get('etag') ?? '' }
    },
    write: () => Promise.reject(new Error('The public site is read-only')),
  }
}
