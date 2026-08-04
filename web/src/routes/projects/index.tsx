import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { STATUS_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc } from '../../main.tsx'

export const Route = createFileRoute('/projects/')({
  loader: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (!user) throw redirect({ to: '/signin' })

    return {
      user,
      projects: await queryClient.fetchQuery(
        trpc.projects.listProjects.queryOptions(),
      ),
      inboxCount: await queryClient.fetchQuery(
        trpc.captures.countInboxCaptures.queryOptions(),
      ),
    }
  },
  component: ProjectsPage,
  pendingComponent: ProjectsPending,
})

function ProjectsPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading your projects…
      </p>
    </div>
  )
}

function ProjectsPage() {
  const { user, projects, inboxCount } = Route.useLoaderData()

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
        Projects
      </h1>

      {projects.length === 0 ? (
        <p className="mt-4 max-w-[640px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          No projects yet. Capture a thought, then turn it into a Project from
          your Inbox.
        </p>
      ) : (
        <ul aria-label="Your projects" className="mt-6 flex flex-col gap-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                className="block rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-border-strong)]"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{project.name}</span>
                  {/* Status meaning never relies on color alone (M10). */}
                  <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {STATUS_LABELS[project.status] ?? project.status}
                  </span>
                </div>
                <p className="mt-1 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                  {project.desiredResult}
                </p>
                {project.nextAction ? (
                  <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    Next: {project.nextAction}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
