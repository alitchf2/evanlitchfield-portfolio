import { Amplify } from 'aws-amplify'
import {
  confirmResetPassword,
  confirmSignIn,
  fetchAuthSession,
  getCurrentUser,
  resetPassword,
  signIn,
  signOut,
} from 'aws-amplify/auth'
import type { Auth } from './auth.ts'

export function createCognitoAuth(userPoolId: string, userPoolClientId: string): Auth {
  Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId } } })

  const accessToken = async () => {
    const { tokens } = await fetchAuthSession()
    return tokens?.accessToken.toString() ?? null
  }

  return {
    async isSignedIn() {
      try {
        await getCurrentUser()
      } catch {
        return false
      }
      return (await accessToken()) !== null
    },
    async signIn(email, password) {
      // A leftover session on this browser would make signing in fail.
      await signOut().catch(() => {})
      const { nextStep } = await signIn({ username: email.trim(), password })
      if (nextStep.signInStep === 'DONE') return 'done'
      if (nextStep.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') {
        return 'new-password'
      }
      throw new Error(`Unexpected sign-in step: ${nextStep.signInStep}`)
    },
    async setFirstPassword(password) {
      await confirmSignIn({ challengeResponse: password })
    },
    async requestReset(email) {
      await resetPassword({ username: email.trim() })
    },
    async finishReset(email, code, password) {
      await confirmResetPassword({
        username: email.trim(),
        confirmationCode: code.trim(),
        newPassword: password,
      })
    },
    signOut: () => signOut(),
    accessToken,
  }
}
