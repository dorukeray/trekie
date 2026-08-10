import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { auth as betterAuth } from '../../auth.ts'
import { validateCredentials } from '../../domain/credentials.ts'
import type { TRPCContext } from '../context.ts'
import { publicProcedure, t } from '../procedures.ts'
import { ensureEntitlement } from './commercial.ts'
import { isAccountPermanentlyDeleted } from '../account-deletion-store.ts'

export type CurrentUser = { id: string; email: string }

/**
 * Deliberately vague: a more specific message would let an attacker probe
 * which addresses are registered (M09 §7.1).
 */
const SIGNIN_REJECTION = 'That email and password do not match an account.'
const DUPLICATE_ACCOUNT = 'An account with that email already exists. Sign in instead.'

/** Copies the cookies a Better Auth call set onto the tRPC response. */
function forwardCookies(ctx: TRPCContext, response: Response) {
  for (const cookie of response.headers.getSetCookie()) {
    ctx.resHeaders.append('set-cookie', cookie)
  }
}

async function readErrorBody(response: Response) {
  try {
    return (await response.json()) as {
      status?: string
      message?: string
      body?: { message?: string }
    }
  } catch {
    return null
  }
}

export const authRouter = t.router({
  /**
   * Resolves the signed-in user, or null. Every read of user content goes
   * through the protected procedure so ownership is never client-supplied.
   */
  getCurrentUser: publicProcedure.query(
    async ({ ctx }): Promise<CurrentUser | null> => {
      if (!ctx.auth) return null
      if (await isAccountPermanentlyDeleted(ctx.auth.user.id)) return null
      await ensureEntitlement(ctx.auth.user.id)
      return { id: ctx.auth.user.id, email: ctx.auth.user.email }
    },
  ),

  signUp: publicProcedure
    .input(z.object({ email: z.string(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const validation = validateCredentials(input.email, input.password)
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      const response = await betterAuth.api.signUpEmail({
        body: {
          // The current client contract is { email, password }; Better Auth
          // requires a name, so it is derived from the email local part.
          name: validation.email.split('@')[0] ?? validation.email,
          email: validation.email,
          password: validation.password,
        },
        headers: ctx.req.headers,
        asResponse: true,
      })

      if (!response.ok) {
        const body = await readErrorBody(response)
        const message =
          body?.status === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
            ? DUPLICATE_ACCOUNT
            : (body?.body?.message ?? body?.message ?? DUPLICATE_ACCOUNT)
        throw new TRPCError({
          code: body?.status === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
            ? 'CONFLICT'
            : 'BAD_REQUEST',
          message,
        })
      }

      forwardCookies(ctx, response)
      return { ok: true }
    }),

  signIn: publicProcedure
    .input(z.object({ email: z.string(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const validation = validateCredentials(input.email, input.password)
      // Same vague rejection for invalid input as for unknown credentials.
      if (!validation.ok) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: SIGNIN_REJECTION })
      }

      const response = await betterAuth.api.signInEmail({
        body: {
          email: validation.email,
          password: validation.password,
        },
        headers: ctx.req.headers,
        asResponse: true,
      })

      if (!response.ok) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: SIGNIN_REJECTION })
      }

      forwardCookies(ctx, response)
      return { ok: true }
    }),

  signOut: publicProcedure
    .mutation(async ({ ctx }) => {
      const response = await betterAuth.api.signOut({
        headers: ctx.req.headers,
        asResponse: true,
      })
      forwardCookies(ctx, response)
      return { ok: true }
    }),
})
