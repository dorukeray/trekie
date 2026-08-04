import { describe, expect, it } from 'vitest'
import {
  decoyPasswordHash,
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

  it('records its cost parameters in the stored hash', async () => {
    const hash = await hashPassword('correct horse battery staple')

    expect(hash).toMatch(/^scrypt\$\d+\$\d+\$\d+\$[0-9a-f]+\$[0-9a-f]+$/)
  })

  it('verifies against the parameters stored in the hash, not current defaults', async () => {
    // A hash written under a cheaper cost must keep verifying after the default
    // is raised, otherwise raising it would lock every existing user out.
    const cheap =
      'scrypt$1024$8$1$' +
      '00112233445566778899aabbccddeeff$' +
      (await legacyKey('a-good-password'))

    await expect(verifyPassword('a-good-password', cheap)).resolves.toBe(true)
    await expect(verifyPassword('wrong', cheap)).resolves.toBe(false)
  })

  it('rejects a hash with nonsensical cost parameters instead of throwing', async () => {
    await expect(
      verifyPassword('anything', 'scrypt$0$0$0$aabb$ccdd'),
    ).resolves.toBe(false)
  })

  it('produces a decoy hash that no real password matches', async () => {
    const decoy = await decoyPasswordHash()

    expect(decoy).toMatch(/^scrypt\$/)
    await expect(verifyPassword('a-good-password', decoy)).resolves.toBe(false)
  })

  it('reuses one decoy so unknown-account sign-ins do not re-derive it', async () => {
    await expect(decoyPasswordHash()).resolves.toBe(await decoyPasswordHash())
  })
})

/** Derives a key with the deliberately cheap parameters used in the test above. */
async function legacyKey(password: string): Promise<string> {
  const { scrypt } = await import('node:crypto')
  const { promisify } = await import('node:util')
  const derive = promisify(scrypt) as (
    p: string,
    s: Buffer,
    l: number,
    o: object,
  ) => Promise<Buffer>

  const key = await derive(
    password,
    Buffer.from('00112233445566778899aabbccddeeff', 'hex'),
    64,
    { N: 1024, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
  )

  return key.toString('hex')
}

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
