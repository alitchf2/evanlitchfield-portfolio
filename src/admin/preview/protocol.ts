import type { PageName } from '../../shared/content/schemas.ts'

/** What the admin sends into a preview window. */
export interface PreviewMessage {
  type: 'show-page'
  page: PageName
  content: unknown
  isPlaceholder: boolean
  /** Where to find each file the content uses, by its key. */
  files: Record<string, string>
}

/** What a preview window sends back once it can receive. */
export interface ReadyMessage {
  type: 'preview-ready'
}
