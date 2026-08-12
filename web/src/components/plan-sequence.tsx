import { TRPCClientError } from '@trpc/client'
import { useState } from 'react'
import { queryClient, trpcClient } from '../main.tsx'
import { LiveAnnouncer } from './accessibility.tsx'

type PlanItemKind =
  | 'fixed_event'
  | 'flexible_work'
  | 'protected_work'
  | 'routine'
  | 'buffer'
  | 'optional_work'

type PlanItemStatus = 'scheduled' | 'scheduled_minimum' | 'dropped' | 'moved'
type ResolutionChoice =
  | 'Keep fixed event'
  | 'Move flexible work'
  | 'Reduce planned work'

type PlanScheduleItem = {
  readonly id: string
  readonly kind: PlanItemKind
  readonly title: string
  readonly startMinute: number
  readonly durationMinutes: number
  readonly departureMinute?: number
  readonly status: PlanItemStatus
  readonly movable: boolean
  readonly recurrence?: string
  readonly minimumVersion?: string
  readonly movedByUser?: boolean
}

type PlanConflict = {
  readonly itemId: string
  readonly source: string
  readonly lastSyncedAt: string
  readonly syncState: string
  readonly resolutionChoices: readonly ResolutionChoice[]
  readonly resolution?: ResolutionChoice
}

export type PlanSchedule = {
  readonly summary: {
    readonly availableAfterFixedMinutes: number
    readonly maxSchedulableWorkMinutes: number
    readonly scheduledWorkMinutes: number
    readonly bufferMinutes: number
    readonly overcommittedMinutes: number
    readonly overcommitApproved: boolean
  }
  readonly items: readonly PlanScheduleItem[]
  readonly conflicts: readonly PlanConflict[]
  readonly risks: readonly string[]
}

const KIND_LABELS: Record<PlanItemKind, string> = {
  fixed_event: 'Fixed event',
  flexible_work: 'Flexible work',
  protected_work: 'Protected work',
  routine: 'Routine',
  buffer: 'Buffer',
  optional_work: 'Optional work',
}

function timeLabel(minute: number): string {
  const hour = Math.floor(minute / 60)
  const minutes = minute % 60
  return `${hour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}

function statusLabel(item: PlanScheduleItem): string {
  if (item.status === 'dropped') return 'Dropped'
  if (item.status === 'scheduled_minimum') return 'Minimum version'
  if (item.status === 'moved') return 'Moved by user'
  return 'Scheduled'
}

export function PlanSequence({
  planId,
  schedule,
  interactive,
  onChanged,
}: {
  planId: string
  schedule: PlanSchedule | null
  interactive: boolean
  onChanged: () => Promise<void>
}) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('')

  if (!schedule) return null

  async function moveLater(item: PlanScheduleItem) {
    setPendingId(item.id)
    setError(null)
    try {
      await trpcClient.plans.movePlanItem.mutate({
        planId,
        itemId: item.id,
        newStartMinute: item.startMinute + 30,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      await onChanged()
      setStatus(`Moved ${item.title} later in the day.`)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not move that plan item.',
      )
    } finally {
      setPendingId(null)
    }
  }

  async function resolveConflict(conflict: PlanConflict, choice: ResolutionChoice) {
    setPendingId(conflict.itemId)
    setError(null)
    try {
      await trpcClient.plans.resolvePlanConflict.mutate({
        planId,
        itemId: conflict.itemId,
        choice,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      await onChanged()
      setStatus(`Conflict resolved for ${conflict.source}: ${choice}.`)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not resolve that conflict.',
      )
    } finally {
      setPendingId(null)
    }
  }

  return (
    <section aria-label="Day sequence" className="mt-6">
      <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Available capacity
        </p>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {schedule.summary.scheduledWorkMinutes} of{' '}
          {schedule.summary.maxSchedulableWorkMinutes} schedulable minutes used ·{' '}
          {schedule.summary.availableAfterFixedMinutes} minutes after fixed events ·{' '}
          {schedule.summary.bufferMinutes} minutes buffer
        </p>
        {schedule.summary.overcommittedMinutes > 0 ? (
          <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-critical)]">
            Approved overcommitment · {schedule.summary.overcommittedMinutes} minutes
          </p>
        ) : null}

        <ol className="mt-4 flex flex-col gap-3">
          {schedule.items.map((item) => (
            <li
              key={item.id}
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                  {KIND_LABELS[item.kind]}
                </span>
                <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  {statusLabel(item)}
                </span>
                {item.status !== 'dropped' ? (
                  <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {timeLabel(item.startMinute)} · {item.durationMinutes} min
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[length:var(--text-sm)] font-medium">
                {item.title}
              </p>
              {item.kind === 'fixed_event' && item.departureMinute !== undefined ? (
                <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                  Required departure: {timeLabel(item.departureMinute)}
                </p>
              ) : null}
              {item.recurrence || item.minimumVersion ? (
                <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                  {item.recurrence ? `Recurs ${item.recurrence}. ` : ''}
                  {item.minimumVersion
                    ? `Minimum version: ${item.minimumVersion}.`
                    : ''}
                </p>
              ) : null}
              {interactive && item.kind === 'flexible_work' ? (
                <button
                  type="button"
                  disabled={pendingId === item.id}
                  onClick={() => void moveLater(item)}
                  className="mt-3 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
                >
                  {pendingId === item.id ? 'Moving…' : 'Move flexible work later'}
                </button>
              ) : null}
              {interactive && item.kind === 'fixed_event' ? (
                <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
                  Fixed commitments cannot be moved by Trekie.
                </p>
              ) : null}
            </li>
          ))}
        </ol>

        {schedule.conflicts.length > 0 ? (
          <div className="mt-5">
            <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Conflicts
            </p>
            <ul className="mt-2 flex flex-col gap-3">
              {schedule.conflicts.map((conflict) => (
                <li
                  key={conflict.itemId}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-3"
                >
                  <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                    Source: {conflict.source} · Last sync:{' '}
                    {conflict.lastSyncedAt} · State: {conflict.syncState}
                  </p>
                  {conflict.resolution ? (
                    <p className="mt-2 text-[length:var(--text-sm)] font-medium">
                      Conflict reviewed: {conflict.resolution}
                    </p>
                  ) : interactive ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {conflict.resolutionChoices.map((choice) => (
                        <button
                          type="button"
                          key={choice}
                          disabled={pendingId === conflict.itemId}
                          onClick={() => void resolveConflict(conflict, choice)}
                          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {schedule.risks.map((risk) => (
          <p
            key={risk}
            className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]"
          >
            {risk}
          </p>
        ))}

        <LiveAnnouncer message={status} testId="plan-sync-announcer" />

        {error ? (
          <p
            role="alert"
            className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]"
          >
            {error}
          </p>
        ) : null}
      </div>
    </section>
  )
}
