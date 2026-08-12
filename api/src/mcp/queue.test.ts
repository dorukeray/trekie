import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createEncryptedWorkReportQueue } from './queue.ts'
import type { WorkReportBody } from '../domain/agent-work-report.ts'

const queuedBody: WorkReportBody = {
  summary: 'Preserve the queued report across a temporary outage.',
  work_kinds: ['implementation'],
  completion: 'meaningful_progress',
  changes: [{
    summary: 'Added a durable local retry path.',
    kind: 'behavior',
    affected_refs: ['api/src/mcp/queue.ts'],
  }],
}

const tempDirectories: string[] = []

afterEach(async () => {
  await Promise.all(tempDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

async function newQueue() {
  const directory = await mkdtemp(join(tmpdir(), 'trekie-work-report-queue-'))
  tempDirectories.push(directory)
  return createEncryptedWorkReportQueue({ directory, encryptionKey: 'queue-test-key' })
}

describe('encrypted local Work Report queue', () => {
  it('deduplicates by connection and idempotency key and survives a process restart', async () => {
    const queue = await newQueue()
    const input = {
      credential: 'trekie_secret_value',
      body: queuedBody,
      format: 'trekie.work-report/1' as const,
      cwd: '/repo/trekie',
      clientVersion: 'test-client/1',
      idempotencyKey: 'retry-key-1',
      queuedAt: new Date('2026-08-12T10:00:00.000Z'),
      ownerId: 'owner-1',
      connectionId: 'connection-1',
      sourceMetadata: null,
    }

    const first = await queue.enqueue(input)
    const duplicate = await queue.enqueue(input)
    const restarted = createEncryptedWorkReportQueue({ directory: queue.directory, encryptionKey: 'queue-test-key' })
    const pending = await restarted.listForOwner('owner-1')

    expect(first.duplicate).toBe(false)
    expect(duplicate).toMatchObject({ duplicate: true, item: { id: first.item.id } })
    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({
      id: first.item.id,
      status: 'pending',
      idempotencyKey: 'retry-key-1',
      summary: queuedBody.summary,
      workKinds: queuedBody.work_kinds,
      completion: queuedBody.completion,
    })

    const files = await readdir(queue.directory)
    expect(files).toHaveLength(1)
    const encrypted = await readFile(join(queue.directory, files[0] ?? ''), 'utf8')
    expect(encrypted).not.toContain(queuedBody.summary)
    expect(encrypted).not.toContain(input.credential)
    expect((await stat(queue.directory)).mode & 0o777).toBe(0o700)
    const queueFile = await stat(join(queue.directory, files[0] ?? ''))
    expect(queueFile.mode & 0o777).toBe(0o600)
  })

  it('keeps a cancelled item durable and prevents delivery after cancellation', async () => {
    const queue = await newQueue()
    const created = await queue.enqueue({
      credential: 'trekie_cancelled_secret',
      body: queuedBody,
      format: 'trekie.work-report/1',
      cwd: '/repo/trekie',
      clientVersion: null,
      idempotencyKey: 'cancel-key-1',
      queuedAt: new Date('2026-08-12T10:00:00.000Z'),
      ownerId: 'owner-2',
      connectionId: 'connection-2',
      sourceMetadata: null,
    })

    const cancelled = await queue.cancelForOwner({
      ownerId: 'owner-2',
      queueId: created.item.id,
      expectedRevision: created.item.revision,
    })
    const afterRestart = createEncryptedWorkReportQueue({ directory: queue.directory, encryptionKey: 'queue-test-key' })
    const stored = await afterRestart.listForOwner('owner-2')

    expect(cancelled).toMatchObject({ id: created.item.id, status: 'cancelled', revision: 2 })
    expect(stored).toMatchObject([{ id: created.item.id, status: 'cancelled' }])
    await expect(afterRestart.claimForCredential('trekie_cancelled_secret')).resolves.toEqual([])
  })

  it('rejects path-like queue identifiers before touching the filesystem', async () => {
    const queue = await newQueue()

    await expect(queue.cancelForOwner({
      ownerId: 'owner-2',
      queueId: '../outside-queue',
      expectedRevision: 1,
    })).rejects.toMatchObject({ code: 'not_found' })
  })
})
