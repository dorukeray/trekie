import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { queryClient, trpcClient } from '../main.tsx'
import { PlanSequence, type PlanSchedule } from './plan-sequence.tsx'
import {
  ExplainablePlanCard,
  type PlanProposalMetadata,
} from './plan-explainability.tsx'

/**
 * Capacity choices for the build-today flow (M12 §11.2). The client keeps its
 * own copy so it never imports API internals (the API package exports only
 * its AppRouter type) — mirroring the promote dialog's constant list.
 */
export const CAPACITY_OPTIONS = [
  { value: 'high', label: 'High', detail: 'plans up to 70% of the day, at least 20% buffer' },
  { value: 'normal', label: 'Normal', detail: 'plans up to 65% of the day, at least 25% buffer' },
  { value: 'reduced', label: 'Reduced', detail: 'plans up to 50% of the day, at least 35% buffer' },
] as const

export type TodayCapacity = (typeof CAPACITY_OPTIONS)[number]['value']

export function capacityOption(value: string) {
  return CAPACITY_OPTIONS.find((option) => option.value === value) ?? CAPACITY_OPTIONS[1]
}

type EligibleOutcome = { id: string; name: string; nextAction: string }

type Proposal = {
  id: string
  capacity: string
  mainProjectName: string
  currentTaskText: string
  reasoning: string
  revision: number
  schedule: PlanSchedule | null
  proposal: PlanProposalMetadata | null
}

function timeToMinute(value: string): number {
  const [hourText, minuteText] = value.split(':')
  const hour = Number(hourText)
  const minute = Number(minuteText)
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return 0
  return hour * 60 + minute
}

function parseSyncState(
  value: string,
): 'manual' | 'synced' | 'stale' | 'conflict' {
  switch (value) {
    case 'manual':
    case 'synced':
    case 'stale':
    case 'conflict':
      return value
    default:
      return 'manual'
  }
}

/**
 * The build-today flow (M05 §4.2): declare capacity, choose one eligible
 * Project outcome, review the proposal — clearly marked as proposed, never a
 * plan — and accept or cancel. Cancelling discards the transient proposal; an
 * accepted plan is never touched until the user accepts (PLAN-03).
 */
export function TodayBuildForm({
  date,
  eligibleOutcomes,
  initialCapacity,
  hasAcceptedPlan,
  onStatus,
  onDone,
}: {
  date: string
  eligibleOutcomes: Array<EligibleOutcome>
  initialCapacity: TodayCapacity | null
  hasAcceptedPlan: boolean
  onStatus: (message: string) => void
  onDone: () => void
}) {
  const router = useRouter()
  const [capacity, setCapacity] = useState<TodayCapacity | null>(initialCapacity)
  const [outcomeId, setOutcomeId] = useState<string | null>(null)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [proposing, setProposing] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [proposalMode, setProposalMode] = useState<'explainable' | 'manual_fallback'>('explainable')
  const [proposalRequest, setProposalRequest] = useState(0)
  const requestSeq = useRef(0)
  const [useConstraints, setUseConstraints] = useState(false)
  const [dayStart, setDayStart] = useState('09:00')
  const [dayEnd, setDayEnd] = useState('17:00')
  const [bufferMinutes, setBufferMinutes] = useState(60)
  const [currentTaskMinutes, setCurrentTaskMinutes] = useState(90)
  const [protectCurrentTask, setProtectCurrentTask] = useState(false)
  const [fixedTitle, setFixedTitle] = useState('')
  const [fixedStart, setFixedStart] = useState('12:00')
  const [fixedEnd, setFixedEnd] = useState('13:00')
  const [fixedDeparture, setFixedDeparture] = useState('')
  const [fixedSource, setFixedSource] = useState('Manual calendar')
  const [syncState, setSyncState] = useState<'manual' | 'synced' | 'stale' | 'conflict'>('manual')
  const [routineTitle, setRoutineTitle] = useState('')
  const [routineRecurrence, setRoutineRecurrence] = useState('weekdays')
  const [routineDesiredMinutes, setRoutineDesiredMinutes] = useState(45)
  const [routineMinimumMinutes, setRoutineMinimumMinutes] = useState(15)
  const [routineMinimumVersion, setRoutineMinimumVersion] = useState(
    'Review today and choose first action',
  )
  const [protectedWorkTitle, setProtectedWorkTitle] = useState('')
  const [protectedWorkMinutes, setProtectedWorkMinutes] = useState(0)
  const [optionalWorkTitle, setOptionalWorkTitle] = useState('')
  const [optionalWorkMinutes, setOptionalWorkMinutes] = useState(0)
  const [overcommitApproved, setOvercommitApproved] = useState(false)

  const manualSchedule = useMemo(
    () =>
      useConstraints
        ? {
        dayStartMinute: timeToMinute(dayStart),
        dayEndMinute: timeToMinute(dayEnd),
        bufferMinutes,
        currentTaskDurationMinutes: currentTaskMinutes,
        protectCurrentTask,
        protectedWork:
          protectedWorkTitle.trim().length > 0 && protectedWorkMinutes > 0
            ? {
                title: protectedWorkTitle.trim(),
                durationMinutes: protectedWorkMinutes,
              }
            : null,
        optionalWork:
          optionalWorkTitle.trim().length > 0 && optionalWorkMinutes > 0
            ? {
                title: optionalWorkTitle.trim(),
                durationMinutes: optionalWorkMinutes,
              }
            : null,
        fixedEvents:
          fixedTitle.trim().length > 0
            ? [
                {
                  title: fixedTitle.trim(),
                  startMinute: timeToMinute(fixedStart),
                  endMinute: timeToMinute(fixedEnd),
                  departureMinute:
                    fixedDeparture.trim().length > 0
                      ? timeToMinute(fixedDeparture)
                      : undefined,
                  source: fixedSource.trim() || 'Manual calendar',
                  syncState,
                  lastSyncedAt: new Date().toISOString(),
                },
              ]
            : [],
        routines:
          routineTitle.trim().length > 0
            ? [
                {
                  title: routineTitle.trim(),
                  recurrence: routineRecurrence.trim() || 'manually',
                  desiredMinutes: routineDesiredMinutes,
                  minimumMinutes: routineMinimumMinutes,
                  minimumVersion: routineMinimumVersion.trim(),
                },
              ]
            : [],
        overcommitApproved,
          }
        : undefined,
    [
      useConstraints,
      dayStart,
      dayEnd,
      bufferMinutes,
      currentTaskMinutes,
      protectCurrentTask,
      protectedWorkTitle,
      protectedWorkMinutes,
      optionalWorkTitle,
      optionalWorkMinutes,
      fixedTitle,
      fixedStart,
      fixedEnd,
      fixedDeparture,
      fixedSource,
      syncState,
      routineTitle,
      routineRecurrence,
      routineDesiredMinutes,
      routineMinimumMinutes,
      routineMinimumVersion,
      overcommitApproved,
    ],
  )

  // Every change of capacity or outcome replaces the transient proposal
  // (newest proposal wins), so the preview always matches the selection.
  useEffect(() => {
    if (!capacity || !outcomeId) {
      setProposal(null)
      setError(null)
      setProposalMode('explainable')
      return
    }
    const seq = ++requestSeq.current
    let stale = false
    setProposing(true)
    setError(null)
    trpcClient.plans.proposeTodayPlan
      .mutate({
        date,
        capacity,
        mainProjectId: outcomeId,
        manualSchedule,
        proposalMode,
      })
      .then((result) => {
        if (seq !== requestSeq.current || stale) return
        setProposal({
          id: result.id,
          capacity: result.capacity,
          mainProjectName: result.mainProjectName,
          currentTaskText: result.currentTaskText,
          reasoning: result.reasoning,
          revision: result.revision,
          schedule: result.schedule,
          proposal: result.proposal,
        })
        onStatus('Today proposal is ready for review. It is not the accepted plan.')
      })
      .catch((caught) => {
        if (seq !== requestSeq.current || stale) return
        setProposal(null)
        setError(
          caught instanceof TRPCClientError
            ? caught.message
            : 'Could not prepare the proposal. Nothing was changed — try again.',
        )
        onStatus('Today proposal could not be prepared. No plan was changed.')
      })
      .finally(() => {
        if (seq === requestSeq.current && !stale) setProposing(false)
      })
    return () => {
      stale = true
    }
  }, [
    date,
    capacity,
    outcomeId,
    manualSchedule,
    proposalMode,
    proposalRequest,
  ])

  const proposalReady = proposal !== null && !proposing

  async function accept() {
    if (!proposalReady || !proposal) return
    setAccepting(true)
    setError(null)
    try {
      await trpcClient.plans.acceptTodayPlan.mutate({
        planId: proposal.id,
        expectedRevision: proposal.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      await router.invalidate()
      onStatus('Today plan accepted. The accepted plan is now current.')
      onDone()
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not accept the plan. Nothing was changed — try again.',
      )
    } finally {
      setAccepting(false)
    }
  }

  async function cancel() {
    // Leaving without acceptance changes nothing; the transient proposal is
    // discarded best-effort so the prior state is clean on the next visit.
    if (proposal) {
      try {
        await trpcClient.plans.discardTodayProposal.mutate({ planId: proposal.id })
      } catch {
        // Discarding is best-effort: a leftover proposal is still not a plan.
      }
    }
    await router.invalidate()
    onStatus('Build cancelled. The accepted Today plan is unchanged.')
    onDone()
  }

  function useManualFallback() {
    setProposalMode('manual_fallback')
    setProposalRequest((current) => current + 1)
  }

  const radioClass =
    'trekie-choice flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]'

  return (
    <section aria-label="Build today" className="mt-6 max-w-[640px]">
      <h2 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
        Build today
      </h2>
      <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Choose how much fits, then pick the one outcome you want to move. A
        proposal is not your plan until you accept it.
      </p>

      <fieldset className="mt-6 flex flex-col gap-2">
        <legend className="text-[length:var(--text-sm)] font-medium">
          Capacity for today
        </legend>
        {CAPACITY_OPTIONS.map((option) => (
          <label key={option.value} className={radioClass}>
            <input
              type="radio"
              name="today-capacity"
              value={option.value}
              checked={capacity === option.value}
              onChange={() => setCapacity(option.value)}
              className="accent-[var(--color-accent)]"
            />
            <span>
              <span className="font-medium">{option.label}</span>{' '}
              <span className="ml-2 text-[var(--color-text-muted)]">
                {option.detail}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <label className="flex items-center gap-2 text-[length:var(--text-sm)] font-medium">
          <input
            type="checkbox"
            checked={useConstraints}
            onChange={(event) => setUseConstraints(event.target.checked)}
            className="accent-[var(--color-accent)]"
          />
          Add calendar constraints and routines
        </label>

        {useConstraints ? (
          <div className="mt-5 grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-[length:var(--text-sm)] font-medium">
                Work day starts
                <input
                  type="time"
                  value={dayStart}
                  onChange={(event) => setDayStart(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Work day ends
                <input
                  type="time"
                  value={dayEnd}
                  onChange={(event) => setDayEnd(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Current task minutes
                <input
                  type="number"
                  min="1"
                  value={currentTaskMinutes}
                  onChange={(event) => setCurrentTaskMinutes(Number(event.target.value))}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Buffer minutes
                <input
                  type="number"
                  min="0"
                  value={bufferMinutes}
                  onChange={(event) => setBufferMinutes(Number(event.target.value))}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-[length:var(--text-sm)] font-medium">
              <input
                type="checkbox"
                checked={protectCurrentTask}
                onChange={(event) => setProtectCurrentTask(event.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              Protect current task
            </label>

            <fieldset className="grid gap-3 border-t border-[var(--color-border)] pt-4">
              <legend className="text-[length:var(--text-sm)] font-medium">
                Fixed event
              </legend>
              <label className="text-[length:var(--text-sm)] font-medium">
                Fixed event title
                <input
                  type="text"
                  value={fixedTitle}
                  onChange={(event) => setFixedTitle(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-[length:var(--text-sm)] font-medium">
                  Fixed event starts
                  <input
                    type="time"
                    value={fixedStart}
                    onChange={(event) => setFixedStart(event.target.value)}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  />
                </label>
                <label className="text-[length:var(--text-sm)] font-medium">
                  Fixed event ends
                  <input
                    type="time"
                    value={fixedEnd}
                    onChange={(event) => setFixedEnd(event.target.value)}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  />
                </label>
                <label className="text-[length:var(--text-sm)] font-medium">
                  Required departure time (optional)
                  <input
                    type="time"
                    value={fixedDeparture}
                    onChange={(event) => setFixedDeparture(event.target.value)}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-[length:var(--text-sm)] font-medium">
                  Fixed event source
                  <input
                    type="text"
                    value={fixedSource}
                    onChange={(event) => setFixedSource(event.target.value)}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  />
                </label>
                <label className="text-[length:var(--text-sm)] font-medium">
                  Sync state
                  <select
                    value={syncState}
                    onChange={(event) => setSyncState(parseSyncState(event.target.value))}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  >
                    <option value="manual">manual</option>
                    <option value="synced">synced</option>
                    <option value="stale">stale</option>
                    <option value="conflict">conflict</option>
                  </select>
                </label>
              </div>
            </fieldset>

            <fieldset className="grid gap-3 border-t border-[var(--color-border)] pt-4">
              <legend className="text-[length:var(--text-sm)] font-medium">
                Routine
              </legend>
              <label className="text-[length:var(--text-sm)] font-medium">
                Routine title
                <input
                  type="text"
                  value={routineTitle}
                  onChange={(event) => setRoutineTitle(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Recurrence
                <input
                  type="text"
                  value={routineRecurrence}
                  onChange={(event) => setRoutineRecurrence(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-[length:var(--text-sm)] font-medium">
                  Routine desired minutes
                  <input
                    type="number"
                    min="0"
                    value={routineDesiredMinutes}
                    onChange={(event) => setRoutineDesiredMinutes(Number(event.target.value))}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  />
                </label>
                <label className="text-[length:var(--text-sm)] font-medium">
                  Routine minimum minutes
                  <input
                    type="number"
                    min="0"
                    value={routineMinimumMinutes}
                    onChange={(event) => setRoutineMinimumMinutes(Number(event.target.value))}
                    className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                  />
                </label>
              </div>
              <label className="text-[length:var(--text-sm)] font-medium">
                Routine minimum version
                <input
                  type="text"
                  value={routineMinimumVersion}
                  onChange={(event) => setRoutineMinimumVersion(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-[length:var(--text-sm)] font-medium">
                Protected work title
                <input
                  type="text"
                  value={protectedWorkTitle}
                  onChange={(event) => setProtectedWorkTitle(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Protected work minutes
                <input
                  type="number"
                  min="0"
                  value={protectedWorkMinutes}
                  onChange={(event) => setProtectedWorkMinutes(Number(event.target.value))}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Optional work title
                <input
                  type="text"
                  value={optionalWorkTitle}
                  onChange={(event) => setOptionalWorkTitle(event.target.value)}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
              <label className="text-[length:var(--text-sm)] font-medium">
                Optional work minutes
                <input
                  type="number"
                  min="0"
                  value={optionalWorkMinutes}
                  onChange={(event) => setOptionalWorkMinutes(Number(event.target.value))}
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-[length:var(--text-sm)] font-medium">
              <input
                type="checkbox"
                checked={overcommitApproved}
                onChange={(event) => setOvercommitApproved(event.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              Approve overcommitment
            </label>
          </div>
        ) : null}
      </div>

      {eligibleOutcomes.length === 0 ? (
        <p className="mt-6 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          No Project has an executable next action right now, so there is
          nothing to propose. Capture a thought and turn it into a Project
          with a next action, then come back here.
        </p>
      ) : (
        <fieldset className="mt-6 flex flex-col gap-2">
          <legend className="text-[length:var(--text-sm)] font-medium">
            Main outcome
          </legend>
          {eligibleOutcomes.map((outcome) => (
            <label key={outcome.id} className={radioClass}>
              <input
                type="radio"
                name="today-outcome"
                value={outcome.id}
                checked={outcomeId === outcome.id}
                onChange={() => setOutcomeId(outcome.id)}
                className="accent-[var(--color-accent)]"
              />
              <span>
                <span className="font-medium">{outcome.name}</span>{' '}
                <span className="ml-2 text-[var(--color-text-muted)]">
                  {outcome.nextAction}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {error ? (
        <p role="alert" className="mt-6 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      {capacity && outcomeId ? (
        <button
          type="button"
          onClick={useManualFallback}
          disabled={proposing || accepting}
          className="mt-4 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
        >
          Use manual fallback
        </button>
      ) : null}

      {proposal ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Proposed — not yet your plan
          </p>
          <h3 className="mt-2 text-[length:var(--text-lg)] font-semibold">
            {proposal.mainProjectName}
          </h3>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            Current task: {proposal.currentTaskText}
          </p>

          <ul aria-label="Why this plan fits" className="mt-4 flex flex-col gap-2">
            {proposal.reasoning.split('\n').map((line) => (
              <li
                key={line}
                className="text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]"
              >
                {line}
              </li>
            ))}
          </ul>

          <ExplainablePlanCard proposal={proposal.proposal} />

          <PlanSequence
            planId={proposal.id}
            schedule={proposal.schedule}
            interactive={false}
            onChanged={async () => undefined}
          />

          {hasAcceptedPlan ? (
            <p className="mt-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              Your accepted plan stays unchanged until you accept.
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void cancel()}
              className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!proposalReady || accepting}
              onClick={() => void accept()}
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
            >
              {accepting ? 'Accepting…' : 'Accept plan'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
