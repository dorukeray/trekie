import { useEffect, useState } from 'react'
import { trpcClient } from '../main.tsx'
import {
  continuityRecoveryNotice,
  isContinuityResult,
  removeResolvedConflict,
  retryContinuityChange,
  syncContinuityChanges,
  useContinuityRecords,
  useOnlineStatus,
} from '../lib/offline-continuity.ts'

function versionText(value: unknown) {
  if (!value || typeof value !== 'object') return 'No version details available.'
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return 'Version details could not be displayed.'
  }
}

export function ContinuityStatus() {
  const online = useOnlineStatus()
  const records = useContinuityRecords()
  const [syncing, setSyncing] = useState(false)
  const [resolving, setResolving] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  async function synchronize(includeFailed = false) {
    if (!online) return
    setSyncing(true)
    setMessage('')
    await syncContinuityChanges(
      (input) => trpcClient.continuity.syncChange.mutate(input),
      includeFailed,
    )
    setSyncing(false)
  }

  useEffect(() => {
    if (online) void synchronize()
  }, [online])

  async function resolve(conflictId: string, resolution: 'keep_server' | 'apply_local') {
    setResolving(conflictId)
    setMessage('')
    try {
      await trpcClient.continuity.resolveConflict.mutate({ conflictId, resolution })
      await removeResolvedConflict(conflictId)
      setMessage(
        resolution === 'keep_server'
          ? 'Kept the server version. The local unsynchronized change was discarded.'
          : 'Applied your version after an explicit review.',
      )
    } catch {
      setMessage('The conflict changed again. Both versions remain available for review.')
    } finally {
      setResolving(null)
    }
  }

  const pending = records.filter((record) => record.status === 'pending')
  const failed = records.filter((record) => record.status === 'failed')
  const conflicts = records.filter(
    (record) => record.status === 'stale' || record.status === 'conflict',
  )
  if (online && records.length === 0 && !message) return null

  return (
    <section
      aria-label="Synchronization status"
      className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {!online
            ? 'Offline — continuity work is saved on this device and will synchronize when you reconnect.'
            : syncing
              ? 'Synchronizing saved continuity work…'
              : pending.length > 0
                ? `${pending.length} change${pending.length === 1 ? '' : 's'} saved on this device. Not synchronized yet.`
                : failed.length > 0
                  ? `${failed.length} change${failed.length === 1 ? '' : 's'} need a synchronization retry.`
                  : conflicts.length > 0
                    ? `${conflicts.length} change${conflicts.length === 1 ? '' : 's'} need your decision.`
                    : message}
        </p>
        {online && (pending.length > 0 || failed.length > 0) ? (
          <button
            type="button"
            onClick={() => void synchronize(true)}
            disabled={syncing}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] disabled:opacity-60"
          >
            {syncing ? 'Synchronizing…' : 'Synchronize now'}
          </button>
        ) : null}
      </div>

      {failed.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
          {failed.map((record) => (
            <li key={record.idempotencyKey} className="flex flex-wrap items-center justify-between gap-2 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
              <span>
                {typeof record.error === 'string'
                  ? record.error
                  : continuityRecoveryNotice('failed')}
              </span>
              <button
                type="button"
                onClick={() => void retryContinuityChange(record.idempotencyKey)}
                className="min-h-[44px] rounded-[var(--radius-control)] px-3 text-[length:var(--text-xs)] underline"
              >
                Mark for retry
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {conflicts.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-4 border-t border-[var(--color-border)] pt-3">
          {conflicts.map((record) => {
            const outcome = isContinuityResult(record.outcome) &&
              (record.outcome.status === 'stale' || record.outcome.status === 'conflict')
              ? record.outcome
              : null
            if (!outcome) return null
            return (
              <li key={record.idempotencyKey} className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                <p className="font-medium text-[var(--color-text-primary)]">
                  {outcome.status === 'stale' ? 'This change is stale.' : 'This change conflicts with a newer version.'}
                </p>
                <p className="mt-1 text-[length:var(--text-xs)]">
                  Scope: {outcome.scope}. Server revision {outcome.serverRevision}, last updated {new Date(outcome.serverUpdatedAt).toLocaleString()}.
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <details open className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
                    <summary className="min-h-[44px] cursor-pointer py-2 font-medium">Your saved version</summary>
                    <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-[length:var(--text-xs)]">{versionText(outcome.localVersion)}</pre>
                  </details>
                  <details open className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
                    <summary className="min-h-[44px] cursor-pointer py-2 font-medium">Server version</summary>
                    <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-[length:var(--text-xs)]">{versionText(outcome.serverVersion)}</pre>
                  </details>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void resolve(outcome.conflictId, 'keep_server')}
                    disabled={resolving === outcome.conflictId}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] disabled:opacity-60"
                  >
                    Keep server version
                  </button>
                  <button
                    type="button"
                    onClick={() => void resolve(outcome.conflictId, 'apply_local')}
                    disabled={resolving === outcome.conflictId}
                    className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-60"
                  >
                    Apply my version
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}
    </section>
  )
}
