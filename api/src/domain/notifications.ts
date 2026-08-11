import type { ManualPlanSnapshot, PlanScheduleItem } from './calendar-plan.ts'

export const NOTIFICATION_TYPES = [
  'fixed_event',
  'required_departure',
  'plan_conflict',
  'impossible_plan',
  'low_priority',
  'agent_future_item',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const NOTIFICATION_PRIORITIES = ['consequential', 'low'] as const
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number]

export const NOTIFICATION_ACTION_TYPES = [
  'open_today',
  'review_conflict',
  'rebuild_today',
  'open_agent_inbox',
] as const
export type NotificationActionType = (typeof NOTIFICATION_ACTION_TYPES)[number]

export const LOW_PRIORITY_DISMISSAL_THRESHOLD = 2
export const FIXED_EVENT_LEAD_MINUTES = 15

export type NotificationReference = {
  readonly type: string
  readonly id: string
  readonly label: string
}

export type NotificationAction = {
  readonly type: NotificationActionType
  readonly label: string
  readonly href: string
}

export type NotificationCandidate = {
  readonly type: NotificationType
  readonly priority: NotificationPriority
  readonly title: string
  readonly reason: string
  readonly source: NotificationReference
  readonly target: NotificationReference
  readonly action: NotificationAction
  readonly scheduledFor: Date
  readonly expiresAt: Date
  readonly dedupeKey: string
  readonly equivalentGroupKey: string
  readonly batchKey: string | null
}

export type NotificationTiming = {
  readonly status: 'scheduled' | 'delivered' | 'expired'
  readonly deliveryMode: 'contextual' | 'batched'
  readonly deliveryNote: string
}

function localDateAtMinute(date: string, minute: number): Date {
  const hour = Math.floor(Math.max(0, minute) / 60)
  const remainingMinutes = Math.max(0, minute) % 60
  return new Date(
    `${date}T${hour.toString().padStart(2, '0')}:${remainingMinutes
      .toString()
      .padStart(2, '0')}:00`,
  )
}

function localDateEnd(date: string): Date {
  return new Date(`${date}T23:59:59.999`)
}

function reference(
  type: string,
  id: string,
  label: string,
): NotificationReference {
  return { type, id, label }
}

function action(
  type: NotificationActionType,
  label: string,
  href: string,
): NotificationAction {
  return { type, label, href }
}

function itemExpiry(date: string, item: PlanScheduleItem): Date {
  return localDateAtMinute(
    date,
    item.startMinute + Math.max(item.durationMinutes, 1),
  )
}

function fixedEventCandidates(input: {
  readonly date: string
  readonly planId: string
  readonly item: PlanScheduleItem
}): NotificationCandidate[] {
  const { date, planId, item } = input
  const eventTarget = reference('fixed_event', item.id, item.title)
  const source = reference('calendar', item.id, item.source.source)
  const expiry = itemExpiry(date, item)
  const candidates: NotificationCandidate[] = [
    {
      type: 'fixed_event',
      priority: 'consequential',
      title: `Fixed event: ${item.title}`,
      reason: `This fixed commitment starts at ${timeLabel(item.startMinute)}. Trekie will not move it.`,
      source,
      target: eventTarget,
      action: action('open_today', 'Open Today', '/today'),
      scheduledFor: localDateAtMinute(
        date,
        Math.max(0, item.startMinute - FIXED_EVENT_LEAD_MINUTES),
      ),
      expiresAt: expiry,
      dedupeKey: `${planId}:fixed_event:${item.id}`,
      equivalentGroupKey: `${date}:fixed_event:${item.id}`,
      batchKey: null,
    },
  ]

  if (item.departureMinute !== undefined) {
    candidates.push({
      type: 'required_departure',
      priority: 'consequential',
      title: `Leave for ${item.title}`,
      reason: `Leave by ${timeLabel(item.departureMinute)} to protect the fixed event.`,
      source,
      target: eventTarget,
      action: action('open_today', 'Open Today', '/today'),
      scheduledFor: localDateAtMinute(date, item.departureMinute),
      expiresAt: localDateAtMinute(date, item.startMinute),
      dedupeKey: `${planId}:required_departure:${item.id}`,
      equivalentGroupKey: `${date}:required_departure:${item.id}`,
      batchKey: null,
    })
  }

  return candidates
}

function lowPriorityCandidate(input: {
  readonly date: string
  readonly planId: string
  readonly item: PlanScheduleItem
}): NotificationCandidate {
  const { date, planId, item } = input
  const target = reference('plan_item', item.id, item.title)
  return {
    type: 'low_priority',
    priority: 'low',
    title: `Lower-priority work is waiting: ${item.title}`,
    reason: 'This lower-priority item was left out so the plan could protect the work and time already committed.',
    source: reference('plan', planId, 'Today plan'),
    target,
    action: action('open_today', 'Review Today', '/today'),
    scheduledFor: localDateAtMinute(date, 0),
    expiresAt: localDateEnd(date),
    dedupeKey: `${planId}:low_priority:${item.id}`,
    equivalentGroupKey: `${date}:low_priority:${item.title.trim().toLowerCase()}`,
    batchKey: `${date}:low_priority`,
  }
}

export function buildNotificationCandidates(input: {
  readonly date: string
  readonly planId: string
  readonly planRevision: number
  readonly schedule: ManualPlanSnapshot
}): readonly NotificationCandidate[] {
  const { date, planId, schedule } = input
  const candidates: NotificationCandidate[] = []

  for (const item of schedule.items) {
    if (item.kind === 'fixed_event') {
      candidates.push(...fixedEventCandidates({ date, planId, item }))
    }
    if (item.status === 'dropped' && item.kind !== 'fixed_event') {
      candidates.push(lowPriorityCandidate({ date, planId, item }))
    }
  }

  for (const conflict of schedule.conflicts) {
    if (conflict.resolution) continue
    const source = reference('calendar', conflict.itemId, conflict.source)
    candidates.push({
      type: 'plan_conflict',
      priority: 'consequential',
      title: 'A calendar conflict needs review',
      reason: `The calendar source ${conflict.source} is ${conflict.syncState}; last checked ${conflict.lastSyncedAt}. Trekie has not changed the fixed event.`,
      source,
      target: reference('plan', planId, 'Today plan'),
      action: action('review_conflict', 'Review conflict', '/today'),
      scheduledFor: localDateAtMinute(date, 0),
      expiresAt: localDateEnd(date),
      dedupeKey: `${planId}:plan_conflict:${conflict.itemId}`,
      equivalentGroupKey: `${date}:plan_conflict:${conflict.itemId}`,
      batchKey: null,
    })
  }

  if (
    schedule.summary.overcommittedMinutes > 0 ||
    schedule.summary.scheduledWorkMinutes > schedule.summary.maxSchedulableWorkMinutes
  ) {
    candidates.push({
      type: 'impossible_plan',
      priority: 'consequential',
      title: 'Your plan needs a second look',
      reason: 'This plan no longer fits the time available. Nothing was moved automatically.',
      source: reference('plan', planId, 'Today plan'),
      target: reference('plan', planId, 'Today plan'),
      action: action('rebuild_today', 'Rebuild my day', '/today?rebuild=1'),
      scheduledFor: localDateAtMinute(date, 0),
      expiresAt: localDateEnd(date),
      dedupeKey: `${planId}:impossible_plan:${input.planRevision}`,
      equivalentGroupKey: `${date}:impossible_plan`,
      batchKey: null,
    })
  }

  return candidates
}

export function notificationTiming(input: {
  readonly candidate: Pick<NotificationCandidate, 'scheduledFor' | 'expiresAt' | 'priority'>
  readonly now: Date
  readonly focusActive: boolean
}): NotificationTiming {
  if (input.now >= input.candidate.expiresAt) {
    return {
      status: 'expired',
      deliveryMode: 'contextual',
      deliveryNote: 'Expired after its relevant calendar or planning window.',
    }
  }
  if (input.now < input.candidate.scheduledFor) {
    return {
      status: 'scheduled',
      deliveryMode: 'contextual',
      deliveryNote: 'Scheduled for its relevant time.',
    }
  }
  if (input.candidate.priority === 'low') {
    return input.focusActive
      ? {
          status: 'scheduled',
          deliveryMode: 'batched',
          deliveryNote: 'Batched until Active Focus ends; it will not interrupt this session.',
        }
      : {
          status: 'delivered',
          deliveryMode: 'batched',
          deliveryNote: 'Batched with other lower-priority reminders.',
        }
  }
  return {
    status: 'delivered',
    deliveryMode: 'contextual',
    deliveryNote: 'Delivered contextually because this may affect the committed plan.',
  }
}

export function shouldSuppressEquivalentReminder(input: {
  readonly priority: NotificationPriority
  readonly dismissalCount: number
}): boolean {
  return (
    input.priority === 'low' &&
    input.dismissalCount >= LOW_PRIORITY_DISMISSAL_THRESHOLD
  )
}

function timeLabel(minute: number): string {
  const hour = Math.floor(minute / 60)
  const minutes = minute % 60
  return `${hour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}
