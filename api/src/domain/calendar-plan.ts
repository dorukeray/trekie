import type { Capacity } from './plan.ts'
import { CAPACITY_DEFAULTS } from './plan.ts'

export const PLAN_ITEM_KINDS = [
  'fixed_event',
  'flexible_work',
  'protected_work',
  'routine',
  'buffer',
  'optional_work',
] as const
export type PlanItemKind = (typeof PLAN_ITEM_KINDS)[number]

export const PLAN_ITEM_STATUSES = [
  'scheduled',
  'scheduled_minimum',
  'dropped',
  'moved',
] as const
export type PlanItemStatus = (typeof PLAN_ITEM_STATUSES)[number]

export const SYNC_STATES = ['manual', 'synced', 'stale', 'conflict'] as const
export type SyncState = (typeof SYNC_STATES)[number]

export type FixedEventInput = {
  readonly title: string
  readonly startMinute: number
  readonly endMinute: number
  readonly departureMinute?: number
  readonly source: string
  readonly syncState: SyncState
  readonly lastSyncedAt: string
}

export type RoutineInput = {
  readonly title: string
  readonly recurrence: string
  readonly desiredMinutes: number
  readonly minimumMinutes: number
  readonly minimumVersion: string
}

export type WorkInput = {
  readonly title: string
  readonly durationMinutes: number
  readonly protected: boolean
}

export type ExtraWorkInput = {
  readonly title: string
  readonly durationMinutes: number
}

export type ManualPlanScheduleInput = {
  readonly capacity: Capacity
  readonly dayStartMinute: number
  readonly dayEndMinute: number
  readonly bufferMinutes: number
  readonly currentTask: WorkInput
  readonly protectedWork: ExtraWorkInput | null
  readonly optionalWork: ExtraWorkInput | null
  readonly fixedEvents: readonly FixedEventInput[]
  readonly routines: readonly RoutineInput[]
  readonly overcommitApproved: boolean
}

export type PlanSyncMetadata = {
  readonly source: string
  readonly syncState: SyncState
  readonly lastSyncedAt: string
}

export type PlanScheduleItem = {
  readonly id: string
  readonly kind: PlanItemKind
  readonly title: string
  readonly startMinute: number
  readonly durationMinutes: number
  readonly departureMinute?: number
  readonly status: PlanItemStatus
  readonly movable: boolean
  readonly source: PlanSyncMetadata
  readonly recurrence?: string
  readonly minimumVersion?: string
  readonly movedByUser?: boolean
}

export type CapacitySummary = {
  readonly dayWindowMinutes: number
  readonly fixedMinutes: number
  readonly availableAfterFixedMinutes: number
  readonly maxSchedulableWorkMinutes: number
  readonly scheduledWorkMinutes: number
  readonly bufferMinutes: number
  readonly overcommittedMinutes: number
  readonly overcommitApproved: boolean
}

export type PlanConflict = {
  readonly itemId: string
  readonly source: string
  readonly lastSyncedAt: string
  readonly syncState: SyncState
  readonly resolutionChoices: typeof RESOLUTION_CHOICES
  readonly resolution?: (typeof RESOLUTION_CHOICES)[number]
}

export type ManualPlanSnapshot = {
  readonly summary: CapacitySummary
  readonly items: readonly PlanScheduleItem[]
  readonly conflicts: readonly PlanConflict[]
  readonly risks: readonly string[]
}

export type ManualPlanBuildResult =
  | ({ readonly ok: true } & ManualPlanSnapshot)
  | {
      readonly ok: false
      readonly message: string
      readonly summary: CapacitySummary
    }

type Window = {
  readonly startMinute: number
  readonly endMinute: number
}

const MANUAL_SOURCE: PlanSyncMetadata = {
  source: 'Manual Trekie planning',
  syncState: 'manual',
  lastSyncedAt: '',
}

const RESOLUTION_CHOICES = [
  'Keep fixed event',
  'Move flexible work',
  'Reduce planned work',
] as const

function slug(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return normalized.length > 0 ? normalized : 'item'
}

function minutesBetween(startMinute: number, endMinute: number): number {
  return Math.max(0, endMinute - startMinute)
}

function fixedDuration(events: readonly FixedEventInput[]): number {
  return events.reduce(
    (total, event) => total + minutesBetween(event.startMinute, event.endMinute),
    0,
  )
}

function capacitySummary(
  input: ManualPlanScheduleInput,
  scheduledWorkMinutes: number,
): CapacitySummary {
  const dayWindowMinutes = minutesBetween(input.dayStartMinute, input.dayEndMinute)
  const fixedMinutes = fixedDuration(input.fixedEvents)
  const availableAfterFixedMinutes = Math.max(0, dayWindowMinutes - fixedMinutes)
  const envelopeMinutes = Math.floor(
    (availableAfterFixedMinutes * CAPACITY_DEFAULTS[input.capacity].envelopePercent) /
      100,
  )
  const maxSchedulableWorkMinutes = Math.max(
    0,
    Math.min(envelopeMinutes, availableAfterFixedMinutes - input.bufferMinutes),
  )
  const overcommittedMinutes = Math.max(
    0,
    scheduledWorkMinutes - maxSchedulableWorkMinutes,
  )

  return {
    dayWindowMinutes,
    fixedMinutes,
    availableAfterFixedMinutes,
    maxSchedulableWorkMinutes,
    scheduledWorkMinutes,
    bufferMinutes: input.bufferMinutes,
    overcommittedMinutes,
    overcommitApproved: input.overcommitApproved,
  }
}

function freeWindows(input: ManualPlanScheduleInput): readonly Window[] {
  const sortedEvents = [...input.fixedEvents].sort(
    (left, right) => left.startMinute - right.startMinute,
  )
  const windows: Window[] = []
  let cursor = input.dayStartMinute

  for (const event of sortedEvents) {
    if (event.startMinute > cursor) {
      windows.push({ startMinute: cursor, endMinute: event.startMinute })
    }
    cursor = Math.max(cursor, event.endMinute)
  }

  if (cursor < input.dayEndMinute) {
    windows.push({ startMinute: cursor, endMinute: input.dayEndMinute })
  }

  return windows
}

function findStart(
  windows: readonly Window[],
  afterMinute: number,
  durationMinutes: number,
): number {
  for (const window of windows) {
    const startMinute = Math.max(afterMinute, window.startMinute)
    if (startMinute + durationMinutes <= window.endMinute) {
      return startMinute
    }
  }
  return afterMinute
}

function fixedEventItem(event: FixedEventInput): PlanScheduleItem {
  return {
    id: `fixed-${slug(event.title)}-${event.startMinute}`,
    kind: 'fixed_event',
    title: event.title.trim(),
    startMinute: event.startMinute,
    durationMinutes: minutesBetween(event.startMinute, event.endMinute),
    departureMinute: event.departureMinute,
    status: 'scheduled',
    movable: false,
    source: {
      source: event.source,
      syncState: event.syncState,
      lastSyncedAt: event.lastSyncedAt,
    },
  }
}

function scheduledItem(input: {
  readonly id: string
  readonly kind: PlanItemKind
  readonly title: string
  readonly startMinute: number
  readonly durationMinutes: number
  readonly movable: boolean
  readonly status?: PlanItemStatus
  readonly recurrence?: string
  readonly minimumVersion?: string
}): PlanScheduleItem {
  return {
    id: input.id,
    kind: input.kind,
    title: input.title.trim(),
    startMinute: input.startMinute,
    durationMinutes: input.durationMinutes,
    status: input.status ?? 'scheduled',
    movable: input.movable,
    source: MANUAL_SOURCE,
    recurrence: input.recurrence,
    minimumVersion: input.minimumVersion,
  }
}

function droppedItem(input: {
  readonly id: string
  readonly kind: PlanItemKind
  readonly title: string
  readonly recurrence?: string
  readonly minimumVersion?: string
}): PlanScheduleItem {
  return scheduledItem({
    ...input,
    startMinute: 0,
    durationMinutes: 0,
    movable: false,
    status: 'dropped',
  })
}

function conflictsFrom(events: readonly FixedEventInput[]): readonly PlanConflict[] {
  return events
    .filter((event) => event.syncState === 'conflict')
    .map((event) => ({
      itemId: `fixed-${slug(event.title)}-${event.startMinute}`,
      source: event.source,
      lastSyncedAt: event.lastSyncedAt,
      syncState: event.syncState,
      resolutionChoices: RESOLUTION_CHOICES,
    }))
}

export function buildManualPlanSchedule(
  input: ManualPlanScheduleInput,
): ManualPlanBuildResult {
  const requiredWorkMinutes =
    input.currentTask.durationMinutes + (input.protectedWork?.durationMinutes ?? 0)
  const requiredSummary = capacitySummary(input, requiredWorkMinutes)
  if (
    requiredSummary.overcommittedMinutes > 0 &&
    !input.overcommitApproved
  ) {
    return {
      ok: false,
      message: `Approve overcommitment to schedule ${requiredSummary.overcommittedMinutes} more minutes than capacity.`,
      summary: requiredSummary,
    }
  }

  const windows = freeWindows(input)
  const fixedItems = input.fixedEvents.map(fixedEventItem)
  const items: PlanScheduleItem[] = [...fixedItems]
  let cursor = input.dayStartMinute
  let scheduledWorkMinutes = 0

  if (input.protectedWork && input.protectedWork.durationMinutes > 0) {
    const startMinute = findStart(windows, cursor, input.protectedWork.durationMinutes)
    items.push(
      scheduledItem({
        id: `protected-${slug(input.protectedWork.title)}`,
        kind: 'protected_work',
        title: input.protectedWork.title,
        startMinute,
        durationMinutes: input.protectedWork.durationMinutes,
        movable: false,
      }),
    )
    cursor = startMinute + input.protectedWork.durationMinutes
    scheduledWorkMinutes += input.protectedWork.durationMinutes
  }

  const currentStart = findStart(windows, cursor, input.currentTask.durationMinutes)
  items.push(
    scheduledItem({
      id: `flex-${slug(input.currentTask.title)}`,
      kind: input.currentTask.protected ? 'protected_work' : 'flexible_work',
      title: input.currentTask.title,
      startMinute: currentStart,
      durationMinutes: input.currentTask.durationMinutes,
      movable: !input.currentTask.protected,
    }),
  )
  cursor = currentStart + input.currentTask.durationMinutes
  scheduledWorkMinutes += input.currentTask.durationMinutes

  const summaryAfterRequired = capacitySummary(input, scheduledWorkMinutes)
  let remainingWorkMinutes =
    summaryAfterRequired.maxSchedulableWorkMinutes - scheduledWorkMinutes

  for (const routine of input.routines) {
    const id = `routine-${slug(routine.title)}`
    const durationMinutes =
      remainingWorkMinutes >= routine.desiredMinutes
        ? routine.desiredMinutes
        : remainingWorkMinutes >= routine.minimumMinutes
          ? routine.minimumMinutes
          : 0

    if (durationMinutes === 0) {
      items.push(
        droppedItem({
          id,
          kind: 'routine',
          title: routine.title,
          recurrence: routine.recurrence,
          minimumVersion: routine.minimumVersion,
        }),
      )
      continue
    }

    const startMinute = findStart(windows, cursor, durationMinutes)
    items.push(
      scheduledItem({
        id,
        kind: 'routine',
        title: routine.title,
        startMinute,
        durationMinutes,
        movable: true,
        status:
          durationMinutes === routine.minimumMinutes
            ? 'scheduled_minimum'
            : 'scheduled',
        recurrence: routine.recurrence,
        minimumVersion: routine.minimumVersion,
      }),
    )
    cursor = startMinute + durationMinutes
    scheduledWorkMinutes += durationMinutes
    remainingWorkMinutes -= durationMinutes
  }

  if (input.optionalWork && input.optionalWork.durationMinutes > 0) {
    const id = `optional-${slug(input.optionalWork.title)}`
    if (remainingWorkMinutes >= input.optionalWork.durationMinutes) {
      const startMinute = findStart(windows, cursor, input.optionalWork.durationMinutes)
      items.push(
        scheduledItem({
          id,
          kind: 'optional_work',
          title: input.optionalWork.title,
          startMinute,
          durationMinutes: input.optionalWork.durationMinutes,
          movable: true,
        }),
      )
      cursor = startMinute + input.optionalWork.durationMinutes
      scheduledWorkMinutes += input.optionalWork.durationMinutes
    } else {
      items.push(
        droppedItem({
          id,
          kind: 'optional_work',
          title: input.optionalWork.title,
        }),
      )
    }
  }

  const bufferStart = findStart(windows, cursor, input.bufferMinutes)
  items.push(
    scheduledItem({
      id: 'buffer-manual',
      kind: 'buffer',
      title: 'Buffer',
      startMinute: bufferStart,
      durationMinutes: input.bufferMinutes,
      movable: false,
    }),
  )

  const summary = capacitySummary(input, scheduledWorkMinutes)
  const risks =
    summary.overcommittedMinutes > 0
      ? [`This plan exceeds honest capacity by ${summary.overcommittedMinutes} minutes.`]
      : []

  return {
    ok: true,
    summary,
    items,
    conflicts: conflictsFrom(input.fixedEvents),
    risks,
  }
}

export type MovePlanItemResult =
  | { readonly ok: true; readonly items: readonly PlanScheduleItem[] }
  | { readonly ok: false; readonly message: string }

export function movePlanItem(
  items: readonly PlanScheduleItem[],
  input: { readonly itemId: string; readonly newStartMinute: number },
): MovePlanItemResult {
  const item = items.find((candidate) => candidate.id === input.itemId)
  if (!item) {
    return { ok: false, message: 'That plan item could not be found.' }
  }
  if (!item.movable || item.kind === 'fixed_event') {
    return { ok: false, message: 'Fixed commitments cannot be moved by Trekie.' }
  }

  return {
    ok: true,
    items: items.map((candidate) =>
      candidate.id === input.itemId
        ? {
            ...candidate,
            startMinute: input.newStartMinute,
            status: 'moved',
            movedByUser: true,
          }
        : candidate,
    ),
  }
}
