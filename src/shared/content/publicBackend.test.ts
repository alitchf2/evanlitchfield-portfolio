import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPublicBackend } from './publicBackend.ts'
import { loadPage } from './store.ts'

const backend = createPublicBackend('https://media.example.com/')
const reply = (response: Response | Error) => {
  const fetch = vi.fn(async () => {
    if (response instanceof Error) throw response
    return response
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

describe('public content', () => {
  it('reads saved content', async () => {
    const fetch = reply(Response.json({ title: 'Saved', subtitle: '', background: null }))
    const page = await loadPage(backend, 'home')
    expect(page).toMatchObject({ isPlaceholder: false, data: { title: 'Saved' } })
    expect(fetch).toHaveBeenCalledWith(
      'https://media.example.com/content/home.json',
      expect.objectContaining({ cache: 'no-cache' }),
    )
  })

  it('shows the placeholder only for a 404', async () => {
    reply(new Response('', { status: 404 }))
    expect((await loadPage(backend, 'home')).isPlaceholder).toBe(true)
  })

  it.each([403, 429, 500, 503])('treats %i as a failure', async (status) => {
    reply(new Response('', { status }))
    await expect(loadPage(backend, 'home')).rejects.toThrow()
  })

  it('treats a network fault or an HTML reply as a failure', async () => {
    reply(new TypeError('Failed to fetch'))
    await expect(loadPage(backend, 'home')).rejects.toThrow()
    reply(new Response('<!doctype html>', { status: 200 }))
    await expect(loadPage(backend, 'home')).rejects.toThrow()
  })
})
