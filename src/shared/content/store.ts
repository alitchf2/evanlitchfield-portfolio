import { placeholders } from '../placeholders/index.ts'
import { parseContent, type PageContent, type PageName } from './schemas.ts'

export interface StoredContent {
  data: unknown
  /** Identifies the saved version, so a stale save can be refused. */
  version: string
}

/** Where saved content lives. */
export interface ContentBackend {
  /** Returns null only if the page was never saved. Throws on any failure. */
  read(page: PageName): Promise<StoredContent | null>
  /**
   * `expectedVersion` is null for a first save. Throws ConflictError if the
   * saved version differs. Resolves to the new version.
   */
  write(page: PageName, data: unknown, expectedVersion: string | null): Promise<string>
}

export class ConflictError extends Error {
  constructor() {
    super('This page was changed by someone else. Reload to see the latest version.')
    this.name = 'ConflictError'
  }
}

export interface LoadedContent<P extends PageName> {
  data: PageContent[P]
  version: string | null
  isPlaceholder: boolean
}

/** Failures propagate on purpose: an outage must never look like placeholder content. */
export async function loadPage<P extends PageName>(
  backend: ContentBackend,
  page: P,
): Promise<LoadedContent<P>> {
  const stored = await backend.read(page)
  if (!stored) return { data: placeholders[page], version: null, isPlaceholder: true }
  return { data: parseContent(page, stored.data), version: stored.version, isPlaceholder: false }
}

export async function savePage<P extends PageName>(
  backend: ContentBackend,
  page: P,
  data: PageContent[P],
  expectedVersion: string | null,
): Promise<LoadedContent<P>> {
  const clean = parseContent(page, data)
  const version = await backend.write(page, clean, expectedVersion)
  return { data: clean, version, isPlaceholder: false }
}
