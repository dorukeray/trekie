import { useState } from 'react'
import { trpcClient } from '../main.tsx'
import { formatCommercialDate } from './commercial.tsx'
import type { AgentCenter } from './agent-mcp.tsx'

const buttonClass = 'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium'

function queueStatusLabel(status: string): string {
  return status === 'pending'
    ? 'Pending delivery'
    : status === 'delivering'
      ? 'Delivery in progress'
      : 'Cancelled before delivery'
}

export function AgentReportQueue({
  center,
  onRefresh,
  onMessage,
}: {
  center: AgentCenter
  onRefresh: () => Promise<void>
  onMessage: (message: string) => void
}) {
  const [busyQueueId, setBusyQueueId] = useState<string | null>(null)

  async function cancel(item: AgentCenter['queuedReports'][number]) {
    setBusyQueueId(item.id)
    try {
      await trpcClient.agentMcp.cancelQueuedReport.mutate({
        queueId: item.id,
        expectedRevision: item.revision,
      })
      await onRefresh()
      onMessage('The queued Work Report was cancelled before delivery. No durable Report was created from it.')
    } catch (cause) {
      onMessage(cause instanceof Error ? cause.message : 'That queued Work Report changed. Reload and try again.')
    } finally {
      setBusyQueueId(null)
    }
  }

  return (
    <section aria-labelledby="agent-report-queue-heading" className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
      <div>
        <h2 id="agent-report-queue-heading" className="text-[length:var(--text-xl)] font-semibold">Pending local Work Report queue</h2>
        <p className="mt-2 text-[var(--color-text-secondary)]">Temporary intake failures keep the original Work Report and idempotency key in an encrypted local queue. Delivery uses the same key and creates at most one durable Report.</p>
      </div>

      {center.queueState === 'unavailable' ? (
        <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{center.queueError ?? 'The encrypted local queue could not be inspected. Retry the queue check.'}</p>
      ) : center.queuedReports.length === 0 ? (
        <p className="text-[var(--color-text-secondary)]">No queued Work Reports. A temporary submission will appear here until delivery succeeds or you cancel it.</p>
      ) : (
        <ol className="space-y-3" aria-label="Queued Work Reports">
          {center.queuedReports.map((item) => (
            <li key={item.id} data-testid={`queued-report-${item.id}`} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-medium">{item.summary}</h3>
                  <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{queueStatusLabel(item.status)} · queued {formatCommercialDate(item.queuedAt)}</p>
                </div>
                <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[length:var(--text-xs)] font-medium">{queueStatusLabel(item.status)}</span>
              </div>
              <dl className="mt-3 space-y-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                <div><dt className="inline font-medium text-[var(--color-text-muted)]">Work kinds: </dt><dd className="inline">{item.workKinds.join(', ')}</dd></div>
                <div><dt className="inline font-medium text-[var(--color-text-muted)]">Completion: </dt><dd className="inline">{item.completion}</dd></div>
                <div><dt className="inline font-medium text-[var(--color-text-muted)]">Idempotency key: </dt><dd className="inline font-mono break-all">{item.idempotencyKey}</dd></div>
                {item.repositoryRoot ? <div><dt className="inline font-medium text-[var(--color-text-muted)]">Repository: </dt><dd className="inline break-all">{item.repositoryRoot}</dd></div> : null}
              </dl>
              {item.status === 'pending' ? (
                <button type="button" className={`${buttonClass} mt-4`} disabled={busyQueueId === item.id} onClick={() => void cancel(item)}>
                  {busyQueueId === item.id ? 'Cancelling…' : 'Cancel before delivery'}
                </button>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
