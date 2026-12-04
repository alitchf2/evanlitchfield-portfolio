import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, fileKeys, type Admin, type Role, type Services } from './app.ts'
import { downloadHeader } from './aws.ts'
import type { Message } from '../../src/shared/content/contact.ts'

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
  const messages = new Map<string, Message>()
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
    verifyHuman: vi.fn(async (token) => token === 'pass'),
    canReceiveMail: async (domain) => domain !== 'nomail.example',
    saveMessage: async (message) => {
      const id = `20261204T120000${String(++count).padStart(3, '0')}Z-${UUID}`
      messages.set(id, { ...message, id, sentAt: '', read: false, emailed: false })
      return id
    },
    emailMessage: vi.fn(async () => {}),
    markEmailed: async (id) => void (messages.get(id)!.emailed = true),
    listMessages: async () => ({ messages: [...messages.values()].reverse(), next: null }),
    setRead: async (id, read) => {
      const message = messages.get(id)
      if (message) message.read = read
      return !!message
    },
    deleteMessage: async (id) => void messages.delete(id),
  }
  return { services, admins, pages, files, messages }
}

const UUID = '0b6f8c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b'
const MESSAGE_ID = `20261204T120000001Z-${UUID}`
const contact = { name: 'Ann', email: 'ann@example.com', subject: 'Hi', message: 'Hello', token: 'pass' }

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
    ['GET /messages', undefined, false],
    [`PATCH /messages/${MESSAGE_ID}`, { read: true }, false],
    [`DELETE /messages/${MESSAGE_ID}`, undefined, false],
  ]

  beforeEach(async () => {
    addAdmin('pending', 'editor', false)
    await fake.services.saveMessage(contact)
  })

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
    await fake.services.saveMessage(contact)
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

describe('contact form', () => {
  const send = (body: unknown, ip = '203.0.113.5') =>
    createApp(fake.services)({
      method: 'POST',
      path: '/contact',
      claims: {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
      ip,
    })

  it('needs no login, stores the message, then emails it', async () => {
    expect((await send(contact)).status).toBe(201)
    const [stored] = fake.messages.values()
    expect(stored).toMatchObject({ name: 'Ann', email: 'ann@example.com', emailed: true })
    expect(stored).not.toHaveProperty('token')
    expect(fake.services.verifyHuman).toHaveBeenCalledWith('pass', '203.0.113.5')
    expect(fake.services.emailMessage).toHaveBeenCalledWith({
      name: 'Ann', email: 'ann@example.com', subject: 'Hi', message: 'Hello',
    })
  })

  it('keeps the message if the email fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fake.services.emailMessage).mockRejectedValueOnce(new Error('SES down'))
    expect((await send(contact)).status).toBe(201)
    expect([...fake.messages.values()][0].emailed).toBe(false)
  })

  it('refuses a failed or reused bot check, and asks for a new one', async () => {
    const result = await send({ ...contact, token: 'used' })
    expect(result).toMatchObject({ status: 403, body: { retryCheck: true } })
    expect(fake.messages.size).toBe(0)
  })

  it('refuses an email domain that takes no mail, before using up the bot check', async () => {
    const result = await send({ ...contact, email: 'ann@nomail.example' })
    expect(result).toMatchObject({ status: 400, body: { field: 'email' } })
    expect(fake.services.verifyHuman).not.toHaveBeenCalled()
    expect(fake.messages.size).toBe(0)
  })

  it.each([
    ['no name', { ...contact, name: ' ' }],
    ['a bad email', { ...contact, email: 'ann@' }],
    ['a two-line subject', { ...contact, subject: 'Hi\r\nBcc: x@example.com' }],
    ['a two-line name', { ...contact, name: 'Ann\nBcc: x@example.com' }],
    ['no message', { ...contact, message: '' }],
    ['a long message', { ...contact, message: 'x'.repeat(5001) }],
    ['no bot check', { ...contact, token: '' }],
    ['not JSON', '{'],
  ])('rejects %s', async (_name, body) => {
    expect((await send(body)).status).toBe(400)
    expect(fake.messages.size).toBe(0)
    expect(fake.services.verifyHuman).not.toHaveBeenCalled()
  })

  it('rejects oversized requests', async () => {
    expect((await send({ ...contact, extra: 'x'.repeat(30_000) })).status).toBe(413)
  })

  it('is the only route without a login', async () => {
    expect((await call(null, 'GET /contact')).status).toBe(401)
    expect((await call(null, 'POST /contact/x', contact)).status).toBe(401)
  })
})

describe('reading messages', () => {
  beforeEach(async () => {
    await fake.services.saveMessage(contact)
  })

  it('lists, marks read, and deletes', async () => {
    const list = await call('owner', 'GET /messages')
    expect(list).toMatchObject({ status: 200, body: { messages: [{ id: MESSAGE_ID, read: false }] } })
    expect((await call('owner', `PATCH /messages/${MESSAGE_ID}`, { read: true })).status).toBe(204)
    expect(fake.messages.get(MESSAGE_ID)!.read).toBe(true)
    expect((await call('owner', `DELETE /messages/${MESSAGE_ID}`)).status).toBe(204)
    expect(fake.messages.size).toBe(0)
    expect((await call('owner', `PATCH /messages/${MESSAGE_ID}`, { read: true })).status).toBe(404)
  })

  it.each(['GET /messages/../admins', 'DELETE /messages/x', 'PATCH /messages/__proto__'])(
    'rejects the odd address %s',
    async (route) => {
      expect((await call('owner', route, { read: true })).status).toBe(404)
    },
  )

  it('checks the page cursor', async () => {
    const at = (after: string) =>
      createApp(fake.services)({
        method: 'GET',
        path: '/messages',
        claims: { sub: 'owner', username: 'owner', token_use: 'access' },
        body: undefined,
        query: { after },
      })
    expect((await at(MESSAGE_ID)).status).toBe(200)
    expect((await at('nope')).status).toBe(400)
  })
})

it('hides internal errors from the caller', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  fake.services.readContent = () => Promise.reject(new Error('secret detail'))
  const result = await call('editor', 'GET /content/home')
  expect(result.status).toBe(500)
  expect(JSON.stringify(result.body)).not.toContain('secret')
})
