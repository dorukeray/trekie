import { useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { AreaForm } from '../../components/hierarchy-forms.tsx'
import { ProgressSummary } from '../../components/hierarchy-display.tsx'
import { STATUS_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc } from '../../main.tsx'

export const Route = createFileRoute('/areas/')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [areas, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.goalsAreas.listAreas.queryOptions()),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, areas, inboxCount }
  },
  component: AreasPage,
  pendingComponent: AreasPending,
})

function AreasPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading Areas…</p>
    </div>
  )
}

function AreasPage() {
  const { user, areas, inboxCount } = Route.useLoaderData()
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
          <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">Areas</h1>
          <p className="mt-2 max-w-[720px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
            Ongoing responsibilities give Projects a stable context without becoming work themselves.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((open) => !open)}
          className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          {showForm ? 'Close Area form' : 'New Area'}
        </button>
      </div>

      {showForm ? (
        <section aria-label="New Area" className="mt-6">
          <AreaForm onSaved={refreshAfterCreate} onCancel={() => setShowForm(false)} />
        </section>
      ) : null}

      {areas.length === 0 ? (
        <p className="mt-6 max-w-[680px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          No Areas yet. Create an ongoing responsibility when it will help you inspect related work.
        </p>
      ) : (
        <ul aria-label="Your Areas" className="mt-6 flex flex-col gap-3">
          {areas.map((area) => (
            <li key={area.id}>
              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <Link
                    to="/areas/$areaId"
                    params={{ areaId: area.id }}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {area.name}
                  </Link>
                  <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {STATUS_LABELS[area.status] ?? area.status}
                  </span>
                </div>
                {area.description ? (
                  <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{area.description}</p>
                ) : null}
                <div className="mt-3"><ProgressSummary progress={area.progress} /></div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
