import { describe, expect, it } from 'vitest'
import {
  hashPassword,
  hashSessionToken,
  generateSessionToken,
  normalizeEmail,
  validateCredentials,
  verifyPassword,
} from './credentials.ts'

describe('password hashing', () => {
  it('verifies a correct password', async () => {
    const hash = await hashPassword('correct horse battery staple')

    await expect(
      verifyPassword('correct horse battery staple', hash),
    ).resolves.toBe(true)
  })

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('correct horse battery staple')

    await expect(verifyPassword('wrong password', hash)).resolves.toBe(false)
  })

  it('never stores the plaintext password', async () => {
    const hash = await hashPassword('correct horse battery staple')

    expect(hash).not.toContain('correct horse battery staple')
  })

  it('salts, so identical passwords produce different hashes', async () => {
    const a = await hashPassword('same password')
    const b = await hashPassword('same password')

    expect(a).not.toBe(b)
    await expect(verifyPassword('same password', a)).resolves.toBe(true)
    await expect(verifyPassword('same password', b)).resolves.toBe(true)
  })

  it('returns false rather than throwing on a malformed stored hash', async () => {
    await expect(verifyPassword('anything', 'not-a-real-hash')).resolves.toBe(
      false,
    )
  })
})

describe('session tokens', () => {
  it('generates a distinct token each time', () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken())
  })

  it('hashes the token so the raw cookie value is never the stored id', () => {
    const token = generateSessionToken()

    expect(hashSessionToken(token)).not.toBe(token)
    expect(hashSessionToken(token)).toBe(hashSessionToken(token))
  })
})

describe('normalizeEmail', () => {
  it('lower-cases and trims so uniqueness is case-insensitive', () => {
    expect(normalizeEmail('  Doruk@Example.COM ')).toBe('doruk@example.com')
  })
})

describe('validateCredentials', () => {
  it('accepts a well-formed email and password', () => {
    expect(validateCredentials('doruk@example.com', 'a-good-password').ok).toBe(
      true,
    )
  })

  it('rejects a malformed email', () => {
    const result = validateCredentials('not-an-email', 'a-good-password')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/email/i)
  })

  it('rejects a password below the minimum length', () => {
    const result = validateCredentials('doruk@example.com', 'short')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/8 characters/i)
  })
})
