import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

type ScryptParams = { N: number; r: number; p: number }

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptParams & { maxmem: number },
) => Promise<Buffer>

/**
 * scrypt from node:crypto rather than argon2/bcrypt: it is a sound password KDF
 * and adds no native dependency to the first vertical slice.
 *
 * The stored format is `scrypt$N$r$p$salt$key`. Verification uses the
 * parameters recorded in the hash rather than the current defaults, so the cost
 * below can be raised later without invalidating existing hashes.
 */
const DEFAULT_PARAMS: ScryptParams = { N: 16384, r: 8, p: 1 }
const KEY_LENGTH = 64
const SALT_LENGTH = 16
const HASH_PREFIX = 'scrypt'

/** node's default maxmem is too small once N rises; scale it with the cost. */
function maxmemFor({ N, r }: ScryptParams) {
  return Math.max(32 * 1024 * 1024, 256 * N * r * 2)
}

export const MIN_PASSWORD_LENGTH = 8

/** 30 days, matching an ordinary "stay signed in" expectation. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

export async function hashPassword(plain: string): Promise<string> {
  const { N, r, p } = DEFAULT_PARAMS
  const salt = randomBytes(SALT_LENGTH)
  const key = await scrypt(plain, salt, KEY_LENGTH, {
    N,
    r,
    p,
    maxmem: maxmemFor(DEFAULT_PARAMS),
  })

  return `${HASH_PREFIX}$${N}$${r}$${p}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(
  plain: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== HASH_PREFIX) return false

  const params: ScryptParams = {
    N: Number(parts[1]),
    r: Number(parts[2]),
    p: Number(parts[3]),
  }
  if (!Number.isInteger(params.N) || params.N < 2) return false
  if (!Number.isInteger(params.r) || params.r < 1) return false
  if (!Number.isInteger(params.p) || params.p < 1) return false

  const salt = Buffer.from(parts[4], 'hex')
  const expected = Buffer.from(parts[5], 'hex')
  if (salt.length === 0 || expected.length !== KEY_LENGTH) return false

  const actual = await scrypt(plain, salt, KEY_LENGTH, {
    ...params,
    maxmem: maxmemFor(params),
  })

  return timingSafeEqual(actual, expected)
}

/**
 * A hash of a random secret, used to spend the same work on a sign-in attempt
 * for an unknown address as for a known one. Without it, response time reveals
 * which email addresses have accounts.
 */
let decoyHash: Promise<string> | null = null

export function decoyPasswordHash(): Promise<string> {
  decoyHash ??= hashPassword(randomBytes(32).toString('hex'))

  return decoyHash
}

/** Raw token for the cookie; only its hash is ever persisted. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export type CredentialValidation =
  | { ok: true; email: string; password: string }
  | { ok: false; message: string }

export function validateCredentials(
  email: string,
  password: string,
): CredentialValidation {
  const normalized = normalizeEmail(email)

  // Deliberately permissive: the delivery attempt is the real check, so this
  // only catches obvious typos rather than rejecting valid exotic addresses.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { ok: false, message: 'Enter a valid email address.' }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      message: `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`,
    }
  }

  return { ok: true, email: normalized, password }
}
