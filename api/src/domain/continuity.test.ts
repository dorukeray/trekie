import { describe, expect, it } from 'vitest'
import {
  classifyRevisionMismatch,
  duplicateOutcome,
  recoveryNotice,
} from './continuity.ts'

describe('continuity synchronization rules', () => {
  it('treats a repeated idempotency key as the original durable result', () => {
    expect(
      duplicateOutcome({
        idempotencyKey: 'capture-1',
        entityId: 'capture-1',
        serverRevision: 1,
      }),
    ).toEqual({
      status: 'duplicate',
      idempotencyKey: 'capture-1',
      entityId: 'capture-1',
      serverRevision: 1,
    })
  })

  it('rejects a stale consequential action without losing the last-updated scope', () => {
    expect(
      classifyRevisionMismatch({
        kind: 'stale',
        idempotencyKey: 'close-1',
        entityId: 'focus-1',
        scope: 'Focus session and its Project next action',
        baseRevision: 4,
        serverRevision: 5,
        serverUpdatedAt: '2026-08-12T09:00:00.000Z',
        localVersion: { nextAction: 'Write the close summary' },
        serverVersion: { nextAction: 'Review the new blocker' },
      }),
    ).toEqual({
      status: 'stale',
      idempotencyKey: 'close-1',
      entityId: 'focus-1',
      scope: 'Focus session and its Project next action',
      baseRevision: 4,
      serverRevision: 5,
      serverUpdatedAt: '2026-08-12T09:00:00.000Z',
      localVersion: { nextAction: 'Write the close summary' },
      serverVersion: { nextAction: 'Review the new blocker' },
    })
  })

  it('retains both versions for a conflict until the user resolves it', () => {
    const outcome = classifyRevisionMismatch({
      kind: 'conflict',
      idempotencyKey: 'note-1',
      entityId: 'note-1',
      scope: 'Note content',
      baseRevision: 2,
      serverRevision: 3,
      serverUpdatedAt: '2026-08-12T09:05:00.000Z',
      localVersion: { content: 'Local paragraph' },
      serverVersion: { content: 'Server paragraph' },
    })

    expect(outcome.status).toBe('conflict')
    if (outcome.status !== 'conflict') return
    expect(outcome.localVersion).toEqual({ content: 'Local paragraph' })
    expect(outcome.serverVersion).toEqual({ content: 'Server paragraph' })
  })

  it('uses honest recovery language for unsynchronized local work', () => {
    expect(recoveryNotice('pending')).toBe(
      'Saved on this device. Not synchronized yet.',
    )
    expect(recoveryNotice('failed')).toBe(
      'Saved on this device, but synchronization failed. Retry when ready.',
    )
    expect(recoveryNotice('conflict')).toBe(
      'Saved on this device. Both versions need your decision.',
    )
  })
})
