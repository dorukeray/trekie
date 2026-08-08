import { useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { ProgressSummary, ProjectEvidenceList } from '../../components/hierarchy-display.tsx'
import type { AreaStatus, AreaView } from '../../components/hierarchy-types.ts'
import { STATUS_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc, trpcClient } from '../../main.tsx'

export const Route = createFileRoute('/areas/$areaId')({
  loader: async ({ params }) => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [area, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.goalsAreas.getArea.queryOptions(params.areaId)),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, area, inboxCount }
  },
  component: AreaPage,
  pendingComponent: AreaPending,
})

function AreaPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading the Area…</p>
    </div>
  )
}

function AreaLifecycle({ area }: { area: AreaView }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function setStatus(status: AreaStatus) {
    setBusy(true)
    setError(null)
    try {
      await trpcClient.goalsAreas.setAreaStatus.mutate({
        areaId: area.id,
        status,
        expectedAreaRevision: area.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['goalsAreas']] })
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Area could not be updated. Reload and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Area lifecycle" className="mt-8 border-t border-[var(--color-border)] pt-5">
      <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Lifecycle</h2>
      <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Archiving this Area changes its context status only; linked Goals and Projects remain inspectable and retain their own state.
      </p>
      {error ? <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">{error}</p> : null}
      <div className="mt-3">
        {area.status === 'active' ? (
          <button type="button" disabled={busy} onClick={() => void setStatus('archived')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Archive Area</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void setStatus('active')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-canvas)] disabled:opacity-50">Restore Area</button>
        )}
      </div>
    </section>
  )
}

function AreaPage() {
  const { user, area, inboxCount } = Route.useLoaderData()

  if (!area) {
    return (
      <AppShell email={user.email} inboxCount={inboxCount}>
        <p className="text-[length:var(--text-base)] text-[var(--color-text-secondary)]">This Area could not be found.</p>
      </AppShell>
    )
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <nav aria-label="Breadcrumb">
        <Link to="/areas" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Areas</Link>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{area.name}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">{area.name}</h1>
        <span className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{STATUS_LABELS[area.status] ?? area.status}</span>
      </div>

      {area.description ? (
        <p className="mt-4 max-w-[760px] whitespace-pre-wrap text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">{area.description}</p>
      ) : null}

      <section aria-label="Area progress" className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Derived Project evidence</h2>
        <div className="mt-2"><ProgressSummary progress={area.progress} /></div>
        <div className="mt-4"><ProjectEvidenceList projects={area.projects} /></div>
      </section>

      <section aria-label="Area Goals" className="mt-8">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Goals in this Area</h2>
        {area.goals.length === 0 ? (
          <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No Goals are linked to this Area yet.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {area.goals.map((goal) => (
              <li key={goal.id}>
                <Link to="/goals/$goalId" params={{ goalId: goal.id }} className="block rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[var(--color-border-strong)]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{goal.desiredResult}</span>
                    <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{STATUS_LABELS[goal.status] ?? goal.status}</span>
                  </div>
                  <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{goal.progress.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AreaLifecycle area={area} />
    </AppShell>
  )
}
