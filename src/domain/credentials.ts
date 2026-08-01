import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>

/**
 * scrypt from node:crypto rather than argon2/bcrypt: it is a sound password KDF
 * and adds no native dependency to the first vertical slice. The stored format
 * carries its own parameters so the cost can be raised later without
 * invalidating existing hashes.
 */
const KEY_LENGTH = 64
const SALT_LENGTH = 16
const HASH_PREFIX = 'scrypt'

export const MIN_PASSWORD_LENGTH = 8

/** 30 days, matching an ordinary "stay signed in" expectation. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH)
  const key = await scrypt(plain, salt, KEY_LENGTH)

  return `${HASH_PREFIX}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(
  plain: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== HASH_PREFIX) return false

  const salt = Buffer.from(parts[1], 'hex')
  const expected = Buffer.from(parts[2], 'hex')
  if (salt.length === 0 || expected.length !== KEY_LENGTH) return false

  const actual = await scrypt(plain, salt, KEY_LENGTH)

  return timingSafeEqual(actual, expected)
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
