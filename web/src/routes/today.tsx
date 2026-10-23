import { useEffect, useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { AppShell } from '../components/app-shell.tsx'
import {
  TodayBuildForm,
  capacityOption,
  CAPACITY_OPTIONS,
} from '../components/today-build-form.tsx'
import { PlanSequence, type PlanSchedule } from '../components/plan-sequence.tsx'
import {
  ExplainablePlanCard,
  type PlanProposalMetadata,
} from '../components/plan-explainability.tsx'
import {
  RecoveryTodayPanel,
  type RecoveryToday,
} from '../components/recovery-today.tsx'
import { trpcClient, queryClient, trpc } from '../main.tsx'
import { TrialStatusNotice, type CommercialView } from '../components/commercial.tsx'
import { AgentNativeToday } from '../components/agent-native-today.tsx'

type PlanView = {
  id: string
  date: string
  capacity: string
  status: string
  mainProjectId: string
  mainProjectName: string
  mainProjectPurpose: string
  currentTaskText: string
  reasoning: string
  revision: number
  createdAt: string
  schedule: PlanSchedule | null
  proposal: PlanProposalMetadata | null
  stale: boolean
}

type TodaySearch = { rebuild?: boolean }

type EligibleOutcome = { id: string; name: string; nextAction: string }
type PlanScheduleItem = PlanSchedule['items'][number]

const REPLAN_TRIGGERS = [
  { value: 'capacity_changed', label: 'My capacity changed' },
  { value: 'work_took_longer', label: 'Work took longer than expected' },
  { value: 'work_could_not_begin', label: 'Work could not begin as planned' },
  { value: 'interruption_occurred', label: 'An interruption occurred' },
  { value: 'new_obligation', label: 'A new obligation arrived' },
  { value: 'priority_changed', label: 'Priorities changed' },
  { value: 'dependency_changed', label: 'A dependency resolved or appeared' },
  { value: 'schedule_no_longer_fits', label: 'The remaining schedule no longer fits' },
] as const

function movableWorkItems(schedule: PlanSchedule | null): readonly PlanScheduleItem[] {
  return (
    schedule?.items.filter(
      (item) => item.kind !== 'fixed_event' && item.kind !== 'buffer',
    ) ?? []
  )
}

function moveId(
  ids: readonly string[],
  id: string,
  direction: 'up' | 'down',
): readonly string[] {
  const index = ids.indexOf(id)
  if (index < 0) return ids
  const target = direction === 'up' ? index - 1 : index + 1
  if (target < 0 || target >= ids.length) return ids
  const next = [...ids]
  const current = next[index]
  const replacement = next[target]
  if (!current || !replacement) return ids
  next[index] = replacement
  next[target] = current
  return next
}

export const Route = createFileRoute('/today')({
  validateSearch: (search: Record<string, unknown>): TodaySearch => ({
    rebuild:
      search.rebuild === true ||
      search.rebuild === '1' ||
      search.rebuild === 'true'
        ? true
        : undefined,
  }),
  loader: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (!user) throw redirect({ to: '/signin' })

    const date = new Date().toLocaleDateString('en-CA')

    const [inboxCount, plan, acceptedPlan, eligibleOutcomes, recovery, commercial] =
      await Promise.all([
        queryClient.fetchQuery(
          trpc.captures.countInboxCaptures.queryOptions(),
        ),
        queryClient.fetchQuery(
          trpc.plans.getTodayPlan.queryOptions({ date }),
        ),
        queryClient.fetchQuery(
          trpc.plans.getAcceptedPlanForDate.queryOptions({ date }),
        ),
        queryClient.fetchQuery(
          trpc.plans.listEligibleOutcomes.queryOptions(),
        ),
        queryClient.fetchQuery(
          trpc.plans.getRecoveryToday.queryOptions({ date }),
        ),
        queryClient.fetchQuery(trpc.commercial.getEntitlement.queryOptions()),
      ])

    return {
      user,
      inboxCount,
      date,
      dateLabel: new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
      plan: plan as PlanView | null,
      acceptedPlan: acceptedPlan as PlanView | null,
      eligibleOutcomes: eligibleOutcomes as Array<EligibleOutcome>,
      recovery: recovery as RecoveryToday,
      commercial: commercial as CommercialView,
    }
  },
  component: TodayPage,
  pendingComponent: TodayPending,
})

function TodayPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading Today…
      </p>
    </div>
  )
}

function TodayPage() {
  const { user, inboxCount, dateLabel, plan, acceptedPlan } = Route.useLoaderData()

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <AgentNativeToday
        dateLabel={dateLabel}
        inboxCount={inboxCount}
        plan={plan}
        acceptedPlan={acceptedPlan}
      />
    </AppShell>
  )
}

export function LegacyTodayPage() {
  const {
    user,
    inboxCount,
    date,
    dateLabel,
    plan,
    acceptedPlan,
    eligibleOutcomes,
    recovery,
    commercial,
  } = Route.useLoaderData()
  const { rebuild: rebuildFromNotification } = Route.useSearch()
  const [building, setBuilding] = useState(false)
  const [rebuilding, setRebuilding] = useState(Boolean(rebuildFromNotification))
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    if (rebuildFromNotification) setRebuilding(true)
  }, [rebuildFromNotification])

  const hasAccepted = plan?.status === 'accepted'
  const hasProposal = plan?.status === 'proposed'
  const hasAcceptedAndProposal = hasProposal && acceptedPlan !== null

  return (
    <AppShell email={user.email} inboxCount={inboxCount} announcement={announcement}>
      <h1 className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
        {dateLabel}
      </h1>
      <TrialStatusNotice entitlement={commercial} />

      {building ? (
        <TodayBuildForm
          date={date}
          eligibleOutcomes={eligibleOutcomes}
          initialCapacity={
            hasAccepted ? capacityOption(plan.capacity).value : null
          }
          hasAcceptedPlan={hasAccepted}
          onStatus={setAnnouncement}
          onDone={() => setBuilding(false)}
        />
      ) : rebuilding && (acceptedPlan ?? plan) ? (
        <ReplanFlow
          date={date}
          acceptedPlan={acceptedPlan ?? plan!}
          eligibleOutcomes={eligibleOutcomes}
          onStatus={setAnnouncement}
          onDone={() => setRebuilding(false)}
        />
      ) : hasAcceptedAndProposal ? (
        <ReplanReview
          plan={plan}
          acceptedPlan={acceptedPlan}
          onStatus={setAnnouncement}
        />
      ) : hasProposal ? (
        <ProposalReview plan={plan} hasAcceptedPlan={false} onStatus={setAnnouncement} />
      ) : recovery.isRecovery ? (
        <RecoveryTodayPanel date={date} recovery={recovery} />
      ) : hasAccepted ? (
        <AcceptedPlanView
          plan={plan}
          onStatus={setAnnouncement}
          onChangeCapacity={() => {
            setAnnouncement('Build today is open. Choose capacity and review the proposal before accepting.')
            setBuilding(true)
          }}
          onRebuild={() => {
            setAnnouncement('Revision flow is open. The accepted plan is unchanged until you accept a revision.')
            setRebuilding(true)
          }}
        />
      ) : (
        <UnplannedState
          inboxCount={inboxCount}
          onBuildToday={() => {
            setAnnouncement('Build today is open. Choose capacity and review the proposal before accepting.')
            setBuilding(true)
          }}
        />
      )}
    </AppShell>
  )
}

function UnplannedState({
  inboxCount,
  onBuildToday,
}: {
  inboxCount: number
  onBuildToday: () => void
}) {
  return (
    <section className="mt-6 max-w-[640px]">
      <h2 className="text-[length:var(--text-2xl)] font-semibold tracking-tight">
        Nothing planned yet
      </h2>
      <p className="mt-4 text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        Today reduces everything you could do down to what actually matters
        now. Build a plan for one Main outcome and the next step that moves
        it.
      </p>

      {inboxCount > 0 ? (
        <p className="mt-6 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          You have{' '}
          <Link to="/inbox" className="underline">
            {inboxCount} unprocessed {inboxCount === 1 ? 'thought' : 'thoughts'}{' '}
            in your Inbox
          </Link>
          .
        </p>
      ) : null}

      <button
        type="button"
        onClick={onBuildToday}
        className="mt-6 min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
      >
        Build today
      </button>
    </section>
  )
}

function AcceptedPlanView({
  plan,
  onChangeCapacity,
  onRebuild,
  onStatus,
}: {
  plan: PlanView
  onChangeCapacity: () => void
  onRebuild: () => void
  onStatus: (message: string) => void
}) {
  const option = capacityOption(plan.capacity)
  const router = useRouter()
  const [undoing, setUndoing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function undoLastAcceptedChange() {
    setUndoing(true)
    setError(null)
    try {
      await trpcClient.plans.undoLastAcceptedPlan.mutate({
        date: plan.date,
        acceptedPlanId: plan.id,
        expectedRevision: plan.revision,
      })
      await router.invalidate()
      onStatus('Previous accepted Today plan restored.')
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not undo the last accepted change. Nothing was changed.',
      )
    } finally {
      setUndoing(false)
    }
  }

  return (
    <section aria-label="Today's plan" className="mt-6 max-w-[640px] pb-32 md:pb-0">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        Accepted plan · {option.label} capacity — {option.detail}.
      </p>

      <h2 className="mt-3 text-[length:var(--text-2xl)] font-semibold tracking-tight">
        {plan.mainProjectName}
      </h2>
      <p className="mt-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        {plan.mainProjectPurpose}
      </p>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Current task
        </p>
        <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
          {plan.currentTaskText}
        </p>
      </div>

      <PlanSequence
        planId={plan.id}
        schedule={plan.schedule}
        interactive={true}
        onChanged={async () => {
          await router.invalidate()
        }}
      />

      {error ? (
        <p
          role="alert"
          className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Link
          to="/focus"
          className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Start Focus
        </Link>
        <button
          type="button"
          onClick={onRebuild}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
        >
          Rebuild
        </button>
        <button
          type="button"
          onClick={onChangeCapacity}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
        >
          Change capacity
        </button>
        <button
          type="button"
          onClick={() => void undoLastAcceptedChange()}
          disabled={undoing}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
        >
          {undoing ? 'Undoing...' : 'Undo last accepted change'}
        </button>
      </div>
    </section>
  )
}

function ReplanFlow({
  date,
  acceptedPlan,
  eligibleOutcomes,
  onStatus,
  onDone,
}: {
  date: string
  acceptedPlan: PlanView
  eligibleOutcomes: Array<EligibleOutcome>
  onStatus: (message: string) => void
  onDone: () => void
}) {
  const router = useRouter()
  const [trigger, setTrigger] = useState<string | null>(null)
  const [triggerReason, setTriggerReason] = useState('')
  const [capacity, setCapacity] = useState<string>(acceptedPlan.capacity)
  const [mainProjectId, setMainProjectId] = useState<string>(
    acceptedPlan.mainProjectId,
  )
  const [keepMain, setKeepMain] = useState(true)
  const [reducedTask, setReducedTask] = useState('')
  const workItems = movableWorkItems(acceptedPlan.schedule)
  const [protectedItemIds, setProtectedItemIds] = useState<readonly string[]>([])
  const [excludedItemIds, setExcludedItemIds] = useState<readonly string[]>([])
  const [orderedItemIds, setOrderedItemIds] = useState<readonly string[]>(
    workItems.map((item) => item.id),
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit = trigger !== null && triggerReason.trim().length > 0
  const orderChanged =
    orderedItemIds.length === workItems.length &&
    orderedItemIds.some((id, index) => id !== workItems[index]?.id)

  async function propose() {
    if (!canSubmit) return
    setSubmitting(true)
    setError(null)
    try {
      const overrides: {
        keepMainOutcome?: boolean
        newMainProjectId?: string
        reducedTaskText?: string
        newCapacity?: string
        protectedScheduleItemIds?: string[]
        excludeScheduleItemIds?: string[]
        orderedScheduleItemIds?: string[]
      } = {}

      if (keepMain) {
        overrides.keepMainOutcome = true
      }
      if (!keepMain && mainProjectId !== acceptedPlan.mainProjectId) {
        overrides.newMainProjectId = mainProjectId
      }
      if (reducedTask.trim().length > 0) {
        overrides.reducedTaskText = reducedTask.trim()
      }
      if (capacity !== acceptedPlan.capacity) {
        overrides.newCapacity = capacity
      }
      if (protectedItemIds.length > 0) {
        overrides.protectedScheduleItemIds = [...protectedItemIds]
      }
      if (excludedItemIds.length > 0) {
        overrides.excludeScheduleItemIds = [...excludedItemIds]
      }
      if (orderChanged) {
        overrides.orderedScheduleItemIds = [...orderedItemIds]
      }

      await trpcClient.plans.proposeReplan.mutate({
        date,
        acceptedPlanId: acceptedPlan.id,
        trigger,
        triggerReason: triggerReason.trim(),
        overrides,
      })
      await router.invalidate()
      onStatus('Replanned proposal is ready. The accepted plan is unchanged until you accept it.')
      onDone()
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not prepare the replan. Nothing was changed — try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const radioClass =
    'trekie-choice flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]'

  return (
    <section aria-label="Rebuild plan" className="mt-6 max-w-[640px]">
      <h2 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
        Rebuild plan
      </h2>
      <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Your accepted plan stays unchanged until you accept the revised version.
      </p>

      <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Current accepted plan
        </p>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {capacityOption(acceptedPlan.capacity).label} capacity ·{' '}
          {acceptedPlan.mainProjectName} · {acceptedPlan.currentTaskText}
        </p>
      </div>

      <fieldset className="mt-6 flex flex-col gap-2">
        <legend className="text-[length:var(--text-sm)] font-medium">
          Why does the plan need rebuilding?
        </legend>
        {REPLAN_TRIGGERS.map((t) => (
          <label key={t.value} className={radioClass}>
            <input
              type="radio"
              name="replan-trigger"
              value={t.value}
              checked={trigger === t.value}
              onChange={() => setTrigger(t.value)}
              className="accent-[var(--color-accent)]"
            />
            <span className="font-medium">{t.label}</span>
          </label>
        ))}
      </fieldset>

      {trigger ? (
        <div className="mt-4">
          <label htmlFor="replan-trigger-reason" className="text-[length:var(--text-sm)] font-medium">
            What specifically changed?
          </label>
          <input
            id="replan-trigger-reason"
            type="text"
            value={triggerReason}
            onChange={(e) => setTriggerReason(e.target.value)}
            placeholder="e.g. I have a meeting that takes 2 hours"
            className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-sm)]"
          />
        </div>
      ) : null}

      {trigger ? (
        <>
          <fieldset className="mt-6 flex flex-col gap-2">
            <legend className="text-[length:var(--text-sm)] font-medium">
              Capacity
            </legend>
            {CAPACITY_OPTIONS.map((option) => (
              <label key={option.value} className={radioClass}>
                <input
                  type="radio"
                  name="replan-capacity"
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

          <div className="mt-4">
            <label className="flex items-center gap-2 text-[length:var(--text-sm)] font-medium">
              <input
                type="checkbox"
                checked={keepMain}
                onChange={(e) => {
                  setKeepMain(e.target.checked)
                  if (e.target.checked) {
                    setMainProjectId(acceptedPlan.mainProjectId)
                  }
                }}
                className="accent-[var(--color-accent)]"
              />
              Keep Main outcome ({acceptedPlan.mainProjectName})
            </label>
          </div>

          {!keepMain && eligibleOutcomes.length > 1 ? (
            <fieldset className="mt-4 flex flex-col gap-2">
              <legend className="text-[length:var(--text-sm)] font-medium">
                Replace with
              </legend>
              {eligibleOutcomes
                .filter((o) => o.id !== acceptedPlan.mainProjectId)
                .map((outcome) => (
                  <label key={outcome.id} className={radioClass}>
                    <input
                      type="radio"
                      name="replan-outcome"
                      value={outcome.id}
                      checked={mainProjectId === outcome.id}
                      onChange={() => setMainProjectId(outcome.id)}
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
          ) : null}

          <div className="mt-4">
            <label
              htmlFor="replan-reduced-task"
              className="text-[length:var(--text-sm)] font-medium"
            >
              Narrow the current task (optional)
            </label>
            <input
              id="replan-reduced-task"
              type="text"
              value={reducedTask}
              onChange={(e) => setReducedTask(e.target.value)}
              placeholder={acceptedPlan.currentTaskText}
              className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-sm)]"
            />
          </div>

          {workItems.length > 0 ? (
            <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <p className="text-[length:var(--text-sm)] font-medium">
                Work overrides
              </p>
              <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                Protect, exclude, or reorder work before this becomes a proposal.
              </p>

              <fieldset className="mt-4 grid gap-2">
                <legend className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                  Protect work
                </legend>
                {workItems.map((item) => (
                  <label
                    key={`protect-${item.id}`}
                    className="flex min-h-[44px] items-center gap-2 text-[length:var(--text-sm)]"
                  >
                    <input
                      type="checkbox"
                      checked={protectedItemIds.includes(item.id)}
                      onChange={(event) =>
                        setProtectedItemIds((current) =>
                          event.target.checked
                            ? [...current, item.id]
                            : current.filter((id) => id !== item.id),
                        )
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    {item.title}
                  </label>
                ))}
              </fieldset>

              <fieldset className="mt-4 grid gap-2">
                <legend className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                  Exclude work
                </legend>
                {workItems.map((item) => (
                  <label
                    key={`exclude-${item.id}`}
                    className="flex min-h-[44px] items-center gap-2 text-[length:var(--text-sm)]"
                  >
                    <input
                      type="checkbox"
                      checked={excludedItemIds.includes(item.id)}
                      onChange={(event) =>
                        setExcludedItemIds((current) =>
                          event.target.checked
                            ? [...current, item.id]
                            : current.filter((id) => id !== item.id),
                        )
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    {item.title}
                  </label>
                ))}
              </fieldset>

              <div className="mt-4">
                <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                  Work order
                </p>
                <ol className="mt-2 grid gap-2">
                  {orderedItemIds.map((id, index) => {
                    const item = workItems.find((candidate) => candidate.id === id)
                    if (!item) return null
                    return (
                      <li
                        key={id}
                        className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-sm)]"
                      >
                        <span>{item.title}</span>
                        <span className="flex gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() =>
                              setOrderedItemIds((current) =>
                                moveId(current, id, 'up'),
                              )
                            }
                            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 text-[length:var(--text-xs)] disabled:opacity-50"
                          >
                            Earlier
                          </button>
                          <button
                            type="button"
                            disabled={index === orderedItemIds.length - 1}
                            onClick={() =>
                              setOrderedItemIds((current) =>
                                moveId(current, id, 'down'),
                              )
                            }
                            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 text-[length:var(--text-xs)] disabled:opacity-50"
                          >
                            Later
                          </button>
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            onStatus('Rebuild cancelled. The accepted Today plan is unchanged.')
            onDone()
          }}
          disabled={submitting}
          className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!canSubmit || submitting}
          onClick={() => void propose()}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          {submitting ? 'Proposing…' : 'Propose revision'}
        </button>
      </div>
    </section>
  )
}

function ReplanReview({
  plan,
  acceptedPlan,
  onStatus,
}: {
  plan: PlanView
  acceptedPlan: PlanView
  onStatus: (message: string) => void
}) {
  const router = useRouter()
  const [accepting, setAccepting] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const proposedOption = capacityOption(plan.capacity)
  const acceptedOption = capacityOption(acceptedPlan.capacity)
  const isStale =
    plan.stale ||
    plan.proposal?.basedOn !== null &&
    plan.proposal?.basedOn !== undefined &&
    (plan.proposal.basedOn.acceptedPlanId !== acceptedPlan.id ||
      plan.proposal.basedOn.acceptedPlanRevision !== acceptedPlan.revision)

  async function accept() {
    if (isStale) return
    setAccepting(true)
    setError(null)
    try {
      await trpcClient.plans.acceptTodayPlan.mutate({
        planId: plan.id,
        expectedRevision: plan.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      await router.invalidate()
      onStatus('Today plan accepted. The revised plan is now current.')
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not accept the changes. Nothing was changed — try again.',
      )
    } finally {
      setAccepting(false)
    }
  }

  async function keepPrevious() {
    setDiscarding(true)
    setError(null)
    try {
      await trpcClient.plans.discardTodayProposal.mutate({ planId: plan.id })
      await router.invalidate()
      onStatus('Replan discarded. The accepted Today plan is unchanged.')
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not discard the proposal. Nothing was changed — try again.',
      )
    } finally {
      setDiscarding(false)
    }
  }

  const capacityChanged = acceptedPlan.capacity !== plan.capacity
  const outcomeChanged = acceptedPlan.mainProjectId !== plan.mainProjectId
  const taskChanged = acceptedPlan.currentTaskText !== plan.currentTaskText

  return (
    <section aria-label="Replanned proposal" className="mt-6 max-w-[640px]">
      <h2 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
        Proposed revision
      </h2>
      <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Your accepted plan stays unchanged until you accept.
      </p>

      <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          What changed
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {capacityChanged ? (
            <li className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              Capacity: {acceptedOption.label} → {proposedOption.label}
            </li>
          ) : null}
          {outcomeChanged ? (
            <li className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              Main outcome: {acceptedPlan.mainProjectName} →{' '}
              {plan.mainProjectName}
            </li>
          ) : null}
          {taskChanged ? (
            <li className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              Current task: {acceptedPlan.currentTaskText} →{' '}
              {plan.currentTaskText}
            </li>
          ) : null}
          {!capacityChanged && !outcomeChanged && !taskChanged ? (
            <li className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              No visible changes
            </li>
          ) : null}
        </ul>
      </div>

      <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Before / after
        </p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Accepted
            </p>
            <p className="mt-1 text-[length:var(--text-sm)]">
              {acceptedOption.label} capacity
            </p>
            <p className="mt-1 text-[length:var(--text-sm)]">
              {acceptedPlan.mainProjectName}
            </p>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              {acceptedPlan.currentTaskText}
            </p>
          </div>
          <div>
            <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Proposed
            </p>
            <p className="mt-1 text-[length:var(--text-sm)]">
              {proposedOption.label} capacity
            </p>
            <p className="mt-1 text-[length:var(--text-sm)]">
              {plan.mainProjectName}
            </p>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              {plan.currentTaskText}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Reason
        </p>
        <ul
          aria-label="Why this plan fits"
          className="mt-2 flex flex-col gap-2"
        >
          {plan.reasoning.split('\n').map((line) => (
            <li
              key={line}
              className="text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]"
            >
              {line}
            </li>
          ))}
        </ul>
      </div>

      <ExplainablePlanCard proposal={plan.proposal} />

      <PlanSequence
        planId={plan.id}
        schedule={plan.schedule}
        interactive={false}
        onChanged={async () => undefined}
      />

      {error ? (
        <p
          role="alert"
          className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]"
        >
          {error}
        </p>
      ) : null}

      {isStale ? (
        <p
          role="alert"
          className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-critical)]"
        >
          Inputs changed. Recalculate this proposal before accepting.
        </p>
      ) : null}

      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void keepPrevious()}
          disabled={accepting || discarding}
          className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
        >
          Keep previous plan
        </button>
        <button
          type="button"
          onClick={() => void accept()}
          disabled={isStale || accepting || discarding}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          {accepting ? 'Accepting…' : 'Accept changes'}
        </button>
      </div>
    </section>
  )
}

function ProposalReview({
  plan,
  hasAcceptedPlan,
  onStatus,
}: {
  plan: PlanView
  hasAcceptedPlan: boolean
  onStatus: (message: string) => void
}) {
  const router = useRouter()
  const [accepting, setAccepting] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const option = capacityOption(plan.capacity)

  async function accept() {
    setAccepting(true)
    setError(null)
    try {
      await trpcClient.plans.acceptTodayPlan.mutate({
        planId: plan.id,
        expectedRevision: plan.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      await router.invalidate()
      onStatus('Today plan accepted. The accepted plan is now current.')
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

  async function discard() {
    setDiscarding(true)
    setError(null)
    try {
      await trpcClient.plans.discardTodayProposal.mutate({ planId: plan.id })
      await router.invalidate()
      onStatus('Proposal discarded. The accepted Today plan is unchanged.')
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not discard the proposal. Nothing was changed — try again.',
      )
    } finally {
      setDiscarding(false)
    }
  }

  return (
    <section aria-label="Proposed plan" className="mt-6 max-w-[640px]">
      <h2 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
        Proposed plan
      </h2>
      <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        {hasAcceptedPlan
          ? 'Your accepted plan stays unchanged until you accept.'
          : 'This proposal is not your plan yet — accepting it makes it your plan for today.'}
      </p>

      <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Proposed — not yet your plan
        </p>
        <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          {option.label} capacity
        </p>
        <h3 className="mt-1 text-[length:var(--text-lg)] font-semibold">
          {plan.mainProjectName}
        </h3>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Current task: {plan.currentTaskText}
        </p>

        <ul aria-label="Why this plan fits" className="mt-4 flex flex-col gap-2">
          {plan.reasoning.split('\n').map((line) => (
            <li
              key={line}
              className="text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]"
            >
              {line}
            </li>
          ))}
        </ul>
      </div>

      <ExplainablePlanCard proposal={plan.proposal} />

      <PlanSequence
        planId={plan.id}
        schedule={plan.schedule}
        interactive={false}
        onChanged={async () => undefined}
      />

      {error ? (
        <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void discard()}
          disabled={accepting || discarding}
          className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
        >
          Discard
        </button>
        <button
          type="button"
          onClick={() => void accept()}
          disabled={accepting || discarding}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          {accepting ? 'Accepting…' : 'Accept plan'}
        </button>
      </div>
    </section>
  )
}
