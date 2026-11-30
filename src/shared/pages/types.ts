import type { PageContent, PageName } from '../content/schemas.ts'

/** Every page takes its content as props, so admin can preview unsaved changes. */
export interface PageProps<P extends PageName> {
  content: PageContent[P]
  /** True until the page's first save. */
  isPlaceholder: boolean
}
