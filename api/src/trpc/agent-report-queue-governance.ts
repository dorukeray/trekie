import { db } from '../db/client.ts'
import { agentAuditEvents } from '../db/schema.ts'
import {
  WorkReportQueueError,
  workReportQueue,
  type QueuedWorkReportView,
} from '../mcp/queue.ts'

export class AgentQueueGovernanceError extends Error {
  readonly name = 'AgentQueueGovernanceError'

  constructor(
    readonly code: 'not_found' | 'conflict' | 'unavailable',
    message: string,
  ) {
    super(message)
  }
}

export async function cancelQueuedWorkReport(input: Readonly<{
  ownerId: string
  queueId: string
  expectedRevision: number
}>): Promise<QueuedWorkReportView> {
  let cancelled: QueuedWorkReportView
  try {
    cancelled = await workReportQueue.cancelForOwner(input)
  } catch (cause) {
    if (cause instanceof WorkReportQueueError) {
      throw new AgentQueueGovernanceError(
        cause.code === 'conflict' ? 'conflict' : cause.code === 'not_found' ? 'not_found' : 'unavailable',
        cause.message,
      )
    }
    throw cause
  }

  await db.insert(agentAuditEvents).values({
    ownerId: input.ownerId,
    connectionId: cancelled.connectionId,
    eventType: 'queue_cancelled',
    result: 'accepted',
    reason: 'owner_cancelled_before_delivery',
    metadata: {
      queueId: cancelled.id,
      idempotencyKey: cancelled.idempotencyKey,
      revision: cancelled.revision,
    },
  })
  return cancelled
}
