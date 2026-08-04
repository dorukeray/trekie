import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db } from './db/client.ts'
import { MIN_PASSWORD_LENGTH } from './domain/credentials.ts'

/**
 * True separate origins: api.trekie.com serves this API, app.trekie.com is the
 * web client. In development the API runs on :3518 and the web app on :3517.
 *
 * The cookie domain is only applied in production-style setups (COOKIE_DOMAIN
 * set, e.g. ".trekie.com"): a domain attribute that does not domain-match the
 * request host is rejected by browsers, so on localhost the session cookie
 * must stay host-only (cookies are shared across ports of localhost).
 */
const cookieDomain = process.env.COOKIE_DOMAIN

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3518',
  secret: process.env.BETTER_AUTH_SECRET ?? 'trekie-dev-secret-0123456789abcdef',
  database: drizzleAdapter(db, { provider: 'pg' }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: 128,
  },
  session: {
    // 30 days, matching SESSION_TTL_MS in src/domain/credentials.ts
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  trustedOrigins:
    process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(',') ?? ['http://localhost:3517'],
  advanced: {
    ...(cookieDomain
      ? { crossSubDomainCookies: { enabled: true, domain: cookieDomain } }
      : {}),
    disableCSRFCheck: false,
    useSecureCookies: true,
  },
})

export type Auth = typeof auth
