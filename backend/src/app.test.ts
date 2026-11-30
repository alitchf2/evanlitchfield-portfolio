import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, fileKeys, type Admin, type Role, type Services } from './app.ts'
import { downloadHeader } from './aws.ts'

const home = { title: 'Evan', subtitle: '', background: null }
const photo = (key: string) => ({
  ...home,
  background: { key: `uploads/home/${key}.webp`, width: 10, height: 10 },
})

/** An in-memory stand-in for AWS. */
function fakeServices() {
  const admins = new Map<string, Admin>()
  const pages = new Map<string, { data: unknown; version: string }>()
  const files = new Set<string>()
  let count = 0
  const services: Services = {
    roleOf: async (id) => admins.get(id)?.role ?? null,
    getAdmin: async (id) => admins.get(id) ?? null,
    listAdmins: async () => [...admins.values()],
    inviteAdmin: async (email, role) => {
      if ([...admins.values()].some((admin) => admin.email === email)) return false
      admins.set(email, { id: email, email, role, active: false })
      return true
    },
    resendInvite: vi.fn(async () => {}),
    setRole: async (id, role) => void admins.set(id, { ...admins.get(id)!, role }),
    removeAdmin: async (id) => void admins.delete(id),
    readContent: async (page) => pages.get(page) ?? null,
    writeContent: async (page, data, expected) => {
      if ((pages.get(page)?.version ?? null) !== expected) return null
      const version = `v${++count}`
      pages.set(page, { data, version })
      return version
    },
    fileExists: async (key) => files.has(key),
    deleteFile: vi.fn(async (key) => void files.delete(key)),
    createUpload: vi.fn(async () => ({ key: 'k' })),
  }
  return { services, admins, pages, files }
}

let fake: ReturnType<typeof fakeServices>
const addAdmin = (id: string, role: Role | null, active = true) =>
  fake.admins.set(id, { id, email: `${id}@example.com`, role, active })

async function call(as: string | null, route: string, body?: unknown, claims: object = {}) {
  const [method, path] = route.split(' ')
  return createApp(fake.services)({
    method,
    path,
    claims: as ? { sub: as, username: as, token_use: 'access', ...claims } : {},
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
}

beforeEach(() => {
  fake = fakeServices()
  addAdmin('owner', 'owner')
  addAdmin('editor', 'editor')
  addAdmin('nobody', null)
})

describe('who may call what', () => {
  const routes: [string, unknown, boolean][] = [
    ['GET /me', undefined, true],
    ['GET /content/home', undefined, true],
    ['PUT /content/home', { data: home, version: null }, true],
    ['POST /uploads', { folder: 'gallery' }, true],
    ['GET /admins', undefined, false],
    ['POST /admins', { email: 'new@example.com', role: 'editor' }, false],
    ['PATCH /admins/editor', { role: 'owner' }, false],
    ['POST /admins/pending/resend', undefined, false],
    ['DELETE /admins/editor', undefined, false],
  ]

  beforeEach(() => addAdmin('pending', 'editor', false))

  it.each(routes)('%s', async (route, body, editorsAllowed) => {
    expect((await call(null, route, body)).status).toBe(401)
    expect((await call('owner', route, body, { token_use: 'id' })).status).toBe(401)
    expect((await call('nobody', route, body)).status).toBe(403)
    expect((await call('deleted', route, body)).status).toBe(403)
    const asEditor = await call('editor', route, body)
    if (editorsAllowed) expect(asEditor.status).toBeLessThan(300)
    else expect(asEditor.status).toBe(403)

    fake = fakeServices()
    addAdmin('owner', 'owner')
    addAdmin('editor', 'editor')
    addAdmin('pending', 'editor', false)
    expect((await call('owner', route, body)).status).toBeLessThan(300)
  })

  it('checks the live role, not what the token says', async () => {
    const claims = { 'cognito:groups': '[owners]' }
    expect((await call('editor', 'GET /admins', undefined, claims)).status).toBe(403)
    fake.admins.delete('owner')
    expect((await call('owner', 'GET /me')).status).toBe(403)
  })

  it.each(['GET /', 'GET /nope', 'GET /content', 'GET /content/secrets', 'GET /content/toString',
    'PUT /content/__proto__', 'DELETE /content/home', 'GET /content/home/extra', 'POST /me'])(
    '%s is not found',
    async (route) => {
      expect((await call('owner', route, { data: home, version: null })).status).toBe(404)
    },
  )
})

describe('saving content', () => {
  it('saves, reads back, and refuses a stale save', async () => {
    const first = await call('editor', 'PUT /content/home', { data: home, version: null })
    expect(first).toMatchObject({ status: 200, body: { version: 'v1' } })
    const again = await call('editor', 'PUT /content/home', { data: home, version: null })
    expect(again.status).toBe(409)
    const update = { data: { ...home, title: 'B' }, version: 'v1' }
    expect((await call('editor', 'PUT /content/home', update)).status).toBe(200)
    expect((await call('editor', 'PUT /content/home', update)).status).toBe(409)
    expect(await call('editor', 'GET /content/home')).toMatchObject({
      body: { data: { title: 'B' }, version: 'v2' },
    })
  })

  it('says when a page was never saved', async () => {
    expect(await call('editor', 'GET /content/about')).toEqual({
      status: 200,
      body: { data: null, version: null },
    })
  })

  it.each([
    ['no body', undefined],
    ['not JSON', '{'],
    ['no data', { version: null }],
    ['bad content', { data: { ...home, title: '' }, version: null }],
    ['another page', { data: { photos: [] }, version: null }],
    ['a bad file path', { data: photo('../../content/home'), version: null }],
  ])('rejects %s', async (_name, body) => {
    expect((await call('editor', 'PUT /content/home', body)).status).toBe(400)
    expect(fake.pages.size).toBe(0)
  })

  it('rejects oversized requests', async () => {
    const body = JSON.stringify({ data: { ...home, title: 'x'.repeat(1_000_001) }, version: null })
    expect((await call('editor', 'PUT /content/home', body)).status).toBe(413)
  })

  it('drops unknown fields', async () => {
    await call('editor', 'PUT /content/home', { data: { ...home, extra: 1 }, version: null })
    expect(fake.pages.get('home')!.data).toEqual(home)
  })

  it('refuses a file that was not uploaded', async () => {
    const body = { data: photo('a'), version: null }
    expect((await call('editor', 'PUT /content/home', body)).status).toBe(400)
    fake.files.add('uploads/home/a.webp')
    expect((await call('editor', 'PUT /content/home', body)).status).toBe(200)
  })

  it('deletes replaced files only after a successful save', async () => {
    fake.files.add('uploads/home/a.webp').add('uploads/home/b.webp')
    await call('editor', 'PUT /content/home', { data: photo('a'), version: null })
    await call('editor', 'PUT /content/home', { data: photo('b'), version: 'stale' })
    expect(fake.files.has('uploads/home/a.webp')).toBe(true)
    await call('editor', 'PUT /content/home', { data: photo('b'), version: 'v1' })
    expect([...fake.files]).toEqual(['uploads/home/b.webp'])
  })

  it('still succeeds if cleaning up an old file fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fake.files.add('uploads/home/a.webp')
    await call('editor', 'PUT /content/home', { data: photo('a'), version: null })
    vi.mocked(fake.services.deleteFile).mockRejectedValueOnce(new Error('down'))
    const result = await call('editor', 'PUT /content/home', { data: home, version: 'v1' })
    expect(result.status).toBe(200)
  })

  it('finds every file a page refers to', () => {
    const data = { pdf: { key: 'a' }, photos: [{ image: { key: 'b', thumbKey: 'c' } }], key: 1 }
    expect(fileKeys(data)).toEqual(new Set(['a', 'b', 'c']))
    expect(fileKeys(undefined)).toEqual(new Set())
  })
})

describe('uploads', () => {
  it.each([{}, { folder: 'secrets' }, { folder: '../content' }, { folder: 'toString' }])(
    'rejects %j',
    async (body) => {
      expect((await call('editor', 'POST /uploads', body)).status).toBe(400)
      expect(fake.services.createUpload).not.toHaveBeenCalled()
    },
  )

  it('makes safe download names', () => {
    expect(downloadHeader('Evan Résumé".pdf\r\nX: y')).toBe(
      `attachment; filename="Evan R_sum__.pdf__X_ y"; filename*=UTF-8''Evan%20R%C3%A9sum%C3%A9%22.pdf%0D%0AX%3A%20y`,
    )
  })
})

describe('managing admins', () => {
  it('protects the last owner', async () => {
    expect((await call('owner', 'DELETE /admins/owner')).status).toBe(409)
    expect((await call('owner', 'PATCH /admins/owner', { role: 'editor' })).status).toBe(409)
    expect(fake.admins.get('owner')!.role).toBe('owner')
  })

  it('does not count an owner who has never signed in', async () => {
    addAdmin('invited', 'owner', false)
    expect((await call('owner', 'DELETE /admins/owner')).status).toBe(409)
    expect((await call('owner', 'DELETE /admins/invited')).status).toBe(204)
  })

  it('lets one of two owners be removed', async () => {
    addAdmin('second', 'owner')
    expect((await call('owner', 'PATCH /admins/second', { role: 'editor' })).status).toBe(204)
    expect((await call('owner', 'DELETE /admins/second')).status).toBe(204)
    expect(fake.admins.has('second')).toBe(false)
  })

  it('removes an editor, who then loses access at once', async () => {
    expect((await call('owner', 'DELETE /admins/editor')).status).toBe(204)
    expect((await call('editor', 'GET /me')).status).toBe(403)
  })

  it('invites once per email and checks the address and role', async () => {
    const invite = { email: 'New@Example.com', role: 'editor' }
    expect((await call('owner', 'POST /admins', invite)).status).toBe(201)
    expect(fake.admins.has('new@example.com')).toBe(true)
    expect((await call('owner', 'POST /admins', invite)).status).toBe(409)
    const bad = [{ email: 'nope', role: 'editor' }, { email: 'a@example.com', role: 'root' }]
    for (const body of bad) expect((await call('owner', 'POST /admins', body)).status).toBe(400)
  })

  it('resends only to people who have not signed in', async () => {
    expect((await call('owner', 'POST /admins/editor/resend')).status).toBe(409)
    addAdmin('invited', 'editor', false)
    expect((await call('owner', 'POST /admins/invited/resend')).status).toBe(204)
    expect((await call('owner', 'POST /admins/missing/resend')).status).toBe(404)
  })
})

it('hides internal errors from the caller', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  fake.services.readContent = () => Promise.reject(new Error('secret detail'))
  const result = await call('editor', 'GET /content/home')
  expect(result.status).toBe(500)
  expect(JSON.stringify(result.body)).not.toContain('secret')
})
