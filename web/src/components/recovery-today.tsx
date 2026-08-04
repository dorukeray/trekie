import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { CAPACITY_OPTIONS, type TodayCapacity } from './today-build-form.tsx'
import { queryClient, trpcClient } from '../main.tsx'

type RecoveryProgress = {
  readonly result: string
  readonly progressSummary: string
  readonly remainingIssue: string | null
  readonly nextAction: string | null
  readonly restartSummary: string | null
  readonly closedAt: string
}

export type RecoveryProject = {
  readonly id: string
  readonly name: string
  readonly status: string
  readonly statusReason: string | null
  readonly lastTouchedAt: string
  readonly nextAction: string | null
  readonly hasValidNextAction: boolean
  readonly recommendation: 'continue' | 'reduce' | 'decide'
  readonly lastProgress: RecoveryProgress | null
  readonly openDecisions: ReadonlyArray<{
    readonly id: string
    readonly text: string
    readonly whyItMatters: string
  }>
}

export type RecoveryToday = {
  readonly date: string
  readonly isRecovery: boolean
  readonly title: string
  readonly description: string
  readonly planDescription: string
  readonly lastMeaningfulProgress: (RecoveryProgress & {
    readonly projectId: string
    readonly projectName: string
  }) | null
  readonly changedConstraints: readonly string[]
  readonly decisionProjects: ReadonlyArray<{
    readonly projectId: string
    readonly projectName: string
    readonly questionId: string
    readonly text: string
    readonly whyItMatters: string
  }>
  readonly projects: ReadonlyArray<RecoveryProject>
  readonly recommendedProject: RecoveryProject | null
}

function statusLabel(status: string) {
  return status.replaceAll('_', ' ')
}

export function RecoveryTodayPanel({
  date,
  recovery,
}: {
  date: string
  recovery: RecoveryToday
}) {
  const router = useRouter()
  const [capacity, setCapacity] = useState<TodayCapacity>('reduced')
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState(() =>
    Object.fromEntries(
      recovery.projects.map((project) => [
        project.id,
        {
          nextAction: project.nextAction ?? '',
          reason: project.statusReason ?? 'Current constraints need a pause.',
          summary: 'This Project is no longer the right commitment for now.',
        },
      ]),
    ),
  )

  function updateDraft(
    projectId: string,
    field: 'nextAction' | 'reason' | 'summary',
    value: string,
  ) {
    setDrafts((current) => ({
      ...current,
      [projectId]: { ...current[projectId], [field]: value },
    }))
  }

  async function apply(
    project: RecoveryProject,
    action: 'continue' | 'pause' | 'reduce' | 'end',
  ) {
    const draft = drafts[project.id]
    setBusyProjectId(project.id)
    setError(null)
    try {
      await trpcClient.plans.applyRecoveryDecision.mutate({
        projectId: project.id,
        action,
        nextAction: action === 'reduce' || action === 'continue' ? draft.nextAction : undefined,
        reason: action === 'pause' ? draft.reason : undefined,
        summary: action === 'end' ? draft.summary : undefined,
      })
      await router.invalidate()
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not update this Project. Nothing was changed — try again.',
      )
    } finally {
      setBusyProjectId(null)
    }
  }

  async function startSmallAction() {
    const project = recovery.recommendedProject
    if (!project?.nextAction) return
    setBusyProjectId(project.id)
    setError(null)
    try {
      await trpcClient.plans.applyRecoveryDecision.mutate({
        projectId: project.id,
        action: 'continue',
      })
      const proposal = await trpcClient.plans.proposeTodayPlan.mutate({
        date,
        capacity,
        mainProjectId: project.id,
      })
      await trpcClient.plans.acceptTodayPlan.mutate({
        planId: proposal.id,
        expectedRevision: proposal.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['focus']] })
      await queryClient.invalidateQueries({ queryKey: [['plans']] })
      window.location.assign('/focus')
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not prepare the small plan. Nothing was changed — try again.',
      )
    } finally {
      setBusyProjectId(null)
    }
  }

  return (
    <section aria-label="Recovery Today" className="mt-6 max-w-[760px]">
      <h2 className="text-[length:var(--text-2xl)] font-semibold tracking-tight">
        {recovery.title}
      </h2>
      <p className="mt-3 max-w-[640px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        {recovery.description}
      </p>

      {recovery.lastMeaningfulProgress ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Last meaningful progress · {recovery.lastMeaningfulProgress.projectName}
          </p>
          <p className="mt-2 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
            {recovery.lastMeaningfulProgress.progressSummary}
          </p>
          {recovery.lastMeaningfulProgress.remainingIssue ? (
            <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              Still open: {recovery.lastMeaningfulProgress.remainingIssue}
            </p>
          ) : null}
        </div>
      ) : null}

      {recovery.changedConstraints.length > 0 ? (
        <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <h3 className="font-medium">Current constraints</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {recovery.changedConstraints.map((constraint) => (
              <li key={constraint}>{constraint}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {recovery.decisionProjects.length > 0 ? (
        <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <h3 className="font-medium">Projects needing a Decision</h3>
          <ul className="mt-2 space-y-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {recovery.decisionProjects.map((decision) => (
              <li key={decision.questionId}>
                <span className="font-medium text-[var(--color-text-primary)]">
                  {decision.projectName}:
                </span>{' '}
                {decision.text}
                <span className="block text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  Matters because: {decision.whyItMatters}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {recovery.recommendedProject ? (
        <div className="mt-6 rounded-[var(--radius-card)] border-2 border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-5">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            One small executable action
          </p>
          <h3 className="mt-1 text-[length:var(--text-xl)] font-semibold">
            {recovery.recommendedProject.name}
          </h3>
          <p className="mt-2 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
            {recovery.recommendedProject.nextAction}
          </p>

          <fieldset className="mt-5">
            <legend className="text-[length:var(--text-sm)] font-medium">
              Capacity for today
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CAPACITY_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)] has-[:checked]:border-[var(--color-accent)]"
                >
                  <input
                    type="radio"
                    name="recovery-capacity"
                    value={option.value}
                    checked={capacity === option.value}
                    onChange={() => setCapacity(option.value)}
                    className="accent-[var(--color-accent)]"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {recovery.planDescription}
          </p>
          <button
            type="button"
            onClick={() => void startSmallAction()}
            disabled={busyProjectId !== null}
            className="mt-4 min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            {busyProjectId === recovery.recommendedProject.id
              ? 'Preparing…'
              : 'Start this action in Focus'}
          </button>
        </div>
      ) : (
        <p className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          No Project has a valid next action yet. Reduce one Project to a concrete action below.
        </p>
      )}

      <div className="mt-8">
        <h3 className="text-[length:var(--text-xl)] font-semibold">Review Projects</h3>
        <ul className="mt-4 space-y-4">
          {recovery.projects.map((project) => {
            const draft = drafts[project.id]
            const busy = busyProjectId === project.id
            return (
              <li
                key={project.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-medium">{project.name}</h4>
                  <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {statusLabel(project.status)}
                  </span>
                </div>
                {project.lastProgress ? (
                  <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                    Recent: {project.lastProgress.progressSummary}
                  </p>
                ) : null}
                {project.nextAction ? (
                  <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                    Next action: {project.nextAction}
                  </p>
                ) : null}

                <label className="mt-4 flex flex-col gap-1 text-[length:var(--text-sm)]">
                  <span className="font-medium">Smaller next action</span>
                  <input
                    value={draft.nextAction}
                    onChange={(event) => updateDraft(project.id, 'nextAction', event.target.value)}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  />
                </label>
                <div className="mt-4 flex flex-wrap gap-2">
                  {project.hasValidNextAction ? (
                    <button
                      type="button"
                      onClick={() => void apply(project, 'continue')}
                      disabled={busyProjectId !== null}
                      className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-60"
                    >
                      {busy ? 'Updating…' : 'Continue'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void apply(project, 'reduce')}
                    disabled={busyProjectId !== null || draft.nextAction.trim().length === 0}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium disabled:opacity-60"
                  >
                    Reduce to this action
                  </button>
                  <button
                    type="button"
                    onClick={() => void apply(project, 'pause')}
                    disabled={busyProjectId !== null || draft.reason.trim().length === 0}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] disabled:opacity-60"
                  >
                    Pause
                  </button>
                </div>
                <label className="mt-4 flex flex-col gap-1 text-[length:var(--text-sm)]">
                  <span className="font-medium">Pause reason</span>
                  <input
                    value={draft.reason}
                    onChange={(event) => updateDraft(project.id, 'reason', event.target.value)}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  />
                </label>
                <label className="mt-4 flex flex-col gap-1 text-[length:var(--text-sm)]">
                  <span className="font-medium">End summary</span>
                  <input
                    value={draft.summary}
                    onChange={(event) => updateDraft(project.id, 'summary', event.target.value)}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void apply(project, 'end')}
                  disabled={busyProjectId !== null || draft.summary.trim().length === 0}
                  className="mt-3 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] disabled:opacity-60"
                >
                  End Project
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {error ? (
        <p role="alert" className="mt-5 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
    </section>
  )
}
