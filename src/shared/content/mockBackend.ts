import { ConflictError, type ContentBackend, type StoredContent } from './store.ts'

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>

/** Local stand-in for AWS. Each app's dev server has its own browser storage. */
export function createMockBackend(storage: KeyValue): ContentBackend {
  const keyFor = (page: string) => `mock-content:${page}`
  const get = (page: string): StoredContent | null => {
    const raw = storage.getItem(keyFor(page))
    return raw === null ? null : (JSON.parse(raw) as StoredContent)
  }
  return {
    async read(page) {
      return get(page)
    },
    async write(page, data, expectedVersion) {
      if ((get(page)?.version ?? null) !== expectedVersion) throw new ConflictError()
      const version = crypto.randomUUID()
      storage.setItem(keyFor(page), JSON.stringify({ data, version }))
      return version
    },
  }
}
