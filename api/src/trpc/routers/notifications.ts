import { TRPCError } from '@trpc/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { notificationEvents, notifications } from '../../db/schema.ts'
import type { Notification } from '../../db/schema.ts'
import {
  NOTIFICATION_TYPES,
  buildNotificationCandidates,
  notificationTiming,
  shouldSuppressEquivalentReminder,
} from '../../domain/notifications.ts'
import type {
  NotificationActionType,
  NotificationCandidate,
  NotificationPriority,
  NotificationType,
} from '../../domain/notifications.ts'
import { protectedProcedure, t } from '../procedures.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

const LOCAL_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a local date in YYYY-MM-DD format.')

const contextInput = z.object({
  date: LOCAL_DATE.optional(),
  now: z.string().optional(),
})

const notificationId = z.string().uuid()

export type NotificationView = {
  readonly id: string
  readonly type: NotificationType
  readonly priority: NotificationPriority
  readonly status: string
  readonly title: string
  readonly reason: string
  readonly source: { readonly type: string; readonly id: string; readonly label: string }
  readonly target: { readonly type: string; readonly id: string; readonly label: string }
  readonly delivery: {
    readonly mode: string
    readonly note: string
    readonly scheduledFor: string
    readonly deliveredAt: string | null
  }
  readonly action: {
    readonly type: NotificationActionType
    readonly label: string
    readonly href: string
  }
  readonly dismissal: {
    readonly count: number
    readonly dismissedAt: string | null
    readonly reason: string | null
  }
  readonly expiry: { readonly expiresAt: string; readonly expiredAt: string | null }
  readonly plan: { readonly id: string | null; readonly revision: number }
  readonly revision: number
  readonly createdAt: string
  readonly updatedAt: string
  readonly events: readonly {
    readonly type: string
    readonly detail: string
    readonly createdAt: string
  }[]
}

export type NotificationContext = {
  readonly date: string
  readonly focusActive: boolean
  readonly unreadCount: number
  readonly notifications: readonly NotificationView[]
  readonly lowPriorityBatch: {
    readonly batchKey: string
    readonly count: number
    readonly notificationIds: readonly string[]
    readonly title: string
    readonly reason: string
    readonly delivery: NotificationView['delivery']
    readonly action: NotificationView['action']
  } | null
  readonly history: readonly NotificationView[]
}

function parseNow(raw: string | undefined): Date {
  const now = raw ? new Date(raw) : new Date()
  if (Number.isNaN(now.getTime())) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Notification timing could not be read. Reload and try again.',
    })
  }
  return now
}

function localDateKey(now: Date): string {
  return now.toLocaleDateString('en-CA')
}

function eventDetail(input: {
  readonly reason: string
  readonly planId: string | null
  readonly planRevision: number
  readonly deliveryMode?: string
}): string {
  return JSON.stringify(input)
}

async function insertEvent(
  tx: Transaction,
  input: {
    readonly ownerId: string
    readonly notificationId: string
    readonly eventType: 'scheduled' | 'delivered' | 'suppressed' | 'acted' | 'dismissed' | 'expired'
    readonly detail: string
    readonly createdAt: Date
  },
) {
  await tx.insert(notificationEvents).values(input)
}

function candidateInsertValues(input: {
  readonly ownerId: string
  readonly planId: string
  readonly planRevision: number
  readonly candidate: NotificationCandidate
  readonly now: Date
  readonly status: 'scheduled' | 'delivered' | 'expired'
  readonly deliveryMode: 'contextual' | 'batched'
  readonly deliveryNote: string
}) {
  return {
    ownerId: input.ownerId,
    visibility: 'private' as const,
    origin: 'user' as const,
    type: input.candidate.type,
    priority: input.candidate.priority,
    status: input.status,
    title: input.candidate.title,
    reason: input.candidate.reason,
    sourceType: input.candidate.source.type,
    sourceId: input.candidate.source.id,
    sourceLabel: input.candidate.source.label,
    targetType: input.candidate.target.type,
    targetId: input.candidate.target.id,
    targetLabel: input.candidate.target.label,
    actionType: input.candidate.action.type,
    actionLabel: input.candidate.action.label,
    actionHref: input.candidate.action.href,
    deliveryMode: input.deliveryMode,
    deliveryNote: input.deliveryNote,
    scheduledFor: input.candidate.scheduledFor,
    deliveredAt: input.status === 'delivered' ? input.now : null,
    dismissalCount: 0,
    equivalentGroupKey: input.candidate.equivalentGroupKey,
    dedupeKey: input.candidate.dedupeKey,
    batchKey: input.candidate.batchKey,
    planId: input.planId,
    planRevision: input.planRevision,
    expiresAt: input.candidate.expiresAt,
    expiredAt: input.status === 'expired' ? input.now : null,
    createdAt: input.now,
    updatedAt: input.now,
  }
}

async function refreshNotifications(input: {
  readonly ownerId: string
  readonly date: string
  readonly now: Date
}): Promise<void> {
  const [acceptedPlan, activeFocus, existingRowsRaw] = await Promise.all([
    db.query.plans.findFirst({
      where: (plan, { and, eq, isNull }) =>
        and(
          eq(plan.ownerId, input.ownerId),
          eq(plan.date, input.date),
          eq(plan.status, 'accepted'),
          isNull(plan.deletedAt),
        ),
    }),
    db.query.focusSessions.findFirst({
      where: (session, { and, eq, isNull }) =>
        and(
          eq(session.ownerId, input.ownerId),
          eq(session.state, 'active'),
          isNull(session.deletedAt),
        ),
      columns: { id: true },
    }),
    db.query.notifications.findMany({
      where: (notification, { and, eq, like, isNull }) =>
        and(
          eq(notification.ownerId, input.ownerId),
          like(notification.equivalentGroupKey, `${input.date}:%`),
          isNull(notification.deletedAt),
        ),
    }),
  ])
  const existingRows = existingRowsRaw.filter((row) => row.type !== 'agent_future_item')

  const candidates = acceptedPlan?.schedule
    ? buildNotificationCandidates({
        date: input.date,
        planId: acceptedPlan.id,
        planRevision: acceptedPlan.revision,
        schedule: acceptedPlan.schedule,
      })
    : []
  const focusActive = activeFocus !== undefined

  await db.transaction(async (tx) => {
    const currentByDedupe = new Map(
      existingRows.map((row) => [row.dedupeKey, row]),
    )

    if (acceptedPlan?.schedule) {
      for (const candidate of candidates) {
        const timing = notificationTiming({
          candidate,
          now: input.now,
          focusActive,
        })
        const existing = currentByDedupe.get(candidate.dedupeKey)

        if (!existing) {
          const priorDismissalCount = existingRows
            .filter(
              (row) => row.equivalentGroupKey === candidate.equivalentGroupKey,
            )
            .reduce((count, row) => count + row.dismissalCount, 0)
          if (
            shouldSuppressEquivalentReminder({
              priority: candidate.priority,
              dismissalCount: priorDismissalCount,
            })
          ) {
            continue
          }

          const [created] = await tx
            .insert(notifications)
            .values(
              candidateInsertValues({
                ownerId: input.ownerId,
                planId: acceptedPlan.id,
                planRevision: acceptedPlan.revision,
                candidate,
                now: input.now,
                status: timing.status,
                deliveryMode: timing.deliveryMode,
                deliveryNote: timing.deliveryNote,
              }),
            )
            .onConflictDoNothing({
              target: [notifications.ownerId, notifications.dedupeKey],
            })
            .returning()
          if (!created) continue

          await insertEvent(tx, {
            ownerId: input.ownerId,
            notificationId: created.id,
            eventType: 'scheduled',
            detail: eventDetail({
              reason: 'Candidate created from the accepted plan snapshot.',
              planId: acceptedPlan.id,
              planRevision: acceptedPlan.revision,
              deliveryMode: timing.deliveryMode,
            }),
            createdAt: input.now,
          })
          if (timing.status === 'delivered') {
            await insertEvent(tx, {
              ownerId: input.ownerId,
              notificationId: created.id,
              eventType: 'delivered',
              detail: eventDetail({
                reason: timing.deliveryNote,
                planId: acceptedPlan.id,
                planRevision: acceptedPlan.revision,
                deliveryMode: timing.deliveryMode,
              }),
              createdAt: input.now,
            })
          }
          if (timing.status === 'expired') {
            await insertEvent(tx, {
              ownerId: input.ownerId,
              notificationId: created.id,
              eventType: 'expired',
              detail: eventDetail({
                reason: timing.deliveryNote,
                planId: acceptedPlan.id,
                planRevision: acceptedPlan.revision,
                deliveryMode: timing.deliveryMode,
              }),
              createdAt: input.now,
            })
          }
          if (timing.status === 'scheduled' && timing.deliveryMode === 'batched') {
            await insertEvent(tx, {
              ownerId: input.ownerId,
              notificationId: created.id,
              eventType: 'suppressed',
              detail: eventDetail({
                reason: timing.deliveryNote,
                planId: acceptedPlan.id,
                planRevision: acceptedPlan.revision,
                deliveryMode: timing.deliveryMode,
              }),
              createdAt: input.now,
            })
          }
          continue
        }

        const planChanged = existing.planRevision !== acceptedPlan.revision
        const terminal = existing.status === 'acted' || existing.status === 'dismissed'
        const reopenTerminal =
          planChanged &&
          terminal &&
          !shouldSuppressEquivalentReminder({
            priority: candidate.priority,
            dismissalCount: existing.dismissalCount,
          })
        const nextStatus = reopenTerminal
          ? timing.status
          : existing.status === 'acted' || existing.status === 'dismissed'
            ? existing.status
            : timing.status
        const statusChanged = nextStatus !== existing.status
        const deliveryChanged =
          existing.deliveryMode !== timing.deliveryMode ||
          existing.deliveryNote !== timing.deliveryNote
        const changed = planChanged || statusChanged || deliveryChanged
        if (!changed) continue

        const [updated] = await tx
          .update(notifications)
          .set({
            status: nextStatus,
            title: candidate.title,
            reason: candidate.reason,
            sourceType: candidate.source.type,
            sourceId: candidate.source.id,
            sourceLabel: candidate.source.label,
            targetType: candidate.target.type,
            targetId: candidate.target.id,
            targetLabel: candidate.target.label,
            actionType: candidate.action.type,
            actionLabel: candidate.action.label,
            actionHref: candidate.action.href,
            deliveryMode: timing.deliveryMode,
            deliveryNote: timing.deliveryNote,
            scheduledFor: candidate.scheduledFor,
            deliveredAt:
              nextStatus === 'delivered'
                ? existing.deliveredAt ?? input.now
                : reopenTerminal
                  ? null
                  : existing.deliveredAt,
            actedAt: reopenTerminal ? null : existing.actedAt,
            dismissedAt: reopenTerminal ? null : existing.dismissedAt,
            dismissalReason: reopenTerminal ? null : existing.dismissalReason,
            planId: acceptedPlan.id,
            planRevision: acceptedPlan.revision,
            expiresAt: candidate.expiresAt,
            expiredAt: nextStatus === 'expired' ? input.now : null,
            revision: existing.revision + 1,
            updatedAt: input.now,
          })
          .where(
            and(
              eq(notifications.id, existing.id),
              eq(notifications.ownerId, input.ownerId),
              eq(notifications.revision, existing.revision),
            ),
          )
          .returning()
        if (!updated) continue

        if (statusChanged) {
          const eventType =
            nextStatus === 'delivered'
              ? 'delivered'
              : nextStatus === 'expired'
                ? 'expired'
                : 'scheduled'
          await insertEvent(tx, {
            ownerId: input.ownerId,
            notificationId: existing.id,
            eventType,
            detail: eventDetail({
              reason: reopenTerminal
                ? 'A new accepted plan revision made this consequential reminder relevant again.'
                : timing.deliveryNote,
              planId: acceptedPlan.id,
              planRevision: acceptedPlan.revision,
              deliveryMode: timing.deliveryMode,
            }),
            createdAt: input.now,
          })
        } else if (timing.deliveryMode === 'batched' && existing.deliveryMode !== 'batched') {
          await insertEvent(tx, {
            ownerId: input.ownerId,
            notificationId: existing.id,
            eventType: 'suppressed',
            detail: eventDetail({
              reason: timing.deliveryNote,
              planId: acceptedPlan.id,
              planRevision: acceptedPlan.revision,
              deliveryMode: timing.deliveryMode,
            }),
            createdAt: input.now,
          })
        }
      }
    }

    const candidateKeys = new Set(candidates.map((candidate) => candidate.dedupeKey))
    const obsoleteRows = existingRows.filter(
      (row) =>
        (row.status === 'scheduled' || row.status === 'delivered') &&
        (!acceptedPlan ||
          row.planId !== acceptedPlan.id ||
          !candidateKeys.has(row.dedupeKey)),
    )
    for (const row of obsoleteRows) {
      const [expired] = await tx
        .update(notifications)
        .set({
          status: 'expired',
          expiredAt: input.now,
          revision: row.revision + 1,
          updatedAt: input.now,
        })
        .where(
          and(
            eq(notifications.id, row.id),
            eq(notifications.ownerId, input.ownerId),
            eq(notifications.revision, row.revision),
          ),
        )
        .returning()
      if (!expired) continue
      await insertEvent(tx, {
        ownerId: input.ownerId,
        notificationId: row.id,
        eventType: 'expired',
        detail: eventDetail({
          reason: 'The accepted plan revision no longer contains this notification condition.',
          planId: row.planId,
          planRevision: row.planRevision,
        }),
        createdAt: input.now,
      })
    }

    const expirableRows = existingRows.filter(
      (row) =>
        (row.status === 'scheduled' || row.status === 'delivered') &&
        row.expiresAt <= input.now,
    )
    for (const row of expirableRows) {
      const [expired] = await tx
        .update(notifications)
        .set({
          status: 'expired',
          expiredAt: input.now,
          revision: row.revision + 1,
          updatedAt: input.now,
        })
        .where(
          and(
            eq(notifications.id, row.id),
            eq(notifications.ownerId, input.ownerId),
            eq(notifications.revision, row.revision),
          ),
        )
        .returning()
      if (!expired) continue
      await insertEvent(tx, {
        ownerId: input.ownerId,
        notificationId: row.id,
        eventType: 'expired',
        detail: eventDetail({
          reason: 'The relevant calendar or planning window ended.',
          planId: row.planId,
          planRevision: row.planRevision,
        }),
        createdAt: input.now,
      })
    }
  })
}

async function loadNotificationView(
  row: Notification,
): Promise<NotificationView> {
  const events = await db.query.notificationEvents.findMany({
    where: (event, { and, eq }) =>
      and(eq(event.notificationId, row.id), eq(event.ownerId, row.ownerId)),
    orderBy: (event, { asc }) => [asc(event.createdAt), asc(event.id)],
  })
  return {
    id: row.id,
    type: row.type,
    priority: row.priority,
    status: row.status,
    title: row.title,
    reason: row.reason,
    source: { type: row.sourceType, id: row.sourceId, label: row.sourceLabel },
    target: { type: row.targetType, id: row.targetId, label: row.targetLabel },
    delivery: {
      mode: row.deliveryMode,
      note: row.deliveryNote,
      scheduledFor: row.scheduledFor.toISOString(),
      deliveredAt: row.deliveredAt?.toISOString() ?? null,
    },
    action: {
      type: row.actionType,
      label: row.actionLabel,
      href: row.actionHref,
    },
    dismissal: {
      count: row.dismissalCount,
      dismissedAt: row.dismissedAt?.toISOString() ?? null,
      reason: row.dismissalReason,
    },
    expiry: {
      expiresAt: row.expiresAt.toISOString(),
      expiredAt: row.expiredAt?.toISOString() ?? null,
    },
    plan: { id: row.planId, revision: row.planRevision },
    revision: row.revision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    events: events.map((event) => ({
      type: event.eventType,
      detail: event.detail,
      createdAt: event.createdAt.toISOString(),
    })),
  }
}

async function loadContext(input: {
  readonly ownerId: string
  readonly date: string
  readonly focusActive: boolean
}): Promise<NotificationContext> {
  const rows = await db.query.notifications.findMany({
    where: (notification, { and, eq, like, isNull }) =>
      and(
        eq(notification.ownerId, input.ownerId),
        like(notification.equivalentGroupKey, `${input.date}:%`),
        isNull(notification.deletedAt),
      ),
    orderBy: (notification, { desc }) => [
      desc(notification.updatedAt),
      desc(notification.id),
    ],
    limit: 100,
  })
  const views = await Promise.all(rows.map(loadNotificationView))
  const delivered = views.filter((view) => view.status === 'delivered')
  const consequential = delivered.filter((view) => view.priority === 'consequential')
  const low = delivered.filter((view) => view.priority === 'low')
  const firstLow = low[0]
  const lowPriorityBatch = firstLow?.delivery
    ? {
        batchKey: `${input.date}:low_priority`,
        count: low.length,
        notificationIds: low.map((view) => view.id),
        title: 'Lower-priority reminders',
        reason: 'These reminders were grouped so they do not compete with committed work.',
        delivery: firstLow.delivery,
        action: firstLow.action,
      }
    : null

  return {
    date: input.date,
    focusActive: input.focusActive,
    unreadCount: consequential.length + (lowPriorityBatch ? 1 : 0),
    notifications: consequential,
    lowPriorityBatch,
    history: views,
  }
}

async function refreshedContext(input: {
  readonly ownerId: string
  readonly date?: string
  readonly now?: string
}): Promise<NotificationContext> {
  const now = parseNow(input.now)
  const date = input.date ?? localDateKey(now)
  await refreshNotifications({ ownerId: input.ownerId, date, now })
  const activeFocus = await db.query.focusSessions.findFirst({
    where: (session, { and, eq, isNull }) =>
      and(
        eq(session.ownerId, input.ownerId),
        eq(session.state, 'active'),
        isNull(session.deletedAt),
      ),
    columns: { id: true },
  })
  return loadContext({ ownerId: input.ownerId, date, focusActive: activeFocus !== undefined })
}

async function ownedNotification(ownerId: string, id: string) {
  return db.query.notifications.findFirst({
    where: (notification, { and, eq, isNull }) =>
      and(
        eq(notification.id, id),
        eq(notification.ownerId, ownerId),
        isNull(notification.deletedAt),
      ),
  })
}

async function assertCurrentPlanRevision(
  ownerId: string,
  row: Notification,
) {
  if (!row.planId) return
  const plan = await db.query.plans.findFirst({
    where: (candidate, { and, eq, isNull }) =>
      and(
        eq(candidate.id, row.planId!),
        eq(candidate.ownerId, ownerId),
        eq(candidate.status, 'accepted'),
        isNull(candidate.deletedAt),
      ),
  })
  if (!plan || plan.revision !== row.planRevision) {
    throw new TRPCError({
      code: 'CONFLICT',
      message: 'This reminder is out of date. Review Today before acting; nothing was changed.',
    })
  }
}

async function actionResult(row: Notification) {
  return {
    notification: await loadNotificationView(row),
    actionHref: row.actionHref,
  }
}

export const notificationsRouter = t.router({
  getContext: protectedProcedure
    .input(contextInput.optional())
    .query(({ ctx, input }) =>
      refreshedContext({ ownerId: ctx.auth.user.id, ...input }),
    ),

  refresh: protectedProcedure
    .input(contextInput.optional())
    .mutation(({ ctx, input }) =>
      refreshedContext({ ownerId: ctx.auth.user.id, ...input }),
    ),

  listHistory: protectedProcedure
    .input(
      z.object({ date: LOCAL_DATE.optional(), limit: z.number().int().min(1).max(100).default(50) }).optional(),
    )
    .query(async ({ ctx, input }) => {
      const context = await refreshedContext({ ownerId: ctx.auth.user.id, date: input?.date })
      return context.history.slice(0, input?.limit ?? 50)
    }),

  act: protectedProcedure
    .input(
      z.object({
        notificationId,
        expectedRevision: z.number().int().positive(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await ownedNotification(ctx.auth.user.id, input.notificationId)
      if (!row) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'That notification is not available.' })
      }
      if (row.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This notification changed. Reload before acting.' })
      }
      if (row.status !== 'delivered') {
        throw new TRPCError({ code: 'CONFLICT', message: 'This notification is no longer ready for action. Review Today instead.' })
      }
      await assertCurrentPlanRevision(ctx.auth.user.id, row)
      const now = new Date()
      const [acted] = await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(notifications)
          .set({ status: 'acted', actedAt: now, revision: row.revision + 1, updatedAt: now })
          .where(
            and(
              eq(notifications.id, row.id),
              eq(notifications.ownerId, ctx.auth.user.id),
              eq(notifications.revision, row.revision),
              eq(notifications.status, 'delivered'),
            ),
          )
          .returning()
        if (updated) {
          await insertEvent(tx, {
            ownerId: ctx.auth.user.id,
            notificationId: row.id,
            eventType: 'acted',
            detail: eventDetail({
              reason: `User chose ${row.actionLabel}. The linked action remains explicit.`,
              planId: row.planId,
              planRevision: row.planRevision,
            }),
            createdAt: now,
          })
        }
        return [updated]
      })
      if (!acted) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This notification changed. Reload before acting.' })
      }
      return actionResult(acted)
    }),

  dismiss: protectedProcedure
    .input(
      z.object({
        notificationId,
        expectedRevision: z.number().int().positive(),
        reason: z.string().trim().max(240).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await ownedNotification(ctx.auth.user.id, input.notificationId)
      if (!row) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'That notification is not available.' })
      }
      if (row.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This notification changed. Reload before dismissing.' })
      }
      if (row.status !== 'delivered') {
        throw new TRPCError({ code: 'CONFLICT', message: 'This notification is no longer visible for dismissal. Reload the notification list.' })
      }
      const now = new Date()
      const [dismissed] = await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(notifications)
          .set({
            status: 'dismissed',
            dismissedAt: now,
            dismissalReason: input.reason?.trim() || 'Dismissed by the user.',
            dismissalCount: row.dismissalCount + 1,
            revision: row.revision + 1,
            updatedAt: now,
          })
          .where(
            and(
              eq(notifications.id, row.id),
              eq(notifications.ownerId, ctx.auth.user.id),
              eq(notifications.revision, row.revision),
              eq(notifications.status, 'delivered'),
            ),
          )
          .returning()
        if (updated) {
          await insertEvent(tx, {
            ownerId: ctx.auth.user.id,
            notificationId: row.id,
            eventType: 'dismissed',
            detail: eventDetail({
              reason: input.reason?.trim() || 'Dismissed by the user.',
              planId: row.planId,
              planRevision: row.planRevision,
            }),
            createdAt: now,
          })
        }
        return [updated]
      })
      if (!dismissed) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This notification changed. Reload before dismissing.' })
      }
      return loadNotificationView(dismissed)
    }),

  dismissBatch: protectedProcedure
    .input(
      z.object({
        items: z.array(
          z.object({ notificationId, expectedRevision: z.number().int().positive() }),
        ).min(1).max(50),
        reason: z.string().trim().max(240).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const now = new Date()
      const dismissed = await db.transaction(async (tx) => {
        const results: Notification[] = []
        for (const item of input.items) {
          const row = await tx.query.notifications.findFirst({
            where: (notification, { and, eq, isNull }) =>
              and(
                eq(notification.id, item.notificationId),
                eq(notification.ownerId, ctx.auth.user.id),
                isNull(notification.deletedAt),
              ),
          })
          if (!row || row.revision !== item.expectedRevision || row.status !== 'delivered' || row.priority !== 'low') {
            throw new TRPCError({ code: 'CONFLICT', message: 'The lower-priority reminders changed. Reload before dismissing them.' })
          }
          const [updated] = await tx
            .update(notifications)
            .set({
              status: 'dismissed',
              dismissedAt: now,
              dismissalReason: input.reason?.trim() || 'Dismissed as a batch by the user.',
              dismissalCount: row.dismissalCount + 1,
              revision: row.revision + 1,
              updatedAt: now,
            })
            .where(
              and(
                eq(notifications.id, row.id),
                eq(notifications.ownerId, ctx.auth.user.id),
                eq(notifications.revision, row.revision),
              ),
            )
            .returning()
          if (!updated) {
            throw new TRPCError({ code: 'CONFLICT', message: 'The lower-priority reminders changed. Reload before dismissing them.' })
          }
          await insertEvent(tx, {
            ownerId: ctx.auth.user.id,
            notificationId: row.id,
            eventType: 'dismissed',
            detail: eventDetail({
              reason: input.reason?.trim() || 'Dismissed as a batch by the user.',
              planId: row.planId,
              planRevision: row.planRevision,
            }),
            createdAt: now,
          })
          results.push(updated)
        }
        return results
      })
      return Promise.all(dismissed.map(loadNotificationView))
    }),
})

export { NOTIFICATION_TYPES }
