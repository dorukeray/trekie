import { useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { GoalForm } from '../../components/hierarchy-forms.tsx'
import { ProgressSummary } from '../../components/hierarchy-display.tsx'
import { STATUS_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc } from '../../main.tsx'

export const Route = createFileRoute('/goals/')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [goals, areas, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.goalsAreas.listGoals.queryOptions()),
      queryClient.fetchQuery(trpc.goalsAreas.listAreas.queryOptions()),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, goals, areas, inboxCount }
  },
  component: GoalsPage,
  pendingComponent: GoalsPending,
})

function GoalsPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading Goals…</p>
    </div>
  )
}

function GoalsPage() {
  const { user, goals, areas, inboxCount } = Route.useLoaderData()
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)

  async function refreshAfterCreate() {
    setShowForm(false)
    await queryClient.invalidateQueries({ queryKey: [['goalsAreas']] })
    await router.invalidate()
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">Goals</h1>
          <p className="mt-2 max-w-[720px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
            Desired results are inspectable context. Projects and their evidence do the executable work.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((open) => !open)}
          className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          {showForm ? 'Close Goal form' : 'New Goal'}
        </button>
      </div>

      {showForm ? (
        <section aria-label="New Goal" className="mt-6">
          <GoalForm areas={areas} onSaved={refreshAfterCreate} onCancel={() => setShowForm(false)} />
        </section>
      ) : null}

      {goals.length === 0 ? (
        <p className="mt-6 max-w-[680px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          No Goals yet. Create a desired result, then link the Projects that advance it.
        </p>
      ) : (
        <ul aria-label="Your Goals" className="mt-6 flex flex-col gap-3">
          {goals.map((goal) => (
            <li key={goal.id}>
              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <Link
                    to="/goals/$goalId"
                    params={{ goalId: goal.id }}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {goal.desiredResult}
                  </Link>
                  <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {STATUS_LABELS[goal.status] ?? goal.status}
                  </span>
                </div>
                {goal.areaName ? (
                  <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    Area: {goal.areaName}
                  </p>
                ) : null}
                <div className="mt-3">
                  <ProgressSummary progress={goal.progress} />
                </div>
                {goal.projects.length > 0 ? (
                  <ul aria-label={`Project evidence for ${goal.desiredResult}`} className="mt-3 flex flex-col gap-1 text-[length:var(--text-sm)]">
                    {goal.projects.map((project) => (
                      <li key={project.id}>
                        <Link
                          to="/projects/$projectId"
                          params={{ projectId: project.id }}
                          className="text-[var(--color-accent)] underline"
                        >
                          {project.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
