import { z } from 'zod'
import {
  contentSchemas,
  parseContent,
  type PageContent,
  type PageName,
} from '../../src/shared/content/schemas.ts'
import { uploadRequestSchema, type UploadRequest } from '../../src/shared/content/uploads.ts'

export type Role = 'owner' | 'editor'

export interface Admin {
  /** Cognito's ID for the account, not an email address. */
  id: string
  email: string
  role: Role | null
  /** False until the invited person has chosen a password. */
  active: boolean
}

/** Everything the API needs from AWS, so the rules below can be tested without it. */
export interface Services {
  /** Null if the account no longer exists or has no role. Always a live lookup. */
  roleOf(id: string): Promise<Role | null>
  getAdmin(id: string): Promise<Admin | null>
  listAdmins(): Promise<Admin[]>
  /** Returns false if the email already has an account. */
  inviteAdmin(email: string, role: Role): Promise<boolean>
  resendInvite(email: string): Promise<void>
  setRole(id: string, role: Role): Promise<void>
  removeAdmin(id: string): Promise<void>

  readContent(page: PageName): Promise<{ data: unknown; version: string } | null>
  /** Null `expected` means the page must not exist yet. Returns null on a conflict. */
  writeContent(page: PageName, data: unknown, expected: string | null): Promise<string | null>
  fileExists(key: string): Promise<boolean>
  deleteFile(key: string): Promise<void>
  createUpload(request: UploadRequest): Promise<unknown>
}

export interface ApiRequest {
  method: string
  path: string
  /** Verified by API Gateway before this code runs. */
  claims: Record<string, unknown>
  body: string | undefined
}

export interface ApiResponse {
  status: number
  body?: unknown
}

class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const MAX_BODY_BYTES = 1_000_000

const saveSchema = z.object({ data: z.unknown(), version: z.string().max(200).nullable() })
const roleSchema = z.object({ role: z.enum(['owner', 'editor']) })
const inviteSchema = roleSchema.extend({ email: z.email().max(254).toLowerCase() })

function readBody<T>(schema: z.ZodType<T>, body: string | undefined): T {
  if (!body) throw new HttpError(400, 'Request body is missing')
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new HttpError(413, 'Request is too large')
  let json: unknown
  try {
    json = JSON.parse(body)
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON')
  }
  return schema.parse(json)
}

/** Every uploaded file a page refers to. */
export function fileKeys(data: unknown): Set<string> {
  const keys = new Set<string>()
  const visit = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(visit)
    else if (value && typeof value === 'object') {
      for (const [name, child] of Object.entries(value)) {
        if ((name === 'key' || name === 'thumbKey') && typeof child === 'string') keys.add(child)
        else visit(child)
      }
    }
  }
  visit(data)
  return keys
}

export function createApp(services: Services) {
  async function getContent(page: PageName): Promise<ApiResponse> {
    const stored = await services.readContent(page)
    return { status: 200, body: stored ?? { data: null, version: null } }
  }

  async function saveContent<P extends PageName>(
    page: P,
    body: string | undefined,
  ): Promise<ApiResponse> {
    const request = readBody(saveSchema, body)
    const data: PageContent[P] = parseContent(page, request.data)
    const before = fileKeys((await services.readContent(page))?.data)
    const after = fileKeys(data)

    for (const key of after) {
      if (!before.has(key) && !(await services.fileExists(key))) {
        throw new HttpError(400, 'An uploaded file is missing. Please upload it again.')
      }
    }

    const version = await services.writeContent(page, data, request.version)
    if (version === null) throw new HttpError(409, 'This page was changed by someone else')

    // Only after a successful save. Versioning keeps deleted files recoverable.
    const dropped = [...before].filter((key) => key.startsWith('uploads/') && !after.has(key))
    const results = await Promise.allSettled(dropped.map((key) => services.deleteFile(key)))
    for (const result of results) {
      if (result.status === 'rejected') console.error('Could not delete a file', result.reason)
    }
    return { status: 200, body: { data, version } }
  }

  /** Refuses any change that would leave nobody able to manage admins. */
  async function protectLastOwner(id: string) {
    const owners = (await services.listAdmins()).filter(
      (admin) => admin.role === 'owner' && admin.active,
    )
    if (!owners.some((owner) => owner.id !== id)) {
      throw new HttpError(409, 'The last owner cannot be removed or changed to an editor')
    }
  }

  async function requireAdmin(id: string): Promise<Admin> {
    const admin = await services.getAdmin(id)
    if (!admin) throw new HttpError(404, 'Admin not found')
    return admin
  }

  async function route(request: ApiRequest): Promise<ApiResponse> {
    const { method, claims, body } = request
    const id = claims.sub
    // ID tokens pass API Gateway's check too; only access tokens may call the API.
    if (claims.token_use !== 'access' || typeof id !== 'string') {
      throw new HttpError(401, 'Please sign in again')
    }
    const username = typeof claims.username === 'string' ? claims.username : id
    const role = await services.roleOf(username)
    if (!role) throw new HttpError(403, 'This account no longer has access')

    const parts = request.path.split('/').filter(Boolean)
    const at = `${method} /${parts.map((part, index) => (index === 1 ? '*' : part)).join('/')}`

    switch (at) {
      case 'GET /me': {
        const admin = await requireAdmin(username)
        return { status: 200, body: { ...admin, role } }
      }
      case 'GET /content/*':
      case 'PUT /content/*': {
        const page = parts[1]
        if (!Object.hasOwn(contentSchemas, page)) throw new HttpError(404, 'Not found')
        return method === 'GET'
          ? getContent(page as PageName)
          : saveContent(page as PageName, body)
      }
      case 'POST /uploads': {
        const upload = readBody(uploadRequestSchema, body)
        return { status: 200, body: await services.createUpload(upload) }
      }
    }

    if (parts[0] === 'admins') {
      if (role !== 'owner') throw new HttpError(403, 'Only owners can manage admins')
      switch (at) {
        case 'GET /admins':
          return { status: 200, body: await services.listAdmins() }
        case 'POST /admins': {
          const invite = readBody(inviteSchema, body)
          if (!(await services.inviteAdmin(invite.email, invite.role))) {
            throw new HttpError(409, 'That email already has an account')
          }
          return { status: 201 }
        }
        case 'POST /admins/*/resend': {
          const admin = await requireAdmin(parts[1])
          if (admin.active) throw new HttpError(409, 'That person has already signed in')
          await services.resendInvite(admin.email)
          return { status: 204 }
        }
        case 'PATCH /admins/*': {
          const change = readBody(roleSchema, body)
          const admin = await requireAdmin(parts[1])
          if (change.role !== 'owner') await protectLastOwner(admin.id)
          await services.setRole(admin.id, change.role)
          return { status: 204 }
        }
        case 'DELETE /admins/*': {
          const admin = await requireAdmin(parts[1])
          await protectLastOwner(admin.id)
          await services.removeAdmin(admin.id)
          return { status: 204 }
        }
      }
    }
    throw new HttpError(404, 'Not found')
  }

  return async function handle(request: ApiRequest): Promise<ApiResponse> {
    try {
      return await route(request)
    } catch (error) {
      if (error instanceof HttpError) {
        return { status: error.status, body: { message: error.message } }
      }
      if (error instanceof z.ZodError) {
        const issues = error.issues.map(({ path, message }) => ({ path, message }))
        return { status: 400, body: { message: 'Some of the content is not valid', issues } }
      }
      // Details go to the log, never to the caller.
      console.error(error)
      return { status: 500, body: { message: 'Something went wrong. Please try again.' } }
    }
  }
}

