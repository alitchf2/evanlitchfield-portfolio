import type { Auth } from './auth.ts'

export interface AdminAccount {
  id: string
  email: string
  role: 'owner' | 'editor' | null
  active: boolean
}

export interface Api {
  me(): Promise<AdminAccount>
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function createApi(baseUrl: string, auth: Auth): Api {
  async function request<T>(method: string, path: string): Promise<T> {
    const token = await auth.accessToken()
    if (!token) throw new ApiError(401, 'Please sign in again.')
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000),
    })
    const text = await response.text()
    const body = text ? JSON.parse(text) : undefined
    if (!response.ok) {
      throw new ApiError(response.status, body?.message ?? 'Something went wrong.')
    }
    return body as T
  }

  return { me: () => request('GET', '/me') }
}
