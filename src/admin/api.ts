import type { MessagePage } from '../shared/content/contact.ts'
import type { PageName } from '../shared/content/schemas.ts'
import type { UploadRequest, UploadTicket } from '../shared/content/uploads.ts'
import type { Auth } from './auth.ts'

export type Role = 'owner' | 'editor'

export interface AdminAccount {
  id: string
  email: string
  role: Role | null
  active: boolean
}

export interface StoredPage {
  /** Null if the page has never been saved. */
  data: unknown
  version: string | null
}

export interface Api {
  me(): Promise<AdminAccount>
  getContent(page: PageName): Promise<StoredPage>
  saveContent(page: PageName, data: unknown, version: string | null): Promise<StoredPage>
  createUpload(request: UploadRequest): Promise<UploadTicket>
  uploadFile(ticket: UploadTicket, file: Blob): Promise<void>
  /** Where a saved file can be seen. */
  mediaUrl(key: string): string
  listAdmins(): Promise<AdminAccount[]>
  inviteAdmin(email: string, role: Role): Promise<void>
  setRole(id: string, role: Role): Promise<void>
  resendInvite(id: string): Promise<void>
  removeAdmin(id: string): Promise<void>
  /** Newest first. Pass the last page's `next` to get older ones. */
  listMessages(after?: string | null): Promise<MessagePage>
  setMessageRead(id: string, read: boolean): Promise<void>
  deleteMessage(id: string): Promise<void>
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return "Couldn't reach the server. Check your connection and try again."
}

export function createApi(baseUrl: string, mediaBase: string, auth: Auth): Api {
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await auth.accessToken()
    if (!token) throw new ApiError(401, 'Please sign in again.')
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    })
    const text = await response.text()
    let parsed: { message?: string } | undefined
    try {
      parsed = text ? JSON.parse(text) : undefined
    } catch {
      parsed = undefined
    }
    if (!response.ok) {
      throw new ApiError(response.status, parsed?.message ?? 'Something went wrong. Please try again.')
    }
    return parsed as T
  }

  const base = mediaBase.replace(/\/$/, '')
  const admin = (id: string) => `/admins/${encodeURIComponent(id)}`

  return {
    me: () => request('GET', '/me'),
    getContent: (page) => request('GET', `/content/${page}`),
    saveContent: (page, data, version) => request('PUT', `/content/${page}`, { data, version }),
    createUpload: (upload) => request('POST', '/uploads', upload),
    async uploadFile(ticket, file) {
      const form = new FormData()
      for (const [name, value] of Object.entries(ticket.fields)) form.append(name, value)
      // S3 requires the file to come last.
      form.append('file', file)
      const response = await fetch(ticket.url, { method: 'POST', body: form })
      if (!response.ok) throw new ApiError(response.status, 'A file could not be uploaded.')
    },
    mediaUrl: (key) => `${base}/${key}`,
    listAdmins: () => request('GET', '/admins'),
    inviteAdmin: (email, role) => request('POST', '/admins', { email, role }),
    setRole: (id, role) => request('PATCH', admin(id), { role }),
    resendInvite: (id) => request('POST', `${admin(id)}/resend`),
    removeAdmin: (id) => request('DELETE', admin(id)),
    listMessages: (after) =>
      request('GET', after ? `/messages?after=${encodeURIComponent(after)}` : '/messages'),
    setMessageRead: (id, read) => request('PATCH', `/messages/${encodeURIComponent(id)}`, { read }),
    deleteMessage: (id) => request('DELETE', `/messages/${encodeURIComponent(id)}`),
  }
}
