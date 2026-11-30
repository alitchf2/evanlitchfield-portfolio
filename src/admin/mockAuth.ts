import type { Auth } from './auth.ts'
import type { Api } from './api.ts'

/**
 * Development stand-in for login. Any email works with the password "password".
 * Use "temporary" to see the first sign-in screen. The reset code is 123456.
 */
const KEY = 'mock-signed-in'

const fail = (name: string) => Object.assign(new Error(name), { name })

export const mockAuth: Auth = {
  isSignedIn: async () => sessionStorage.getItem(KEY) !== null,
  async signIn(email, password) {
    if (password === 'temporary') return 'new-password'
    if (password !== 'password') throw fail('NotAuthorizedException')
    sessionStorage.setItem(KEY, email)
    return 'done'
  },
  async setFirstPassword() {
    sessionStorage.setItem(KEY, 'new-admin@example.com')
  },
  requestReset: async () => {},
  async finishReset(_email, code) {
    if (code !== '123456') throw fail('CodeMismatchException')
  },
  signOut: async () => sessionStorage.removeItem(KEY),
  accessToken: async () => sessionStorage.getItem(KEY),
}

export const mockApi: Api = {
  me: async () => ({
    id: 'mock',
    email: sessionStorage.getItem(KEY) ?? '',
    role: 'owner',
    active: true,
  }),
}
