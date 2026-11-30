import type { PageName } from './schemas.ts'
import { loadPage, type ContentBackend, type LoadedContent } from './store.ts'

export type PageState<P extends PageName> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; content: LoadedContent<P> }

const LOADING = { status: 'loading' } as const

/** Loads each page once and shares it, so moving between pages doesn't reload content. */
export function createPageStore(backend: ContentBackend) {
  const states = new Map<PageName, PageState<PageName>>()
  const listeners = new Set<() => void>()

  const set = (page: PageName, state: PageState<PageName>) => {
    states.set(page, state)
    listeners.forEach((listener) => listener())
  }

  const load = async (page: PageName) => {
    set(page, LOADING)
    try {
      set(page, { status: 'ready', content: await loadPage(backend, page) })
    } catch (error) {
      console.error(`Could not load ${page}`, error)
      set(page, { status: 'error' })
    }
  }

  return {
    get<P extends PageName>(page: P): PageState<P> {
      return (states.get(page) ?? LOADING) as PageState<P>
    },
    /** Starts loading unless it has already been tried. */
    ensure(page: PageName) {
      if (!states.has(page)) void load(page)
    },
    retry(page: PageName) {
      void load(page)
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

export type PageStore = ReturnType<typeof createPageStore>
