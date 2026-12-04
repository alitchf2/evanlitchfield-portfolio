import type { Auth } from './auth.ts'

/**
 * Development stand-in for login. Any email works with the password "password".
 * Use "temporary" to see the first sign-in screen. The reset code is 123456.
 */
export const MOCK_SESSION = 'mock-signed-in'

const fail = (name: string) => Object.assign(new Error(name), { name })

export const mockAuth: Auth = {
  isSignedIn: async () => sessionStorage.getItem(MOCK_SESSION) !== null,
  async signIn(email, password) {
    if (password === 'temporary') return 'new-password'
    if (password !== 'password') throw fail('NotAuthorizedException')
    sessionStorage.setItem(MOCK_SESSION, email)
    return 'done'
  },
  async setFirstPassword() {
    sessionStorage.setItem(MOCK_SESSION, 'new-admin@example.com')
  },
  requestReset: async () => {},
  async finishReset(_email, code) {
    if (code !== '123456') throw fail('CodeMismatchException')
  },
  signOut: async () => sessionStorage.removeItem(MOCK_SESSION),
  accessToken: async () => sessionStorage.getItem(MOCK_SESSION),
}
