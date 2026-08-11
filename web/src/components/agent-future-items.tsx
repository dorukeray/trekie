import { useState, type FormEvent } from 'react'
import { queryClient, trpcClient } from '../main.tsx'
import type { AgentCenter } from './agent-mcp.tsx'

type FutureItem = AgentCenter['reports'][number]['futureItems'][number]
type Project = AgentCenter['availableProjects'][number]
type EditorState = Readonly<{
  projectId: string
  desiredStatus: string
  recommendation: string
  reason: string
  effect: string
  reversal: string
}>

const buttonClass = 'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium'
const primaryButtonClass = 'min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]'
const fieldClass = 'mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)]'
const statusOptions = [
  ['planned', 'Planned'],
  ['active', 'Active'],
  ['waiting', 'Waiting'],
  ['blocked', 'Blocked'],
  ['paused', 'Paused'],
] as const
type ProjectStatus = (typeof statusOptions)[number][0]

function projectStatus(value: string): ProjectStatus {
  for (const [candidate] of statusOptions) if (candidate === value) return candidate
  return 'paused'
}

function resolutionLabel(item: FutureItem): string {
  return {
    none: 'Needs a decision',
    ignored_duplicate: 'Ignored as duplicate',
    ignored_irrelevant: 'Ignored as irrelevant',
    draft: 'Editable draft created',
    notification: 'Notification sent',
    proposal: 'Editable proposal awaiting approval',
    proposal_rejected: 'Proposal rejected',
    proposal_accepted: 'Proposal accepted',
    proposal_reversed: 'Accepted proposal reversed',
  }[item.resolution] ?? item.resolution
}

function statusLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).replace('_', ' ')
}

function projectOptions(projects: readonly Project[], current: Project | null): readonly Project[] {
  if (!current || projects.some((project) => project.id === current.id)) return projects
  return [current, ...projects]
}

export function AgentFutureItemCard({
  item,
  availableProjects,
  onRefresh,
  onMessage,
}: {
  item: FutureItem
  availableProjects: readonly Project[]
  onRefresh: () => Promise<void>
  onMessage: (message: string) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editor, setEditor] = useState<EditorState>(() => ({
    projectId: item.project?.id ?? availableProjects[0]?.id ?? '',
    desiredStatus: item.proposal?.desiredStatus ?? 'paused',
    recommendation: item.proposal?.recommendation ?? '',
    reason: item.proposal?.reason ?? '',
    effect: item.proposal?.effect ?? '',
    reversal: item.proposal?.reversal ?? '',
  }))
  const { projectId, desiredStatus, recommendation, reason, effect, reversal } = editor

  function updateEditor(field: keyof EditorState, value: string) {
    setEditor((current) => ({ ...current, [field]: value }))
  }

  async function refreshWithMessage(message: string) {
    await onRefresh()
    onMessage(message)
  }

  async function run(action: string, operation: () => Promise<unknown>, message: string) {
    setBusy(action)
    try {
      await operation()
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      await refreshWithMessage(message)
    } catch (cause) {
      onMessage(cause instanceof Error ? cause.message : 'This future item changed. Reload before deciding; nothing was changed.')
    } finally {
      setBusy(null)
    }
  }

  function requireProject(): string | null {
    if (projectId) return projectId
    onMessage('Choose a private Project before creating a draft or proposal.')
    return null
  }

  function dismiss(reasonValue: 'duplicate' | 'irrelevant') {
    void run(
      reasonValue,
      () => trpcClient.agentMcp.dismissFutureItem.mutate({ futureItemId: item.id, expectedRevision: item.revision, reason: reasonValue }),
      reasonValue === 'duplicate' ? 'Future item ignored as duplicate. The Report evidence remains available.' : 'Future item ignored as irrelevant. The Report evidence remains available.',
    )
  }

  function createDraft() {
    const selectedProjectId = requireProject()
    if (!selectedProjectId) return
    void run(
      'draft',
      () => trpcClient.agentMcp.createFutureItemDraft.mutate({ futureItemId: item.id, projectId: selectedProjectId, expectedRevision: item.revision }),
      'Editable draft created. No Project or Task commitment was made.',
    )
  }

  function notify() {
    void run(
      'notify',
      () => trpcClient.agentMcp.notifyFutureItem.mutate({ futureItemId: item.id, expectedRevision: item.revision }),
      'Notification sent. No consequential Trekie state changed.',
    )
  }

  function propose() {
    const selectedProjectId = requireProject()
    if (!selectedProjectId) return
    void run(
      'propose',
      () => trpcClient.agentMcp.proposeFutureItem.mutate({ futureItemId: item.id, projectId: selectedProjectId, desiredStatus: projectStatus(desiredStatus), expectedRevision: item.revision }),
      'Editable proposal presented. No Project status changed without approval.',
    )
  }

  async function saveProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!item.proposal) return
    const selectedProjectId = requireProject()
    if (!selectedProjectId) return
    await run(
      'edit',
      () => trpcClient.agentMcp.editFutureItemProposal.mutate({
        futureItemId: item.id,
        proposalId: item.proposal!.id,
        expectedFutureItemRevision: item.revision,
        expectedProposalRevision: item.proposal!.revision,
        projectId: selectedProjectId,
        desiredStatus: projectStatus(desiredStatus),
        recommendation,
        reason,
        effect,
        reversal,
      }),
      'Proposal edits saved. It remains unaccepted and editable.',
    )
  }

  function rejectProposal() {
    if (!item.proposal) return
    void run(
      'reject',
      () => trpcClient.agentMcp.rejectFutureItemProposal.mutate({ futureItemId: item.id, proposalId: item.proposal!.id, expectedFutureItemRevision: item.revision, expectedProposalRevision: item.proposal!.revision }),
      'Proposal rejected. No consequential Project change was applied.',
    )
  }

  function acceptProposal() {
    if (!item.proposal) return
    void run(
      'accept',
      () => trpcClient.agentMcp.acceptFutureItemProposal.mutate({ futureItemId: item.id, proposalId: item.proposal!.id, expectedFutureItemRevision: item.revision, expectedProposalRevision: item.proposal!.revision }),
      'Proposal accepted. The approved Project status change is recorded with Report provenance.',
    )
  }

  function reverseProposal() {
    if (!item.proposal) return
    void run(
      'reverse',
      () => trpcClient.agentMcp.reverseAcceptedFutureItemProposal.mutate({ futureItemId: item.id, proposalId: item.proposal!.id, expectedFutureItemRevision: item.revision, expectedProposalRevision: item.proposal!.revision }),
      'Accepted proposal reversed. The prior Project status was restored.',
    )
  }

  const unresolved = item.resolution === 'none'
  const proposalPending = item.resolution === 'proposal' && item.proposal?.status === 'presented'
  const options = projectOptions(availableProjects, item.project)

  return (
    <li data-testid={`future-item-${item.id}`} className="rounded-[var(--radius-control)] border border-[var(--color-border-strong)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[length:var(--text-xs)] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">Reported future item · {statusLabel(item.kind)}</p>
          <h5 className="mt-1 text-[length:var(--text-lg)] font-semibold">{item.title}</h5>
        </div>
        <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[length:var(--text-xs)] font-medium" role="status">{resolutionLabel(item)}</span>
      </div>
      <p className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{item.description}</p>
      <dl className="mt-4 grid gap-x-5 gap-y-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] sm:grid-cols-2">
        <div><dt className="font-medium text-[var(--color-text-muted)]">Agent-reported priority</dt><dd>{item.agentPriority}/5 (evidence only; not Trekie priority)</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">Priority rationale</dt><dd>{item.priorityRationale}</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">Expected value</dt><dd>{item.expectedValue}</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">If ignored</dt><dd>{item.consequenceIfIgnored}</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">Urgency</dt><dd>{statusLabel(item.urgency)}</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">Estimated effort</dt><dd>{statusLabel(item.estimatedEffort)}</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">Confidence</dt><dd>{statusLabel(item.confidence)}</dd></div>
        <div><dt className="font-medium text-[var(--color-text-muted)]">Private Project</dt><dd>{item.project?.name ?? 'Not correlated to a Project'}</dd></div>
      </dl>
      <p className="mt-3 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">The original Work Report remains immutable evidence. Agent priority is never copied into accepted Trekie priority.</p>

      {unresolved ? (
        <div className="mt-4 space-y-3 rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-3">
          <p className="text-[length:var(--text-sm)] font-medium">Choose how Trekie should handle this evidence</p>
          {options.length > 0 ? (
            <div>
              <label htmlFor={`future-project-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Private Project for a draft or proposal</label>
              <select id={`future-project-${item.id}`} className={fieldClass} value={projectId} onChange={(event) => updateEditor('projectId', event.target.value)}>
                <option value="">Choose a private Project</option>
                {options.map((project) => <option key={project.id} value={project.id}>{project.name} · {statusLabel(project.status)}</option>)}
              </select>
            </div>
          ) : <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">No private Project is available for a draft or proposal. You can still ignore or notify.</p>}
          <div>
            <label htmlFor={`future-status-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Proposed Project status</label>
            <select id={`future-status-${item.id}`} className={fieldClass} value={desiredStatus} onChange={(event) => updateEditor('desiredStatus', event.target.value)}>
              {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={busy !== null} onClick={() => dismiss('duplicate')}>{busy === 'duplicate' ? 'Ignoring…' : 'Ignore as duplicate'}</button>
            <button type="button" className={buttonClass} disabled={busy !== null} onClick={() => dismiss('irrelevant')}>{busy === 'irrelevant' ? 'Ignoring…' : 'Ignore as irrelevant'}</button>
            <button type="button" className={buttonClass} disabled={busy !== null || !projectId} onClick={createDraft}>{busy === 'draft' ? 'Creating draft…' : 'Create editable draft'}</button>
            <button type="button" className={buttonClass} disabled={busy !== null} onClick={notify}>{busy === 'notify' ? 'Sending…' : 'Notify owner'}</button>
            <button type="button" className={primaryButtonClass} disabled={busy !== null || !projectId} onClick={propose}>{busy === 'propose' ? 'Preparing…' : 'Present editable proposal'}</button>
          </div>
        </div>
      ) : null}

      {item.draft ? (
        <details className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
          <summary className="cursor-pointer text-[length:var(--text-sm)] font-medium">View uncommitted draft</summary>
          <div className="mt-2 text-[length:var(--text-sm)]"><p className="font-medium">{item.draft.title}</p><p className="mt-1 whitespace-pre-wrap text-[var(--color-text-secondary)]">{item.draft.content}</p></div>
        </details>
      ) : null}

      {item.notificationId ? <p className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)]">Notification sent to your private notification center. It links back to Agent Inbox and did not change Project state.</p> : null}

      {item.proposal ? (
        <section aria-label={`Proposal for ${item.title}`} className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h6 className="font-semibold">Editable proposal</h6><p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Status: {statusLabel(item.proposal.status)}{item.proposal.desiredStatus ? ` · Project status to ${statusLabel(item.proposal.desiredStatus)}` : ''}</p></div>
            {proposalPending ? <button type="button" className={buttonClass} disabled={busy !== null} onClick={() => setEditing((value) => !value)}>{editing ? 'Close editor' : 'Edit proposal'}</button> : null}
          </div>
          {editing && proposalPending ? (
            <form className="mt-4 space-y-3" onSubmit={(event) => void saveProposal(event)}>
              <div><label htmlFor={`proposal-status-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Proposed Project status</label><select id={`proposal-status-${item.id}`} className={fieldClass} value={desiredStatus} onChange={(event) => updateEditor('desiredStatus', event.target.value)}>{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
              <div><label htmlFor={`proposal-recommendation-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Recommendation</label><textarea id={`proposal-recommendation-${item.id}`} className={`${fieldClass} py-2`} rows={3} value={recommendation} onChange={(event) => updateEditor('recommendation', event.target.value)} required /></div>
              <div><label htmlFor={`proposal-reason-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Reason</label><textarea id={`proposal-reason-${item.id}`} className={`${fieldClass} py-2`} rows={3} value={reason} onChange={(event) => updateEditor('reason', event.target.value)} required /></div>
              <div><label htmlFor={`proposal-effect-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Effect</label><textarea id={`proposal-effect-${item.id}`} className={`${fieldClass} py-2`} rows={3} value={effect} onChange={(event) => updateEditor('effect', event.target.value)} required /></div>
              <div><label htmlFor={`proposal-reversal-${item.id}`} className="block text-[length:var(--text-sm)] font-medium">Reversal</label><textarea id={`proposal-reversal-${item.id}`} className={`${fieldClass} py-2`} rows={3} value={reversal} onChange={(event) => updateEditor('reversal', event.target.value)} required /></div>
              <button type="submit" className={primaryButtonClass} disabled={busy !== null}>{busy === 'edit' ? 'Saving edits…' : 'Save proposal edits'}</button>
            </form>
          ) : (
            <dl className="mt-4 space-y-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              <div><dt className="font-medium text-[var(--color-text-muted)]">Recommendation</dt><dd>{item.proposal.recommendation}</dd></div>
              <div><dt className="font-medium text-[var(--color-text-muted)]">Reason</dt><dd>{item.proposal.reason}</dd></div>
              <div><dt className="font-medium text-[var(--color-text-muted)]">Evidence</dt><dd>{item.proposal.evidence}</dd></div>
              <div><dt className="font-medium text-[var(--color-text-muted)]">Effect</dt><dd>{item.proposal.effect}</dd></div>
              <div><dt className="font-medium text-[var(--color-text-muted)]">Reversal</dt><dd>{item.proposal.reversal}</dd></div>
            </dl>
          )}
          {proposalPending ? <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={buttonClass} disabled={busy !== null} onClick={rejectProposal}>{busy === 'reject' ? 'Rejecting…' : 'Reject proposal'}</button><button type="button" className={primaryButtonClass} disabled={busy !== null} onClick={acceptProposal}>{busy === 'accept' ? 'Accepting…' : 'Accept proposal'}</button></div> : null}
          {item.proposal.status === 'accepted' ? <button type="button" className={`${buttonClass} mt-4`} disabled={busy !== null} onClick={reverseProposal}>{busy === 'reverse' ? 'Reversing…' : 'Undo accepted proposal'}</button> : null}
        </section>
      ) : null}
    </li>
  )
}
