import { createFileRoute, Link } from '@tanstack/react-router'
import { requireUser } from '../../server/auth.ts'
import { getProject } from '../../server/projects.ts'
import { AppShell } from '../../components/app-shell.tsx'
import { STATUS_LABELS } from '../../components/status-labels.ts'

export const Route = createFileRoute('/projects/$projectId')({
  loader: async ({ params }) => {
    const user = await requireUser()
    const project = await getProject({ data: params.projectId })

    return { user, project }
  },
  component: ProjectPage,
  pendingComponent: ProjectPending,
})

function ProjectPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading the project…
      </p>
    </div>
  )
}

function ProjectPage() {
  const { user, project } = Route.useLoaderData()

  if (!project) {
    return (
      <AppShell email={user.email} inboxCount={0}>
        <p className="text-[length:var(--text-base)] text-[var(--color-text-secondary)]">
          This project could not be found.
        </p>
      </AppShell>
    )
  }

  return (
    <AppShell email={user.email} inboxCount={0}>
      <nav aria-label="Breadcrumb">
        <Link
          to="/projects"
          className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          Projects
        </Link>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
          {project.name}
        </span>
      </nav>

      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
          {project.name}
        </h1>
        <span className="shrink-0 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {STATUS_LABELS[project.status] ?? project.status}
          {project.statusReason ? ` — ${project.statusReason}` : ''}
        </span>
      </div>

      {/* M05 §4.12: current state and next action come before everything. */}
      <section aria-label="Current state" className="mt-6">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Current state
        </h2>

        <dl className="mt-3 flex flex-col gap-4">
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Desired result
            </dt>
            <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {project.desiredResult}
            </dd>
          </div>

          {project.nextAction ? (
            <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Next action
              </dt>
              <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {project.nextAction}
              </dd>
            </div>
          ) : (
            <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              No next action yet. This project is not ready to appear as
              Active work.
            </p>
          )}

          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Why it matters
            </dt>
            <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {project.purpose}
            </dd>
          </div>

          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Definition of done
            </dt>
            <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {project.definitionOfDone}
            </dd>
          </div>
        </dl>
      </section>

      {/* NOTE-04 provenance: the original Capture is linked and unchanged. */}
      {project.originCapture ? (
        <section aria-label="From your Inbox" className="mt-8">
          <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
            From your Inbox
          </h2>
          <blockquote className="mt-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
              {project.originCapture.content}
            </p>
            <footer className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              Captured{' '}
              <time dateTime={project.originCapture.receivedAt}>
                {new Date(project.originCapture.receivedAt).toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
              , kept exactly as written.
            </footer>
          </blockquote>
        </section>
      ) : null}
    </AppShell>
  )
}
