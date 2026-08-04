import { createAuthClient } from 'better-auth/react'

/**
 * Better Auth requires an absolute baseURL (a relative one throws), so it is
 * derived from the page origin: in dev the app serves on :3517 and the Vite
 * proxy forwards /api to the API on :3518, keeping every request same-origin.
 */
export const authClient = createAuthClient({
  baseURL: new URL('/api/auth', window.location.origin).toString(),
})

/**
 * Maps Better Auth error codes onto the same user-facing strings the API's
 * tRPC auth router returns, so the visible vocabulary does not change when
 * the client talks to Better Auth directly.
 */
export function authErrorMessage(error: {
  code?: string
  message?: string
}): string {
  switch (error.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'That email and password do not match an account.'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'An account with that email already exists. Sign in instead.'
    case 'PASSWORD_TOO_SHORT':
      return 'Use at least 8 characters for your password.'
    default:
      return error.message ?? 'Could not sign in. Try again.'
  }
}
