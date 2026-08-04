import type { Session, User } from 'better-auth'
import { auth as betterAuth } from '../auth.ts'

/**
 * Per-request tRPC context.
 *
 * `resHeaders` is merged into the final HTTP response by tRPC's
 * `fetchRequestHandler`, which is how auth cookies set by Better Auth
 * (sign-up/sign-in/sign-out) reach the browser.
 */
export type TRPCContext = {
  req: Request
  resHeaders: Headers
  auth: { session: Session; user: User } | null
}

export async function createTRPCContext(opts: {
  req: Request
  resHeaders: Headers
}): Promise<TRPCContext> {
  const result = await betterAuth.api.getSession({ headers: opts.req.headers })

  return {
    req: opts.req,
    resHeaders: opts.resHeaders,
    auth:
      result?.session && result?.user
        ? { session: result.session, user: result.user }
        : null,
  }
}
