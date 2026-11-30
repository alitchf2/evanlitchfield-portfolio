import type { ComponentType } from 'react'
import type { PageName } from '../shared/content/schemas.ts'
import type { PageProps } from '../shared/pages/types.ts'
import { usePage, useStore } from './pageContext.ts'

interface PageViewProps<P extends PageName> {
  page: P
  component: ComponentType<PageProps<P>>
}

/** Loads a page's content. Failures show an error, never placeholder content. */
export default function PageView<P extends PageName>({ page, component: Page }: PageViewProps<P>) {
  const state = usePage(page)
  const store = useStore()

  if (state.status === 'loading') {
    return (
      <div className="min-h-svh" role="status">
        <span className="sr-only">Loading</span>
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="page gutter grid min-h-[70svh] place-content-center justify-items-center gap-6 text-center">
        <p role="alert">This page couldn't be loaded. Check your connection and try again.</p>
        <button type="button" className="button" onClick={() => store.retry(page)}>
          Retry
        </button>
      </div>
    )
  }
  return <Page content={state.content.data} isPlaceholder={state.content.isPlaceholder} />
}
