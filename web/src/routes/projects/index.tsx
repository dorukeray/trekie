import { useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { STATUS_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc, trpcClient } from '../../main.tsx'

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
      invitations: await queryClient.fetchQuery(
        trpc.sharedProject.listPendingInvitations.queryOptions(),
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
  const { user, projects, inboxCount, invitations } = Route.useLoaderData()
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function acceptInvitation(id: string, revision: number) {
    setBusyId(id)
    setError(null)
    try {
      await trpcClient.sharedProject.acceptInvitation.mutate({
        membershipId: id,
        expectedMembershipRevision: revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['sharedProject']] })
      await queryClient.invalidateQueries({ queryKey: [['projects']] })
      await router.invalidate()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The invitation could not be accepted. Nothing was changed.',
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <section
        aria-label="Pending Project invitations"
        className="mb-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Pending Project invitations
        </h2>
        {invitations.length === 0 ? (
          <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
            No pending shared Project invitations.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="text-[length:var(--text-sm)] font-medium">
                    {invitation.projectName}
                  </p>
                  <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    Invited by {invitation.invitedByName} · {invitation.invitedByEmail}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void acceptInvitation(invitation.id, invitation.revision)}
                  className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === invitation.id ? 'Accepting…' : 'Accept invitation'}
                </button>
              </li>
            ))}
          </ul>
        )}
        {error ? (
          <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
            {error}
          </p>
        ) : null}
      </section>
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
