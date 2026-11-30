/** What the login screens need, so they can run without AWS during development. */
export interface Auth {
  isSignedIn(): Promise<boolean>
  signIn(email: string, password: string): Promise<'done' | 'new-password'>
  /** Finishes a first sign-in. */
  setFirstPassword(password: string): Promise<void>
  requestReset(email: string): Promise<void>
  finishReset(email: string, code: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** Null when the session has ended. */
  accessToken(): Promise<string | null>
}

export const PASSWORD_HINT =
  'At least 12 characters, with an uppercase letter, a lowercase letter, and a number.'

export function isStrongPassword(password: string): boolean {
  return (
    password.length >= 12 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password)
  )
}

const messages: Record<string, string> = {
  NotAuthorizedException: 'The email or password is incorrect.',
  UserNotFoundException: 'The email or password is incorrect.',
  EmptySignInPassword: 'Enter your password.',
  CodeMismatchException: 'That code is incorrect.',
  ExpiredCodeException: 'That code has expired. Request a new one.',
  InvalidPasswordException: PASSWORD_HINT,
  LimitExceededException: 'Too many attempts. Wait a while and try again.',
  TooManyRequestsException: 'Too many attempts. Wait a while and try again.',
  NetworkError: "Couldn't reach the server. Check your connection and try again.",
}

export function authMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : ''
  // Cognito reports expired temporary passwords and lockouts under this one name.
  if (error instanceof Error && name === 'NotAuthorizedException') {
    if (/temporary password has expired/i.test(error.message)) {
      return 'Your temporary password has expired. Ask an owner to resend your invitation.'
    }
    if (/attempts exceeded/i.test(error.message)) return messages.LimitExceededException
    if (/session/i.test(error.message)) return 'That took too long. Please sign in again.'
  }
  return messages[name] ?? 'Something went wrong. Please try again.'
}
