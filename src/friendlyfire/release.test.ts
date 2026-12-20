import { describe, expect, it } from 'vitest'
import { formatSize, loadRelease } from './release.ts'

const answer = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

const good = {
  stage: { width: 480, height: 360 },
  downloads: [{ id: 'windows', file: 'Friendly-Fire-Windows.zip', bytes: 90_000_000 }],
  released: '2026-12-20T12:00:00.000Z',
}

describe('loadRelease', () => {
  it('reads a release', async () => {
    expect(await loadRelease(answer(200, good))).toMatchObject({ stage: good.stage, downloads: good.downloads })
  })

  it('is null when there is no game yet', async () => {
    // A missing file comes back as 403 from the private bucket.
    expect(await loadRelease(answer(403, {}))).toBeNull()
    expect(await loadRelease(answer(404, {}))).toBeNull()
  })

  it('is null for a damaged file or a failed request', async () => {
    expect(await loadRelease(answer(200, { stage: {} }))).toBeNull()
    expect(await loadRelease((async () => Promise.reject(new Error('offline'))) as typeof fetch)).toBeNull()
  })

  it('refuses download names that are paths', async () => {
    const bad = { ...good, downloads: [{ id: 'windows', file: '../admin/x.zip', bytes: 1 }] }
    expect(await loadRelease(answer(200, bad))).toBeNull()
  })
})

describe('formatSize', () => {
  it('rounds to MB or KB', () => {
    expect(formatSize(87_400_000)).toBe('87 MB')
    expect(formatSize(640_000)).toBe('640 KB')
    expect(formatSize(10)).toBe('1 KB')
  })
})
