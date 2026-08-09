import { useEffect, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { queryClient, trpc, trpcClient } from '../main.tsx'

const fieldClass =
  'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)] focus:border-[var(--color-accent)] focus:outline-none'
const secondaryButtonClass =
  'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-50'
const primaryButtonClass =
  'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50'

function membershipLabel(status: string): string {
  if (status === 'invited') return 'Pending invitation'
  if (status === 'removed') return 'Membership removed'
  return 'Active member'
}

export function ProjectSharingPanel({
  projectId,
  expectedProjectRevision,
}: {
  projectId: string
  expectedProjectRevision: number
}) {
  const router = useRouter()
  const [memberEmail, setMemberEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const sharingQuery = useQuery(
    trpc.sharedProject.getProjectSharing.queryOptions(projectId),
  )

  useEffect(() => {
    function markOnline() {
      setOnline(true)
    }
    function markOffline() {
      setOnline(false)
    }
    window.addEventListener('online', markOnline)
    window.addEventListener('offline', markOffline)
    return () => {
      window.removeEventListener('online', markOnline)
      window.removeEventListener('offline', markOffline)
    }
  }, [])

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: [['sharedProject']] })
    await queryClient.invalidateQueries({ queryKey: [['projects']] })
    await router.invalidate()
  }

  async function invite() {
    setBusy(true)
    setError(null)
    try {
      await trpcClient.sharedProject.inviteMember.mutate({
        projectId,
        memberEmail: memberEmail.trim(),
        expectedProjectRevision,
      })
      setMemberEmail('')
      await refresh()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The invitation could not be sent. Nothing was changed.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function removeMember(memberId: string, revision: number) {
    setRemovingMemberId(memberId)
    setError(null)
    try {
      await trpcClient.sharedProject.removeMember.mutate({
        projectId,
        memberId,
        expectedMembershipRevision: revision,
      })
      await refresh()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The member could not be removed. Nothing was changed.',
      )
    } finally {
      setRemovingMemberId(null)
    }
  }

  return (
    <section
      aria-label="Project sharing"
      className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div>
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Project sharing
        </h2>
        <p className="mt-1 max-w-[720px] text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          Only this Project’s current state, work, decisions, dependencies,
          notes, activity, and allowed files are shared. Personal Today,
          capacity, Focus details, Reviews, and private Notes stay private.
        </p>
      </div>

      {!online ? (
        <p
          role="status"
          className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
        >
          Offline: the last available shared Project content remains visible.
          Invitations and updates cannot be sent until connection returns.
        </p>
      ) : null}

      {sharingQuery.isPending ? (
        <p
          role="status"
          aria-busy="true"
          className="mt-4 text-[length:var(--text-sm)] text-[var(--color-text-muted)]"
        >
          Loading sharing status…
        </p>
      ) : null}

      {sharingQuery.isError ? (
        <div className="mt-4 flex flex-col items-start gap-3">
          <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
            Could not synchronize membership. Your last available Project
            content remains visible. Try again when you are online.
          </p>
          <button
            type="button"
            onClick={() => void sharingQuery.refetch()}
            disabled={!online}
            className={secondaryButtonClass}
          >
            Retry synchronization
          </button>
        </div>
      ) : null}

      {sharingQuery.data ? (
        <>
          <p
            role="status"
            className="mt-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
          >
            {sharingQuery.data.role === 'member'
              ? 'This Project is shared with you.'
              : 'You own this shared Project.'}
          </p>

          {sharingQuery.data.role === 'owner' ? (
            <form
              className="mt-4 flex flex-col gap-3 md:flex-row md:items-end"
              onSubmit={(event) => {
                event.preventDefault()
                if (memberEmail.trim()) void invite()
              }}
              aria-busy={busy}
            >
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                  Invite member email
                </span>
                <input
                  type="email"
                  value={memberEmail}
                  onChange={(event) => setMemberEmail(event.target.value)}
                  className={fieldClass}
                  placeholder="co-founder@example.com"
                  autoComplete="email"
                />
              </label>
              <button
                type="submit"
                disabled={busy || !online || !memberEmail.trim()}
                className={primaryButtonClass}
              >
                {busy ? 'Inviting…' : 'Invite member'}
              </button>
            </form>
          ) : null}

          {sharingQuery.data.members.length === 0 ? (
            <p className="mt-4 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
              No members yet. Invite a co-founder to share this Project.
            </p>
          ) : (
            <ul aria-label="Project members" className="mt-4 flex flex-col gap-2">
              {sharingQuery.data.members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <p className="text-[length:var(--text-sm)] font-medium">
                      {member.name} · {member.email}
                    </p>
                    <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                      {member.role === 'owner' ? 'Project owner' : membershipLabel(member.status)}
                    </p>
                  </div>
                  {sharingQuery.data.role === 'owner' && member.role === 'member' && member.status === 'active' ? (
                    <button
                      type="button"
                      disabled={removingMemberId !== null || !online}
                      onClick={() => void removeMember(member.memberId, member.revision)}
                      className={secondaryButtonClass}
                    >
                      {removingMemberId === member.memberId ? 'Removing…' : 'Remove member'}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
    </section>
  )
}
