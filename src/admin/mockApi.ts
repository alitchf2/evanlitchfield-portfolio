import { createMockBackend } from '../shared/content/mockBackend.ts'
import { ConflictError } from '../shared/content/store.ts'
import { ApiError, type AdminAccount, type Api } from './api.ts'
import { MOCK_SESSION } from './mockAuth.ts'

/**
 * Development stand-in for the API. Pages are kept in this browser's storage,
 * which the main site's dev server can't see. Uploaded files last until the tab
 * is reloaded.
 */
export function createMockApi(): Api {
  const backend = createMockBackend(localStorage)
  const files = new Map<string, string>()
  const me = (): AdminAccount => ({
    id: 'me',
    email: sessionStorage.getItem(MOCK_SESSION) ?? 'you@example.com',
    role: 'owner',
    active: true,
  })
  // Built on first use, so it shows whoever signed in.
  let list: AdminAccount[] | null = null
  const all = () =>
    (list ??= [me(), { id: 'evan', email: 'evan@example.com', role: 'owner', active: false }])
  const find = (id: string) => {
    const admin = all().find((entry) => entry.id === id)
    if (!admin) throw new ApiError(404, 'Admin not found')
    return admin
  }
  const lastOwner = (id: string) => {
    if (!all().some((admin) => admin.id !== id && admin.role === 'owner' && admin.active)) {
      throw new ApiError(409, 'The last owner cannot be removed or changed to an editor')
    }
  }

  return {
    me: async () => me(),
    async getContent(page) {
      const stored = await backend.read(page)
      return stored ?? { data: null, version: null }
    },
    async saveContent(page, data, version) {
      try {
        return { data, version: await backend.write(page, data, version) }
      } catch (error) {
        if (error instanceof ConflictError) {
          throw new ApiError(409, 'This page was changed by someone else')
        }
        throw error
      }
    },
    async createUpload({ folder }) {
      const extension = folder === 'resume' ? 'pdf' : 'webp'
      return { key: `uploads/${folder}/${crypto.randomUUID()}.${extension}`, url: '', fields: {} }
    },
    async uploadFile(ticket, file) {
      files.set(ticket.key, URL.createObjectURL(file))
    },
    // Uploads made before a reload are gone, so show a grey block instead.
    mediaUrl: (key) =>
      files.get(key) ??
      `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="100%" height="100%" fill="%23999"/></svg>')}`,
    listAdmins: async () => all(),
    async inviteAdmin(email, role) {
      if (all().some((admin) => admin.email === email)) {
        throw new ApiError(409, 'That email already has an account')
      }
      list = [...all(), { id: crypto.randomUUID(), email, role, active: false }]
    },
    async setRole(id, role) {
      if (role !== 'owner') lastOwner(id)
      list = all().map((admin) => (admin.id === find(id).id ? { ...admin, role } : admin))
    },
    async resendInvite(id) {
      if (find(id).active) throw new ApiError(409, 'That person has already signed in')
    },
    async removeAdmin(id) {
      lastOwner(find(id).id)
      list = all().filter((admin) => admin.id !== id)
    },
  }
}
