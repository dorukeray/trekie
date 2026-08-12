import { useState, type FormEvent } from 'react'
import { trpcClient } from '../main.tsx'
import type { AgentCenter } from './agent-mcp.tsx'
import { formatCommercialDate } from './commercial.tsx'
import { AgentFutureItemCard } from './agent-future-items.tsx'

const buttonClass = 'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium'
const primaryButtonClass = 'min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]'
const fieldClass = 'mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)]'

function outcomeLabel(kind: string): string {
  return {
    pending: 'Pending interpretation',
    unmatched: 'Unmatched',
    applied: 'Applied low-risk outcome',
    proposed: 'Proposed outcome awaiting approval',
    draft: 'Uncommitted draft',
    preserved: 'Preserved without an automatic change',
  }[kind] ?? kind
}

function correlationLabel(kind: string, visibility: 'private' | 'shared' = 'private'): string {
  if (visibility === 'shared' && kind === 'matched') return 'Correlated to a shared Project'
  return {
    pending: 'Pending private correlation',
    matched: 'Privately correlated to one Project',
    candidates: 'Several private Project candidates',
    unmatched: 'Unmatched',
  }[kind] ?? kind
}

type ReportWithProjects = AgentCenter['reports'][number] & Readonly<{
  availableProjects: AgentCenter['availableProjects']
}>

function OriginalReport({ report }: { report: AgentCenter['reports'][number] }) {
  return (
    <details className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
      <summary className="cursor-pointer font-medium">Original Work Report (immutable)</summary>
      <div className="mt-3 space-y-3 text-[length:var(--text-sm)]">
        <p className="text-[var(--color-text-secondary)]">This is the accepted agent submission. Trekie stores it unchanged; interpretations and outcomes are separate records.</p>
        <dl className="space-y-1 text-[var(--color-text-secondary)]">
          <div><dt className="inline font-medium text-[var(--color-text-muted)]">Summary: </dt><dd className="inline">{report.body.summary}</dd></div>
          <div><dt className="inline font-medium text-[var(--color-text-muted)]">Work kinds: </dt><dd className="inline">{report.body.work_kinds.join(', ')}</dd></div>
          <div><dt className="inline font-medium text-[var(--color-text-muted)]">Completion: </dt><dd className="inline">{report.body.completion}</dd></div>
        </dl>
        {report.body.changes?.length ? (
          <div>
            <h5 className="font-medium">Changes</h5>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--color-text-secondary)]">
              {report.body.changes.map((change) => <li key={`${change.kind}-${change.summary}`}>{change.summary} · {change.affected_refs.join(', ') || 'No references'}</li>)}
            </ul>
          </div>
        ) : null}
        {report.body.verification?.length ? (
          <div>
            <h5 className="font-medium">Verification</h5>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--color-text-secondary)]">
              {report.body.verification.map((item) => <li key={`${item.method}-${item.summary}`}>{item.method}: {item.result} · {item.summary}</li>)}
            </ul>
          </div>
        ) : null}
        {report.body.blockers?.length ? <p><span className="font-medium">Blockers:</span> {report.body.blockers.map((blocker) => blocker.summary).join('; ')}</p> : null}
        {report.body.future_items?.length ? <p><span className="font-medium">Future items:</span> {report.body.future_items.map((item) => item.title).join('; ')}</p> : null}
      </div>
    </details>
  )
}

function AutomationRules({ center, onRefresh, onMessage }: { center: AgentCenter; onRefresh: () => Promise<void>; onMessage: (message: string) => void }) {
  const [busyRule, setBusyRule] = useState<string | null>(null)

  async function toggle(rule: AgentCenter['automationRules'][number]) {
    setBusyRule(rule.rule)
    try {
      await trpcClient.agentMcp.setAutomationRule.mutate({ rule: rule.rule, enabled: !rule.enabled, expectedRevision: rule.revision })
      await onRefresh()
      onMessage(`${rule.label} ${rule.enabled ? 'disabled' : 'enabled'} for future Reports. Existing outcomes were not rewritten.`)
    } catch (cause) {
      onMessage(cause instanceof Error ? cause.message : 'That continuity rule changed. Reload and try again.')
    } finally {
      setBusyRule(null)
    }
  }

  return (
    <div className="space-y-3" aria-labelledby="agent-automation-heading">
      <div>
        <h3 id="agent-automation-heading" className="text-[length:var(--text-lg)] font-semibold">Low-risk continuity controls</h3>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Each behavior is off until you enable it. These controls never change Project status, Task state, priority, deadline, visibility, or Decisions.</p>
      </div>
      <ul className="space-y-2">
        {center.automationRules.map((rule) => (
          <li key={rule.rule} className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
            <div className="max-w-[680px]">
              <p className="font-medium">{rule.label}</p>
              <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{rule.description}</p>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Current setting: {rule.enabled ? 'Enabled' : 'Disabled'}</p>
            </div>
            <button type="button" className={rule.enabled ? buttonClass : primaryButtonClass} aria-pressed={rule.enabled} disabled={busyRule === rule.rule} onClick={() => void toggle(rule)}>
              {busyRule === rule.rule ? 'Saving…' : rule.enabled ? 'Disable' : 'Enable'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReportInterpretation({ report, onRefresh, onMessage }: { report: ReportWithProjects; onRefresh: () => Promise<void>; onMessage: (message: string) => void }) {
  const [recovering, setRecovering] = useState(false)
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [rejecting, setRejecting] = useState<string | null>(null)

  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const project = report.availableProjects.find((candidate) => candidate.id === selectedProjectId)
    if (!project) return
    setRecovering(true)
    try {
      await trpcClient.agentMcp.recoverReport.mutate({
        reportId: report.reportId,
        projectId: project.id,
        expectedCorrelationRevision: report.correlation.revision,
        expectedProjectRevision: project.revision,
      })
      await onRefresh()
      onMessage(`Recovered ${report.reportId} into ${project.name}. The original Report stayed unchanged.`)
      setSelectedProjectId('')
    } catch (cause) {
      onMessage(cause instanceof Error ? cause.message : 'Recovery could not be applied. Nothing changed; reload and try again.')
    } finally {
      setRecovering(false)
    }
  }

  async function rejectProposal(proposal: NonNullable<AgentCenter['reports'][number]['interpretations'][number]['proposal']>) {
    setRejecting(proposal.id)
    try {
      await trpcClient.aiActivity.rejectProposal.mutate({ proposalId: proposal.id, expectedRevision: proposal.revision })
      await onRefresh()
      onMessage('Proposal rejected. No consequential Project change was applied.')
    } catch (cause) {
      onMessage(cause instanceof Error ? cause.message : 'That proposal changed. Reload before deciding.')
    } finally {
      setRejecting(null)
    }
  }

  const needsRecovery = report.correlation.kind === 'unmatched' || report.correlation.kind === 'candidates'
  return (
    <li data-testid={`agent-report-${report.reportId}`} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-medium">Accepted Work Report · {report.reportId}</h4>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{report.client} on {report.device} · {formatCommercialDate(report.submittedAt)} · status: {report.status}</p>
        </div>
        <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[length:var(--text-xs)] font-medium">{correlationLabel(report.correlation.kind, report.correlation.visibility)}</span>
      </div>
      <p className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Repository: {report.repositoryRoot} · Branch: {report.branch ?? 'unavailable'} · Commit: {report.commit ?? 'unavailable'}</p>
      <OriginalReport report={report} />

      {report.futureItems.length > 0 ? (
        <section aria-labelledby={`future-items-${report.reportId}`} className="mt-4 space-y-3">
          <div>
            <h5 id={`future-items-${report.reportId}`} className="font-medium">Reported future items</h5>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">These items are evidence from the agent. Trekie can preserve, draft, notify, or propose them; no consequential change is automatic.</p>
          </div>
          <ol className="space-y-3">
            {report.futureItems.map((item) => <AgentFutureItemCard key={`${item.id}-${item.revision}`} item={item} availableProjects={report.availableProjects} onRefresh={onRefresh} onMessage={onMessage} />)}
          </ol>
        </section>
      ) : null}

      <section aria-label="Trekie interpretation" className="mt-4 space-y-3 border-l-2 border-[var(--color-border-strong)] pl-4">
        <div>
          <h5 className="font-medium">Trekie interpretation</h5>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{report.correlation.reason}</p>
          {report.correlation.project ? <p className="mt-1 text-[length:var(--text-sm)]">Project: <strong>{report.correlation.project.name}</strong> · {report.correlation.project.status}</p> : null}
          {report.correlation.candidates.length ? <p className="mt-1 text-[length:var(--text-sm)]">Candidates: {report.correlation.candidates.map((candidate) => candidate.name).join(' · ')}</p> : null}
        </div>
        {report.interpretations.length === 0 ? <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Pending interpretation. The accepted Report remains available while Trekie retries its private interpretation internally.</p> : (
          <ul className="space-y-3">
            {report.interpretations.map((interpretation) => (
              <li key={interpretation.id} className="rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-3 text-[length:var(--text-sm)]">
                <p className="font-medium">{outcomeLabel(interpretation.kind)}</p>
                <p className="mt-1">{interpretation.title}</p>
                <dl className="mt-2 space-y-1 text-[var(--color-text-secondary)]">
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Recommendation: </dt><dd className="inline">{interpretation.recommendation}</dd></div>
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Reason: </dt><dd className="inline">{interpretation.reason}</dd></div>
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Effect: </dt><dd className="inline">{interpretation.effect}</dd></div>
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Reversal: </dt><dd className="inline">{interpretation.reversal}</dd></div>
                </dl>
                {interpretation.evidenceRefs.length ? <p className="mt-2 text-[var(--color-text-secondary)]">Evidence: {interpretation.evidenceRefs.join(', ')}</p> : null}
                {interpretation.proposal ? <div className="mt-3 flex flex-wrap items-center gap-2"><span>Proposal status: {interpretation.proposal.status}</span>{['draft', 'presented'].includes(interpretation.proposal.status) ? <button type="button" className={buttonClass} disabled={rejecting === interpretation.proposal.id} onClick={() => { if (interpretation.proposal) void rejectProposal(interpretation.proposal) }}>{rejecting === interpretation.proposal.id ? 'Rejecting…' : 'Reject proposed outcome'}</button> : null}</div> : null}
                {interpretation.draft ? <details className="mt-3"><summary className="cursor-pointer font-medium">View uncommitted draft</summary><div className="mt-2 rounded border border-[var(--color-border)] p-2"><p className="font-medium">{interpretation.draft.title}</p><p className="mt-1 whitespace-pre-wrap">{interpretation.draft.content}</p></div></details> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {needsRecovery ? (
        <form className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] p-4" onSubmit={(event) => void recover(event)}>
          <h5 className="font-medium">Recover this Report</h5>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Choose a private Project explicitly. Trekie will append a new correlation record and keep the prior Unmatched/candidate decision for audit.</p>
          <label htmlFor={`recover-project-${report.reportId}`} className="mt-3 block text-[length:var(--text-sm)] font-medium">Private Project</label>
          <select id={`recover-project-${report.reportId}`} aria-label={`Choose a private Project for report ${report.reportId}`} className={fieldClass} value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)} required>
            <option value="">Select a Project</option>
            {report.availableProjects.map((project) => <option key={project.id} value={project.id}>{project.name} · {project.status}</option>)}
          </select>
          <button type="submit" className={`${primaryButtonClass} mt-3`} disabled={recovering || !selectedProjectId}>{recovering ? 'Recovering…' : 'Recover into Project'}</button>
        </form>
      ) : null}
    </li>
  )
}

export function AgentInbox({ center, onRefresh, onMessage }: { center: AgentCenter; onRefresh: () => Promise<void>; onMessage: (message: string) => void }) {
  return (
    <section id="agent-inbox" aria-labelledby="agent-inbox-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
      <div>
        <h2 id="agent-inbox-heading" className="text-[length:var(--text-xl)] font-semibold">Agent Inbox</h2>
        <p className="mt-2 text-[var(--color-text-secondary)]">Inspect the immutable original Report beside Trekie’s private correlation and interpretation. No Inbox outcome is sent back to the submitting agent.</p>
      </div>
      <AutomationRules center={center} onRefresh={onRefresh} onMessage={onMessage} />
      {center.reports.length === 0 ? <p className="text-[var(--color-text-secondary)]">No accepted Work Reports yet. Submission receipts and interpretations will stay owner-private.</p> : (
        <ol className="space-y-4" aria-label="Accepted Work Reports">
          {center.reports.map((report) => <ReportInterpretation key={report.reportId} report={{ ...report, availableProjects: center.availableProjects }} onRefresh={onRefresh} onMessage={onMessage} />)}
        </ol>
      )}
    </section>
  )
}
