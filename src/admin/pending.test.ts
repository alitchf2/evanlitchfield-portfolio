import { describe, expect, it, vi } from 'vitest'
import type { Api } from './api.ts'
import { isPendingKey, pendingKey, pendingKeysIn, replaceKeys, uploadPending } from './pending.ts'

describe('pending files', () => {
  it('makes keys the page schemas accept, and recognizes them', async () => {
    const { gallerySchema, resumeSchema } = await import('../shared/content/schemas.ts')
    const photo = pendingKey('gallery')
    expect(isPendingKey(photo)).toBe(true)
    expect(isPendingKey('uploads/gallery/abc.webp')).toBe(false)
    const image = { key: photo, thumbKey: pendingKey('gallery'), width: 1, height: 1 }
    expect(gallerySchema.safeParse({ photos: [{ id: 'a', image }] }).success).toBe(true)
    const pdf = { key: pendingKey('resume'), fileName: 'r.pdf' }
    expect(resumeSchema.safeParse({ pdf, sections: [] }).success).toBe(true)
  })

  it('finds and replaces keys anywhere, without changing the original', () => {
    const a = pendingKey('gallery')
    const b = pendingKey('gallery')
    const data = { photos: [{ image: { key: a, thumbKey: b }, caption: a.slice(8) }], other: 1 }
    expect(pendingKeysIn(data).sort()).toEqual([a, b].sort())
    const replaced = replaceKeys(data, new Map([[a, 'uploads/gallery/real.webp']]))
    expect(replaced.photos[0].image).toEqual({ key: 'uploads/gallery/real.webp', thumbKey: b })
    expect(data.photos[0].image.key).toBe(a)
  })

  it('uploads only the files still used, then swaps in their real keys', async () => {
    const used = pendingKey('home')
    const dropped = pendingKey('home')
    const pending = new Map([
      [used, { blob: new Blob(['a']), folder: 'home' as const, url: '' }],
      [dropped, { blob: new Blob(['b']), folder: 'home' as const, url: '' }],
    ])
    const api = {
      createUpload: vi.fn(async () => ({ key: 'uploads/home/real.webp', url: '', fields: {} })),
      uploadFile: vi.fn(async () => {}),
    } as unknown as Api
    const result = await uploadPending(api, { background: { key: used } }, pending)
    expect(result).toEqual({ background: { key: 'uploads/home/real.webp' } })
    expect(api.uploadFile).toHaveBeenCalledTimes(1)
  })

  it('stops before saving if an upload fails', async () => {
    const key = pendingKey('home')
    const pending = new Map([[key, { blob: new Blob(['a']), folder: 'home' as const, url: '' }]])
    const api = {
      createUpload: async () => ({ key: 'x', url: '', fields: {} }),
      uploadFile: async () => {
        throw new Error('network')
      },
    } as unknown as Api
    await expect(uploadPending(api, { key }, pending)).rejects.toThrow('network')
  })
})
