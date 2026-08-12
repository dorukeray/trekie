import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  transitionQueuedReport,
} from '../domain/agent-report-queue.ts'
import { decryptQueuePayload, encryptQueuePayload, queueFingerprint } from './queue-crypto.ts'
import {
  bodyFromStored,
  publicView,
  storedQueueItemSchema,
  WorkReportQueueError,
  type QueuedWorkReportRecord,
  type QueuedWorkReportView,
  type WorkReportQueueInput,
} from './queue-model.ts'

export {
  WorkReportQueueError,
  type QueuedWorkReportRecord,
  type QueuedWorkReportView,
  type WorkReportQueueInput,
} from './queue-model.ts'

const QUEUE_FILE_SUFFIX = '.json'
const DEFAULT_QUEUE_KEY = 'trekie-dev-secret-0123456789abcdef'
const QUEUE_ID_PATTERN = /^queued_[a-f0-9]{32}$/

function defaultDirectory(): string {
  return process.env.TREKIE_MCP_QUEUE_DIR ?? join(homedir(), '.trekie', 'mcp-queue')
}

function defaultKey(): string {
  return process.env.TREKIE_MCP_QUEUE_KEY ?? process.env.BETTER_AUTH_SECRET ?? DEFAULT_QUEUE_KEY
}

function isMissingFile(cause: unknown): boolean {
  return cause instanceof Error && 'code' in cause && cause.code === 'ENOENT'
}

function queueId(input: Pick<WorkReportQueueInput, 'credential' | 'connectionId' | 'idempotencyKey'>): string {
  return `queued_${queueFingerprint(`${queueFingerprint(input.credential)}:${input.idempotencyKey}`).slice(0, 32)}`
}

export type EncryptedWorkReportQueue = Readonly<{
  directory: string
  enqueue(input: WorkReportQueueInput): Promise<Readonly<{ item: QueuedWorkReportView; duplicate: boolean }>>
  listForOwner(ownerId: string): Promise<readonly QueuedWorkReportView[]>
  listForCredential(credential: string): Promise<readonly QueuedWorkReportRecord[]>
  cancelForOwner(input: Readonly<{ ownerId: string; queueId: string; expectedRevision: number }>): Promise<QueuedWorkReportView>
  claimForCredential(credential: string): Promise<readonly QueuedWorkReportRecord[]>
  retry(item: QueuedWorkReportRecord): Promise<void>
  complete(item: QueuedWorkReportRecord): Promise<void>
}>

export function createEncryptedWorkReportQueue(options?: Readonly<{ directory?: string; encryptionKey?: string }>): EncryptedWorkReportQueue {
  const directory = options?.directory ?? defaultDirectory()
  const encryptionKey = options?.encryptionKey ?? defaultKey()
  const pathFor = (id: string): string => {
    if (!QUEUE_ID_PATTERN.test(id)) throw new WorkReportQueueError('not_found', 'That queued Work Report is no longer available.')
    return join(directory, `${id}${QUEUE_FILE_SUFFIX}`)
  }

  async function persist(item: QueuedWorkReportRecord, flag?: 'wx'): Promise<void> {
    await mkdir(directory, { recursive: true, mode: 0o700 })
    const encrypted = encryptQueuePayload(JSON.stringify(item), encryptionKey)
    if (flag === 'wx') {
      await writeFile(pathFor(item.id), encrypted, { encoding: 'utf8', mode: 0o600, flag })
      return
    }
    const temporary = join(directory, `.${item.id}.${randomUUID()}.tmp`)
    try {
      await writeFile(temporary, encrypted, { encoding: 'utf8', mode: 0o600 })
      await rename(temporary, pathFor(item.id))
    } catch (cause) {
      await rm(temporary, { force: true })
      throw cause
    }
  }

  async function read(id: string): Promise<QueuedWorkReportRecord> {
    let raw: string
    try {
      raw = await readFile(pathFor(id), 'utf8')
    } catch (cause) {
      if (cause instanceof WorkReportQueueError) throw cause
      if (isMissingFile(cause)) throw new WorkReportQueueError('not_found', 'That queued Work Report is no longer available.', { cause })
      throw new WorkReportQueueError('unavailable', 'The local Work Report queue could not be read.', { cause })
    }
    try {
      const parsed: unknown = JSON.parse(decryptQueuePayload(raw, encryptionKey))
      return bodyFromStored(storedQueueItemSchema.parse(parsed))
    } catch (cause) {
      if (cause instanceof WorkReportQueueError) throw cause
      throw new WorkReportQueueError('corrupt', 'The local Work Report queue item could not be opened.', { cause })
    }
  }

  async function all(): Promise<readonly QueuedWorkReportRecord[]> {
    let names: string[]
    try {
      names = (await readdir(directory)).filter((name) => name.endsWith(QUEUE_FILE_SUFFIX))
    } catch (cause) {
      if (isMissingFile(cause)) return []
      throw new WorkReportQueueError('unavailable', 'The local Work Report queue could not be listed.', { cause })
    }
    return Promise.all(names.map((name) => read(name.slice(0, -QUEUE_FILE_SUFFIX.length))))
  }

  async function update(item: QueuedWorkReportRecord, action: 'cancel' | 'claim' | 'retry'): Promise<QueuedWorkReportRecord> {
    const transition = transitionQueuedReport(item, action)
    if (!transition.ok) throw new WorkReportQueueError('conflict', 'That queued Work Report is no longer pending.')
    const updated = { ...item, status: transition.status, revision: transition.revision }
    await persist(updated)
    return updated
  }

  return {
    directory,
    async enqueue(input) {
      const id = queueId(input)
      const item: QueuedWorkReportRecord = {
        id,
        status: 'pending',
        revision: 1,
        queuedAt: input.queuedAt.toISOString(),
        idempotencyKey: input.idempotencyKey,
        credential: input.credential,
        ownerId: input.ownerId,
        connectionId: input.connectionId,
        format: input.format,
        body: input.body,
        cwd: input.cwd,
        clientVersion: input.clientVersion,
        sourceMetadata: input.sourceMetadata,
      }
      try {
        await persist(item, 'wx')
        return { item: publicView(item), duplicate: false }
      } catch (cause) {
        if (!cause || typeof cause !== 'object' || !('code' in cause) || cause.code !== 'EEXIST') throw cause
        const existing = await read(id)
        return { item: publicView(existing), duplicate: true }
      }
    },
    async listForOwner(ownerId) {
      return (await all()).filter((item) => item.ownerId === ownerId).sort((left, right) => right.queuedAt.localeCompare(left.queuedAt)).map(publicView)
    },
    async listForCredential(credential) {
      const fingerprint = queueFingerprint(credential)
      return (await all()).filter((item) => queueFingerprint(item.credential) === fingerprint)
    },
    async cancelForOwner(input) {
      const item = await read(input.queueId)
      if (item.ownerId !== input.ownerId) throw new WorkReportQueueError('not_found', 'That queued Work Report is no longer available.')
      if (item.revision !== input.expectedRevision) throw new WorkReportQueueError('conflict', 'That queued Work Report changed. Reload before cancelling it.')
      return publicView(await update(item, 'cancel'))
    },
    async claimForCredential(credential) {
      const items = await this.listForCredential(credential)
      const claimed: QueuedWorkReportRecord[] = []
      for (const item of items) {
        if (item.status === 'pending') claimed.push(await update(item, 'claim'))
      }
      return claimed
    },
    async retry(item) {
      await update(item, 'retry')
    },
    async complete(item) {
      try {
        await rm(pathFor(item.id))
      } catch (cause) {
        if (!isMissingFile(cause)) throw new WorkReportQueueError('unavailable', 'The local Work Report queue could not be cleared.', { cause })
      }
    },
  }
}

export const workReportQueue = createEncryptedWorkReportQueue()
