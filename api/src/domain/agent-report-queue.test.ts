import { describe, expect, it } from 'vitest'
import { transitionQueuedReport } from './agent-report-queue.ts'

describe('queued Work Report transitions', () => {
  it('cancels a pending item before delivery and advances its revision', () => {
    const result = transitionQueuedReport({ status: 'pending', revision: 1 }, 'cancel')

    expect(result).toEqual({ ok: true, status: 'cancelled', revision: 2 })
  })

  it('refuses cancellation once delivery has been claimed', () => {
    const result = transitionQueuedReport({ status: 'delivering', revision: 3 }, 'cancel')

    expect(result).toEqual({
      ok: false,
      reason: 'delivery_started',
      status: 'delivering',
      revision: 3,
    })
  })

  it('returns a retryable pending state when a delivery attempt fails', () => {
    const result = transitionQueuedReport({ status: 'delivering', revision: 2 }, 'retry')

    expect(result).toEqual({ ok: true, status: 'pending', revision: 3 })
  })
})
