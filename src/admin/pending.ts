import type { UploadFolder } from '../shared/content/uploads.ts'
import type { Api } from './api.ts'

/**
 * Files chosen but not yet uploaded. The draft refers to them by a temporary
 * key, which is swapped for the real one on Save. Nothing is uploaded until
 * then, so Cancel leaves nothing behind.
 */
export interface PendingFile {
  blob: Blob
  folder: UploadFolder
  fileName?: string
  /** For showing the file before it's uploaded. */
  url: string
}

const LOCAL = 'local-'

export const isPendingKey = (key: string) => key.split('/').pop()!.startsWith(LOCAL)

export function pendingKey(folder: UploadFolder): string {
  return `uploads/${folder}/${LOCAL}${crypto.randomUUID()}.${folder === 'resume' ? 'pdf' : 'webp'}`
}

/** Every file key in `data`, saved or pending. */
export function fileKeysIn(data: unknown): string[] {
  const found = new Set<string>()
  const visit = (value: unknown) => {
    if (typeof value === 'string' && value.startsWith('uploads/')) {
      found.add(value)
    } else if (Array.isArray(value)) value.forEach(visit)
    else if (value && typeof value === 'object') Object.values(value).forEach(visit)
  }
  visit(data)
  return [...found]
}

export const pendingKeysIn = (data: unknown) => fileKeysIn(data).filter(isPendingKey)

/** A copy of `data` with keys swapped according to `map`. */
export function replaceKeys<T>(data: T, map: Map<string, string>): T {
  const visit = (value: unknown): unknown => {
    if (typeof value === 'string') return map.get(value) ?? value
    if (Array.isArray(value)) return value.map(visit)
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([name, child]) => [name, visit(child)]))
    }
    return value
  }
  return visit(data) as T
}

/** Uploads the pending files the draft still uses, and returns the draft with real keys. */
export async function uploadPending<T>(
  api: Api,
  draft: T,
  pending: Map<string, PendingFile>,
  onProgress?: (done: number, total: number) => void,
): Promise<T> {
  const keys = pendingKeysIn(draft)
  const map = new Map<string, string>()
  for (const [index, key] of keys.entries()) {
    onProgress?.(index, keys.length)
    const file = pending.get(key)
    if (!file) throw new Error(`A chosen file is missing: ${key}`)
    const ticket = await api.createUpload({ folder: file.folder, fileName: file.fileName })
    await api.uploadFile(ticket, file.blob)
    map.set(key, ticket.key)
  }
  onProgress?.(keys.length, keys.length)
  return replaceKeys(draft, map)
}
