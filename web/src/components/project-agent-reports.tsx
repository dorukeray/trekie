import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatCommercialDate } from './commercial.tsx'
import { trpc, trpcClient } from '../main.tsx'

type ProjectReports = Awaited<ReturnType<typeof trpcClient.agentMcp.getProjectReports.query>>
type SharedReport = NonNullable<ProjectReports>['reports'][number]

const buttonClass =
  'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium'

const agentClientLabels: Record<string, string> = {
  codex: 'Codex',
  claude: 'Claude',
  opencode: 'OpenCode',
  other: 'Other',
}

function OriginalSharedReport({ report }: { report: SharedReport }) {
  return (
    <details className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
      <summary className="cursor-pointer font-medium">Original Work Report (immutable)</summary>
      <div className="mt-3 space-y-3 text-[length:var(--text-sm)]">
        <p className="text-[var(--color-text-secondary)]">
          This accepted submission is preserved exactly. Personal Focus notes, Today plans, capacity, Reviews, behavioral patterns, and private Notes are not part of this shared view.
        </p>
        <dl className="space-y-1 text-[var(--color-text-secondary)]">
          <div>
            <dt className="inline font-medium text-[var(--color-text-muted)]">Summary: </dt>
            <dd className="inline">{report.body.summary}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-[var(--color-text-muted)]">Work kinds: </dt>
            <dd className="inline">{report.body.work_kinds.join(', ')}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-[var(--color-text-muted)]">Completion: </dt>
            <dd className="inline">{report.body.completion}</dd>
          </div>
        </dl>
        {report.body.changes?.length ? (
          <div>
            <h5 className="font-medium">Changes</h5>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--color-text-secondary)]">
              {report.body.changes.map((change, index) => (
                <li key={`${change.kind}-${index}`}>
                  {change.summary} · {change.affected_refs.join(', ') || 'No references'}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {report.body.verification?.length ? (
          <div>
            <h5 className="font-medium">Verification</h5>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--color-text-secondary)]">
              {report.body.verification.map((item, index) => (
                <li key={`${item.method}-${index}`}>
                  {item.method}: {item.result} · {item.summary}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {report.body.decisions?.length ? (
          <p>
            <span className="font-medium">Reported decisions: </span>
            {report.body.decisions.map((decision) => decision.statement).join('; ')}
          </p>
        ) : null}
        {report.body.blockers?.length ? (
          <p>
            <span className="font-medium">Blockers: </span>
            {report.body.blockers.map((blocker) => blocker.summary).join('; ')}
          </p>
        ) : null}
      </div>
    </details>
  )
}

function Interpretation({ report }: { report: SharedReport }) {
  if (report.interpretations.length === 0) {
    return (
      <p role="status" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Interpretation is still being prepared. The immutable shared Report remains available and no Project state has changed.
      </p>
    )
  }

  return (
    <ul className="space-y-3">
      {report.interpretations.map((interpretation) => (
        <li key={interpretation.id} className="rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-3 text-[length:var(--text-sm)]">
          <p className="font-medium">{interpretation.title}</p>
          <p className="mt-1 text-[var(--color-text-secondary)]">{interpretation.summary}</p>
          <dl className="mt-3 space-y-1 text-[var(--color-text-secondary)]">
            <div>
              <dt className="inline font-medium text-[var(--color-text-muted)]">Recommendation: </dt>
              <dd className="inline">{interpretation.recommendation}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--color-text-muted)]">Reason: </dt>
              <dd className="inline">{interpretation.reason}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--color-text-muted)]">Evidence: </dt>
              <dd className="inline">{interpretation.evidence}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--color-text-muted)]">Effect: </dt>
              <dd className="inline">{interpretation.effect}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--color-text-muted)]">Reversal: </dt>
              <dd className="inline">{interpretation.reversal}</dd>
            </div>
          </dl>
          {interpretation.evidenceRefs.length > 0 ? (
            <p className="mt-2 text-[var(--color-text-secondary)]">
              Repository evidence: {interpretation.evidenceRefs.join(', ')}
            </p>
          ) : null}
          {interpretation.proposal ? (
            <div className="mt-3 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] p-3">
              <p className="font-medium">Proposal · {interpretation.proposal.status}</p>
              <p className="mt-1 text-[var(--color-text-secondary)]">
                Approval is required before any assignment or shared commitment changes. No assignment, Task, or shared commitment changed when this Report was received.
              </p>
              <dl className="mt-2 space-y-1 text-[var(--color-text-secondary)]">
                <div>
                  <dt className="inline font-medium text-[var(--color-text-muted)]">Recommendation: </dt>
                  <dd className="inline">{interpretation.proposal.recommendation}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-[var(--color-text-muted)]">Reason: </dt>
                  <dd className="inline">{interpretation.proposal.reason}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-[var(--color-text-muted)]">Effect: </dt>
                  <dd className="inline">{interpretation.proposal.effect}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-[var(--color-text-muted)]">Reversal: </dt>
                  <dd className="inline">{interpretation.proposal.reversal}</dd>
                </div>
              </dl>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function SharedReportCard({ report }: { report: SharedReport }) {
  return (
    <li data-testid={`shared-agent-report-${report.reportId}`} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-medium">{report.body.summary}</h3>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            Reported by {report.submittedBy.name} ({report.submittedBy.email}) · {formatCommercialDate(report.submittedAt)} · status: {report.status}
          </p>
        </div>
        <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[length:var(--text-xs)] font-medium">
          {report.correlation.kind === 'matched' ? 'Correlated to this Project' : report.correlation.kind}
        </span>
      </div>
      <dl className="mt-3 grid gap-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] sm:grid-cols-2">
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">Agent</dt>
          <dd>{agentClientLabels[report.agent.client] ?? report.agent.client} on {report.agent.device}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">Repository</dt>
          <dd className="break-words">{report.repository.repositoryRoot}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">Workspace</dt>
          <dd className="break-words">{report.repository.workspaceRoot}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">Worktree</dt>
          <dd className="break-words">{report.repository.worktree}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">Branch</dt>
          <dd>{report.repository.branch ?? 'Unavailable'}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">Commit</dt>
          <dd>{report.repository.commit ?? 'Unavailable'}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{report.correlation.reason}</p>
      <OriginalSharedReport report={report} />
      <section aria-label="Shared Trekie interpretation" className="mt-4 space-y-3 border-l-2 border-[var(--color-border-strong)] pl-4">
        <div>
          <h4 className="font-medium">Shared Trekie interpretation</h4>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            This interpretation is shared with authorized Project members. Personal workspace context stays private.
          </p>
        </div>
        <Interpretation report={report} />
      </section>
    </li>
  )
}

export function ProjectAgentReports({ projectId }: { projectId: string }) {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine)
  const reportsQuery = useQuery(
    trpc.agentMcp.getProjectReports.queryOptions(projectId),
  )

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine)
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    return () => {
      window.removeEventListener('online', updateOnline)
      window.removeEventListener('offline', updateOnline)
    }
  }, [])

  if (reportsQuery.isPending) {
    return (
      <section aria-labelledby="project-agent-reports-heading" aria-busy="true" className="space-y-3">
        <h2 id="project-agent-reports-heading" className="text-[length:var(--text-lg)] font-semibold">Shared agent reports</h2>
        <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {online ? 'Loading shared Reports and their interpretation…' : 'Offline: waiting for the shared Reports connection to return…'}
        </p>
      </section>
    )
  }

  const view = reportsQuery.data

  if (reportsQuery.isError && !view) {
    return (
      <section aria-labelledby="project-agent-reports-heading" className="space-y-3">
        <h2 id="project-agent-reports-heading" className="text-[length:var(--text-lg)] font-semibold">Shared agent reports</h2>
        <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {online
            ? 'Shared agent Reports could not be loaded. The original Report records are preserved; try again when the connection recovers.'
            : 'Offline: the shared Report records remain preserved. Reconnect before retrying.'}
        </p>
        <button type="button" className={buttonClass} disabled={!online} onClick={() => void reportsQuery.refetch()}>
          Retry shared Reports
        </button>
      </section>
    )
  }

  if (!view) {
    return (
      <section aria-labelledby="project-agent-reports-heading" className="space-y-3">
        <h2 id="project-agent-reports-heading" className="text-[length:var(--text-lg)] font-semibold">Shared agent reports</h2>
        <p role="status" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          This Project is no longer available to this account. Shared Report access has ended.
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="project-agent-reports-heading" className="space-y-5">
      <div>
        <h2 id="project-agent-reports-heading" className="text-[length:var(--text-lg)] font-semibold">Shared agent reports</h2>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Reports confidently correlated to this shared Project are visible to authorized members with submitting member, agent, and repository provenance. Private Focus notes, Today plans, capacity, Reviews, behavioral patterns, and Notes are excluded.
        </p>
      </div>
      {!online ? (
        <p role="status" className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Offline: the last available shared Reports remain visible. New submissions and refreshes will appear after connection returns.
        </p>
      ) : null}
      {reportsQuery.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
            The latest shared Report refresh failed. The last available immutable records remain visible.
          </p>
          <button type="button" className={buttonClass} disabled={!online} onClick={() => void reportsQuery.refetch()}>
            Retry shared Reports
          </button>
        </div>
      ) : null}
      {reportsQuery.isFetching && !reportsQuery.isPending ? (
        <p role="status" aria-busy="true" className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
          Refreshing shared Reports…
        </p>
      ) : null}
      {view.reports.length === 0 ? (
        <div role="status" className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            No shared agent Reports have been correlated to this Project yet. Private Reports remain in each submitting member’s Agent Inbox.
          </p>
        </div>
      ) : (
        <ol aria-label="Shared agent Reports" className="space-y-4">
          {view.reports.map((report) => <SharedReportCard key={report.reportId} report={report} />)}
        </ol>
      )}
    </section>
  )
}
