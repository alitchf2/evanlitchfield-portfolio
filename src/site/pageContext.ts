import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import type { PageState, PageStore } from '../shared/content/pageStore.ts'
import type { PageName } from '../shared/content/schemas.ts'

export const StoreContext = createContext<PageStore | null>(null)

export function useStore(): PageStore {
  const store = useContext(StoreContext)
  if (!store) throw new Error('StoreContext is missing')
  return store
}

export function usePage<P extends PageName>(page: P): PageState<P> {
  const store = useStore()
  useEffect(() => store.ensure(page), [store, page])
  return useSyncExternalStore(store.subscribe, () => store.get(page))
}
