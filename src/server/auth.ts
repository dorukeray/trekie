import { createServerFn } from '@tanstack/react-start'
import {
  deleteCookie,
  getCookie,
  setCookie,
} from '@tanstack/react-start/server'
import { redirect } from '@tanstack/react-router'
import { and, eq, gt } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { sessions, users } from '../db/schema.ts'
import {
  SESSION_TTL_MS,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  validateCredentials,
  verifyPassword,
} from '../domain/credentials.ts'

const SESSION_COOKIE = 'trekie_session'

export type AuthFailure = { ok: false; message: string }

export type CurrentUser = { id: string; email: string }

async function startSession(userId: string) {
  const token = generateSessionToken()
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)

  await db.insert(sessions).values({
    id: hashSessionToken(token),
    userId,
    expiresAt,
  })

  setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  })
}

/**
 * Resolves the signed-in user, or null. Every read of user content goes through
 * this so that ownership is never inferred from client-supplied data.
 */
export const getCurrentUser = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CurrentUser | null> => {
    const token = getCookie(SESSION_COOKIE)
    if (!token) return null

    const rows = await db
      .select({ id: users.id, email: users.email })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.id, hashSessionToken(token)),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .limit(1)

    return rows[0] ?? null
  },
)

export const signUp = createServerFn({ method: 'POST' })
  .validator((data: { email: string; password: string }) => data)
  .handler(async ({ data }): Promise<AuthFailure> => {
    const validation = validateCredentials(data.email, data.password)
    if (!validation.ok) return { ok: false, message: validation.message }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, validation.email))
      .limit(1)

    if (existing.length > 0) {
      return {
        ok: false,
        message: 'An account with that email already exists. Sign in instead.',
      }
    }

    const [created] = await db
      .insert(users)
      .values({
        email: validation.email,
        passwordHash: await hashPassword(validation.password),
      })
      .returning({ id: users.id })

    await startSession(created.id)

    throw redirect({ to: '/today' })
  })

export const signIn = createServerFn({ method: 'POST' })
  .validator((data: { email: string; password: string }) => data)
  .handler(async ({ data }): Promise<AuthFailure> => {
    const validation = validateCredentials(data.email, data.password)
    // Deliberately vague: a validation message here would let an attacker probe
    // which addresses are registered.
    const rejection: AuthFailure = {
      ok: false,
      message: 'That email and password do not match an account.',
    }
    if (!validation.ok) return rejection

    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, validation.email))
      .limit(1)

    if (!user) return rejection
    if (!(await verifyPassword(validation.password, user.passwordHash))) {
      return rejection
    }

    await startSession(user.id)

    throw redirect({ to: '/today' })
  })

export const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  const token = getCookie(SESSION_COOKIE)
  if (token) {
    await db.delete(sessions).where(eq(sessions.id, hashSessionToken(token)))
  }
  deleteCookie(SESSION_COOKIE, { path: '/' })

  throw redirect({ to: '/signin' })
})

/** Guard for protected routes. Throws a redirect when no session is present. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) throw redirect({ to: '/signin' })

  return user
}
