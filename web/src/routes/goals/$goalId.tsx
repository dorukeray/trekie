import { useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { ProgressSummary, ProjectEvidenceList } from '../../components/hierarchy-display.tsx'
import type { GoalView, GoalStatus } from '../../components/hierarchy-types.ts'
import { STATUS_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc, trpcClient } from '../../main.tsx'

export const Route = createFileRoute('/goals/$goalId')({
  loader: async ({ params }) => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [goal, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.goalsAreas.getGoal.queryOptions(params.goalId)),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, goal, inboxCount }
  },
  component: GoalPage,
  pendingComponent: GoalPending,
})

function GoalPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading the Goal…</p>
    </div>
  )
}

function GoalLifecycle({ goal }: { goal: GoalView }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function setStatus(status: GoalStatus) {
    setBusy(true)
    setError(null)
    try {
      await trpcClient.goalsAreas.setGoalStatus.mutate({
        goalId: goal.id,
        status,
        expectedGoalRevision: goal.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['goalsAreas']] })
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Goal could not be updated. Reload and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Goal lifecycle" className="mt-8 border-t border-[var(--color-border)] pt-5">
      <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Lifecycle</h2>
      <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Pausing or closing this Goal changes its context status only; linked Projects keep their own commitments.
      </p>
      {error ? <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">{error}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {goal.status === 'active' ? (
          <>
            <button type="button" disabled={busy} onClick={() => void setStatus('paused')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Pause Goal</button>
            <button type="button" disabled={busy} onClick={() => void setStatus('achieved')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Mark Goal achieved</button>
            <button type="button" disabled={busy} onClick={() => void setStatus('abandoned')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Abandon Goal</button>
          </>
        ) : goal.status === 'paused' ? (
          <button type="button" disabled={busy} onClick={() => void setStatus('active')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Resume Goal</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void setStatus('active')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Reactivate Goal</button>
        )}
      </div>
    </section>
  )
}

function GoalPage() {
  const { user, goal, inboxCount } = Route.useLoaderData()

  if (!goal) {
    return (
      <AppShell email={user.email} inboxCount={inboxCount}>
        <p className="text-[length:var(--text-base)] text-[var(--color-text-secondary)]">This Goal could not be found.</p>
      </AppShell>
    )
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <nav aria-label="Breadcrumb">
        <Link to="/goals" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Goals</Link>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{goal.desiredResult}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">{goal.desiredResult}</h1>
        <span className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{STATUS_LABELS[goal.status] ?? goal.status}</span>
      </div>

      <section aria-label="Goal definition" className="mt-8 grid gap-5 md:grid-cols-2">
        <Definition label="Desired result" value={goal.desiredResult} />
        <Definition label="Why it matters" value={goal.reason} />
        <Definition label="Time horizon" value={goal.timeHorizon} />
        <Definition label="Success criteria" value={goal.successCriteria} />
        <div>
          <h2 className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Area</h2>
          {goal.areaId && goal.areaName ? (
            <Link to="/areas/$areaId" params={{ areaId: goal.areaId }} className="mt-1 inline-block text-[length:var(--text-sm)] text-[var(--color-accent)] underline">{goal.areaName}</Link>
          ) : (
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No Area relation.</p>
          )}
        </div>
      </section>

      <section aria-label="Goal progress" className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Derived Project evidence</h2>
        <div className="mt-2"><ProgressSummary progress={goal.progress} /></div>
        <div className="mt-4"><ProjectEvidenceList projects={goal.projects} /></div>
      </section>

      <GoalLifecycle goal={goal} />
    </AppShell>
  )
}

function Definition({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <h2 className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">{label}</h2>
      <p className="mt-1 whitespace-pre-wrap text-[length:var(--text-base)] leading-[var(--leading-reading)]">{value}</p>
    </div>
  )
}
