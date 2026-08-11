import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient, trpc, trpcClient } from '../main.tsx'

const fieldClass =
  'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)] focus:border-[var(--color-accent)] focus:outline-none'
const secondaryButtonClass =
  'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-50'
const primaryButtonClass =
  'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50'

type CoordinationPanelProps = {
  projectId: string
}

type SharedState = {
  assigneeId: string | null
  commitment: string | null
  deadline: string | null
  priority: number | null
  isProtected: boolean
}

type CoordinationActor = { id: string; name: string; email: string }

type ActiveCoordinationData = {
  state: 'active'
  projectId: string
  projectName: string
  projectRevision: number
  viewerId: string
  lastSyncedAt: string
  members: Array<CoordinationActor & { role: 'owner' | 'member' }>
  tasks: Array<{
    id: string
    action: string
    definitionOfDone: string
    status: string
    revision: number
    assignee: CoordinationActor | null
    commitment: string | null
    deadline: string | null
    priority: number | null
    isProtected: boolean
  }>
  proposals: Array<{
    id: string
    taskId: string
    taskAction: string
    kind: string
    status: string
    revision: number
    proposer: CoordinationActor
    affectedMember: CoordinationActor
    approver: CoordinationActor | null
    currentState: SharedState
    proposedState: SharedState
    conflictState: SharedState | null
    conflictRevision: number | null
    conflictResolution: string | null
    recommendation: string
    reason: string
    effect: string
    reversal: string
    createdAt: string
    decidedAt: string | null
    resolvedAt: string | null
  }>
  audit: Array<{
    id: string
    proposalId: string | null
    eventType: string
    targetId: string
    summary: string
    actor: CoordinationActor
    fromState: SharedState | null
    toState: SharedState | null
    createdAt: string
  }>
}

function formatKind(kind: string): string {
  return kind === 'protected' ? 'protected work' : kind
}

function actorLabel(actor: { name: string; email: string }): string {
  return actor.email ? `${actor.name} · ${actor.email}` : actor.name
}

function stateLines(
  state: SharedState,
  members: Array<{ id: string; name: string }>,
): Array<{ label: string; value: string }> {
  const assignee = state.assigneeId
    ? members.find((member) => member.id === state.assigneeId)?.name ?? 'Shared Project member'
    : 'Unassigned'
  return [
    { label: 'Assignment', value: assignee },
    { label: 'Commitment', value: state.commitment ?? 'No shared commitment recorded' },
    { label: 'Deadline', value: state.deadline ?? 'No shared deadline' },
    { label: 'Priority', value: state.priority === null ? 'No shared priority' : `P${state.priority}` },
    { label: 'Protected work', value: state.isProtected ? 'Yes' : 'No' },
  ]
}

function StateSummary({
  title,
  state,
  members,
}: {
  title: string
  state: SharedState
  members: Array<{ id: string; name: string }>
}) {
  return (
    <section
      aria-label={title}
      className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3"
    >
      <h4 className="text-[length:var(--text-xs)] font-semibold text-[var(--color-text-muted)]">
        {title}
      </h4>
      <dl className="mt-2 grid gap-2 text-[length:var(--text-sm)] sm:grid-cols-2">
        {stateLines(state, members).map((line) => (
          <div key={line.label}>
            <dt className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{line.label}</dt>
            <dd className="mt-0.5 break-words text-[var(--color-text-secondary)]">{line.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error ? caught.message : fallback
}

export function ProjectCoordinationPanel({ projectId }: CoordinationPanelProps) {
  const coordinationQuery = useQuery(
    trpc.sharedCommitments.getProjectCoordination.queryOptions(projectId),
  )
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [selectedTaskId, setSelectedTaskId] = useState('')
  const [kind, setKind] = useState('assignment')
  const [assigneeId, setAssigneeId] = useState('')
  const [commitment, setCommitment] = useState('')
  const [deadline, setDeadline] = useState('')
  const [priority, setPriority] = useState('')
  const [isProtected, setIsProtected] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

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

  const data = coordinationQuery.data
  const activeData: ActiveCoordinationData | null =
    data?.state === 'active' ? (data as ActiveCoordinationData) : null
  const selectedTask = activeData?.tasks.find((task) => task.id === selectedTaskId) ?? activeData?.tasks[0]

  useEffect(() => {
    if (!activeData || activeData.tasks.length === 0) return
    if (!activeData.tasks.some((task) => task.id === selectedTaskId)) {
      setSelectedTaskId(activeData.tasks[0].id)
    }
  }, [activeData, selectedTaskId])

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: trpc.sharedCommitments.getProjectCoordination.queryKey(projectId),
    })
  }

  async function propose() {
    if (!activeData || !selectedTask || !online) return
    setBusyKey('create')
    setError(null)
    try {
      await trpcClient.sharedCommitments.createProposal.mutate({
        projectId,
        taskId: selectedTask.id,
        kind: kind as 'assignment' | 'commitment' | 'deadline' | 'priority' | 'protected',
        assigneeId: kind === 'assignment' ? assigneeId || null : undefined,
        commitment: kind === 'commitment' ? commitment || null : undefined,
        deadline: kind === 'deadline' ? deadline || null : undefined,
        priority: kind === 'priority' ? (priority ? Number(priority) : null) : undefined,
        isProtected: kind === 'protected' ? isProtected : undefined,
        expectedProjectRevision: activeData.projectRevision,
        expectedTaskRevision: selectedTask.revision,
      })
      setCommitment('')
      setDeadline('')
      setPriority('')
      setIsProtected(false)
      await refresh()
    } catch (caught) {
      setError(errorMessage(caught, 'The shared proposal could not be created. Nothing was changed.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function act(
    action: 'approve' | 'reject' | 'withdraw' | 'keep_current' | 'apply_proposed',
    proposalId: string,
    revision: number,
  ) {
    if (!online) return
    setBusyKey(`${action}-${proposalId}`)
    setError(null)
    try {
      if (action === 'approve') {
        await trpcClient.sharedCommitments.approveProposal.mutate({
          proposalId,
          expectedProposalRevision: revision,
        })
      } else if (action === 'reject') {
        await trpcClient.sharedCommitments.rejectProposal.mutate({
          proposalId,
          expectedProposalRevision: revision,
        })
      } else if (action === 'withdraw') {
        await trpcClient.sharedCommitments.withdrawProposal.mutate({
          proposalId,
          expectedProposalRevision: revision,
        })
      } else {
        await trpcClient.sharedCommitments.resolveConflict.mutate({
          proposalId,
          resolution: action,
          expectedProposalRevision: revision,
        })
      }
      await refresh()
    } catch (caught) {
      setError(errorMessage(caught, 'The shared coordination action could not be completed. Nothing was changed.'))
      await coordinationQuery.refetch()
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <section
      aria-label="Shared coordination"
      className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div>
        <h2 className="text-[length:var(--text-lg)] font-semibold">Shared coordination</h2>
        <p className="mt-2 max-w-[760px] text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          Coordinate only this Project’s shared commitments, assignments, deadlines,
          priorities, protected work, decisions, dependencies, and activity. Personal
          Today, capacity, Focus notes, Reviews, private Notes, behavioral patterns,
          and life context are never shown here.
        </p>
      </div>

      {!online ? (
        <p role="status" className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Offline: the last synchronized shared coordination remains visible. New proposals,
          approvals, and conflict resolutions are unavailable until connection returns.
        </p>
      ) : null}

      {coordinationQuery.isPending ? (
        <p role="status" aria-busy="true" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
          Synchronizing shared coordination…
        </p>
      ) : null}

      {coordinationQuery.isError ? (
        <div className="mt-4 flex flex-col items-start gap-3">
          <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
            Shared coordination could not synchronize. No shared state was changed.
          </p>
          <button type="button" onClick={() => void coordinationQuery.refetch()} disabled={!online} className={secondaryButtonClass}>
            Retry synchronization
          </button>
        </div>
      ) : null}

      {data?.state === 'pending' || data?.state === 'revoked' || data?.state === 'permission_denied' ? (
        <p role="status" className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {data.message} Personal planning surfaces remain private and available in your own workspace.
        </p>
      ) : null}

      {data?.state === 'private' ? (
        <p role="status" className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          This Project is not shared yet. Shared coordination becomes available after an explicit invitation; your personal planning remains private.
        </p>
      ) : null}

      {activeData ? (
        <>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
            <p role="status" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              {activeData.members.length} active member{activeData.members.length === 1 ? '' : 's'} · synchronized {new Date(activeData.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
            <button type="button" onClick={() => void coordinationQuery.refetch()} disabled={!online || coordinationQuery.isFetching} className={secondaryButtonClass}>
              {coordinationQuery.isFetching ? 'Refreshing…' : 'Refresh shared state'}
            </button>
          </div>

          {activeData.tasks.length === 0 ? (
            <p role="status" className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
              No shared Tasks are available yet. Create a Task in the Project Work section before proposing a shared commitment.
            </p>
          ) : (
            <form
              className="mt-5 rounded-[var(--radius-control)] border border-[var(--color-border)] p-4"
              aria-label="Propose shared change"
              aria-busy={busyKey === 'create'}
              onSubmit={(event) => {
                event.preventDefault()
                void propose()
              }}
            >
              <h3 className="text-[length:var(--text-sm)] font-semibold">Propose a shared change</h3>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                The accepted Task stays unchanged until the affected member approves. Proposals contain shared Project evidence only.
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Task</span>
                  <select aria-label="Coordination task" value={selectedTask?.id ?? ''} onChange={(event) => setSelectedTaskId(event.target.value)} className={fieldClass}>
                    {activeData.tasks.map((task) => <option key={task.id} value={task.id}>{task.action}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Shared field</span>
                  <select aria-label="Proposed shared field" value={kind} onChange={(event) => setKind(event.target.value)} className={fieldClass}>
                    <option value="assignment">Assignment</option>
                    <option value="commitment">Commitment</option>
                    <option value="deadline">Deadline</option>
                    <option value="priority">Priority</option>
                    <option value="protected">Protected work</option>
                  </select>
                </label>
              </div>

              <div className="mt-4">
                {kind === 'assignment' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Assignee</span>
                    <select aria-label="Assignee" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)} className={fieldClass}>
                      <option value="">Unassigned</option>
                      {activeData.members.map((member) => <option key={member.id} value={member.id}>{member.name}{member.role === 'owner' ? ' (owner)' : ''}</option>)}
                    </select>
                  </label>
                ) : null}
                {kind === 'commitment' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Commitment</span>
                    <textarea aria-label="Commitment" value={commitment} onChange={(event) => setCommitment(event.target.value)} className={`${fieldClass} min-h-[88px] py-2`} placeholder="What shared result will this Task produce?" />
                  </label>
                ) : null}
                {kind === 'deadline' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Deadline</span>
                    <input aria-label="Deadline" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} className={fieldClass} />
                  </label>
                ) : null}
                {kind === 'priority' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Priority</span>
                    <select aria-label="Priority" value={priority} onChange={(event) => setPriority(event.target.value)} className={fieldClass}>
                      <option value="">Clear priority</option>
                      {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>P{value}</option>)}
                    </select>
                  </label>
                ) : null}
                {kind === 'protected' ? (
                  <label className="flex min-h-[44px] items-center gap-3 text-[length:var(--text-sm)]">
                    <input aria-label="Protected shared work" type="checkbox" checked={isProtected} onChange={(event) => setIsProtected(event.target.checked)} className="size-5 accent-[var(--color-accent)]" />
                    Mark this shared work as protected
                  </label>
                ) : null}
              </div>
              <button type="submit" disabled={!online || busyKey !== null || !selectedTask} className={`${primaryButtonClass} mt-4`}>
                {busyKey === 'create' ? 'Proposing…' : 'Propose shared change'}
              </button>
            </form>
          )}

          {error ? <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">{error}</p> : null}

          <section aria-label="Shared proposals" className="mt-6">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[length:var(--text-sm)] font-semibold">Proposals and decisions</h3>
              <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Explicit approval · durable history</span>
            </div>
            {activeData.proposals.length === 0 ? (
              <p role="status" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No shared commitment proposals yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {activeData.proposals.map((proposal) => {
                  const canApprove = activeData.viewerId === proposal.affectedMember.id && proposal.status === 'proposed'
                  const canWithdraw = activeData.viewerId === proposal.proposer.id && proposal.status === 'proposed'
                  const isBusy = busyKey?.endsWith(`-${proposal.id}`) ?? false
                  return (
                    <li key={proposal.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-[length:var(--text-sm)] font-semibold">{proposal.taskAction}</h4>
                          <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
                            {formatKind(proposal.kind)} · {proposal.status} · proposed by {actorLabel(proposal.proposer)}
                          </p>
                        </div>
                        <span className="rounded-full border border-[var(--color-border)] px-2 py-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                          Affected: {proposal.affectedMember.name}
                        </span>
                      </div>
                      <p className="mt-3 text-[length:var(--text-sm)]">{proposal.recommendation}</p>
                      <p className="mt-1 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-muted)]">
                        {proposal.reason} {proposal.effect} Reversal: {proposal.reversal}
                      </p>
                      {proposal.status === 'conflict' && proposal.conflictState ? (
                        <div className="mt-4 grid gap-3 md:grid-cols-2">
                          <StateSummary title="Accepted state" state={proposal.conflictState} members={activeData.members} />
                          <StateSummary title="Proposed state" state={proposal.proposedState} members={activeData.members} />
                        </div>
                      ) : proposal.status === 'proposed' ? (
                        <div className="mt-4 grid gap-3 md:grid-cols-2">
                          <StateSummary title="Accepted state (unchanged)" state={proposal.currentState} members={activeData.members} />
                          <StateSummary title="Proposed state" state={proposal.proposedState} members={activeData.members} />
                        </div>
                      ) : null}
                      {proposal.status === 'conflict' ? (
                        <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-caution)]">
                          This Task changed while the proposal was pending. Both shared versions are shown; choose a resolution explicitly.
                        </p>
                      ) : proposal.status === 'rejected' || proposal.status === 'withdrawn' ? (
                        <p role="status" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Accepted shared state unchanged.</p>
                      ) : null}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {canApprove ? <button type="button" disabled={!online || isBusy} onClick={() => void act('approve', proposal.id, proposal.revision)} className={primaryButtonClass}>{isBusy ? 'Approving…' : 'Approve shared change'}</button> : null}
                        {canApprove ? <button type="button" disabled={!online || isBusy} onClick={() => void act('reject', proposal.id, proposal.revision)} className={secondaryButtonClass}>Reject shared change</button> : null}
                        {canWithdraw ? <button type="button" disabled={!online || isBusy} onClick={() => void act('withdraw', proposal.id, proposal.revision)} className={secondaryButtonClass}>Withdraw proposal</button> : null}
                        {proposal.status === 'conflict' && activeData.viewerId === proposal.affectedMember.id ? (
                          <>
                            <button type="button" disabled={!online || isBusy} onClick={() => void act('keep_current', proposal.id, proposal.revision)} className={secondaryButtonClass}>Keep accepted state</button>
                            <button type="button" disabled={!online || isBusy} onClick={() => void act('apply_proposed', proposal.id, proposal.revision)} className={primaryButtonClass}>Apply proposed state</button>
                          </>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section aria-label="Shared coordination history" className="mt-6 border-t border-[var(--color-border)] pt-5">
            <h3 className="text-[length:var(--text-sm)] font-semibold">Shared coordination history</h3>
            {activeData.audit.length === 0 ? (
              <p className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No coordination actions recorded yet.</p>
            ) : (
              <ol className="mt-3 flex flex-col gap-2">
                {activeData.audit.map((event) => (
                  <li key={event.id} className="border-l-2 border-[var(--color-border)] pl-3 text-[length:var(--text-sm)]">
                    <p>{event.summary}</p>
                    <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                      {actorLabel(event.actor)} · <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      ) : null}
    </section>
  )
}
