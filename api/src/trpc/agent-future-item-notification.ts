import { db } from '../db/client.ts'
import { notificationEvents, notifications, type AgentFutureItem, type Notification } from '../db/schema.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function createFutureItemNotification(input: Readonly<{
  tx: Transaction
  ownerId: string
  reportId: string
  item: AgentFutureItem
  now: Date
}>): Promise<Notification> {
  const dedupeKey = `agent-future-item:${input.item.id}`
  const existing = await input.tx.query.notifications.findFirst({
    where: (row, { and, eq, isNull }) => and(
      eq(row.ownerId, input.ownerId),
      eq(row.dedupeKey, dedupeKey),
      isNull(row.deletedAt),
    ),
  })
  if (existing) return existing

  const expiresAt = new Date(input.now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const date = input.now.toLocaleDateString('en-CA')
  const [created] = await input.tx
    .insert(notifications)
    .values({
      ownerId: input.ownerId,
      visibility: 'private',
      origin: 'integration',
      type: 'agent_future_item',
      priority: 'consequential',
      status: 'delivered',
      title: `Review agent future item: ${input.item.title}`,
      reason: 'A coding agent reported a future item that Trekie kept separate from Project state until you decide what to do.',
      sourceType: 'agent_future_item',
      sourceId: input.item.id,
      sourceLabel: input.item.title,
      targetType: 'agent_inbox',
      targetId: input.reportId,
      targetLabel: 'Agent Inbox',
      actionType: 'open_agent_inbox',
      actionLabel: 'Review Agent Inbox',
      actionHref: '/settings#agent-inbox',
      deliveryMode: 'contextual',
      deliveryNote: 'Delivered as soon as the owner requested a notification.',
      scheduledFor: input.now,
      deliveredAt: input.now,
      dismissalCount: 0,
      equivalentGroupKey: `${date}:agent_future_item:${input.item.id}`,
      dedupeKey,
      batchKey: null,
      planId: null,
      planRevision: 0,
      expiresAt,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .onConflictDoNothing({ target: [notifications.ownerId, notifications.dedupeKey] })
    .returning()
  if (!created) {
    const concurrent = await input.tx.query.notifications.findFirst({
      where: (row, { and, eq, isNull }) => and(
        eq(row.ownerId, input.ownerId),
        eq(row.dedupeKey, dedupeKey),
        isNull(row.deletedAt),
      ),
    })
    if (!concurrent) throw new Error('The future item notification could not be persisted.')
    return concurrent
  }

  await input.tx.insert(notificationEvents).values([
    {
      ownerId: input.ownerId,
      notificationId: created.id,
      eventType: 'scheduled',
      detail: 'The owner chose to notify themselves about this Work Report future item.',
      createdAt: input.now,
    },
    {
      ownerId: input.ownerId,
      notificationId: created.id,
      eventType: 'delivered',
      detail: 'The notification is available in the owner notification surface and links back to Agent Inbox.',
      createdAt: input.now,
    },
  ])
  return created
}
