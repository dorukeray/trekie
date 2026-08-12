import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'

const QUEUE_ALGORITHM = 'aes-256-gcm'
const QUEUE_VERSION = 1 as const

const envelopeSchema = z.object({
  version: z.literal(QUEUE_VERSION),
  nonce: z.string().regex(/^[A-Za-z0-9_-]+$/),
  ciphertext: z.string().regex(/^[A-Za-z0-9_-]+$/),
  authTag: z.string().regex(/^[A-Za-z0-9_-]+$/),
}).strict()

export type EncryptedQueueEnvelope = z.infer<typeof envelopeSchema>

function encryptionKey(secret: string): Buffer {
  return createHash('sha256').update(`trekie-mcp-queue-v1:${secret}`).digest()
}

export function encryptQueuePayload(payload: string, secret: string): string {
  const nonce = randomBytes(12)
  const cipher = createCipheriv(QUEUE_ALGORITHM, encryptionKey(secret), nonce)
  const ciphertext = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()])
  return JSON.stringify({
    version: QUEUE_VERSION,
    nonce: nonce.toString('base64url'),
    ciphertext: ciphertext.toString('base64url'),
    authTag: cipher.getAuthTag().toString('base64url'),
  } satisfies EncryptedQueueEnvelope)
}

export function decryptQueuePayload(raw: string, secret: string): string {
  let candidate: unknown
  try {
    candidate = JSON.parse(raw)
  } catch (cause) {
    if (cause instanceof SyntaxError) throw new Error('The local Work Report queue item is malformed.', { cause })
    throw cause
  }
  const envelope = envelopeSchema.parse(candidate)
  const decipher = createDecipheriv(
    QUEUE_ALGORITHM,
    encryptionKey(secret),
    Buffer.from(envelope.nonce, 'base64url'),
  )
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64url'))
  return Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
}

export function queueFingerprint(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
