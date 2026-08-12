import { useEffect, useRef, useState } from 'react'
import { formatCommercialDate } from './commercial.tsx'
import { trpcClient } from '../main.tsx'
import { AgentInbox } from './agent-inbox.tsx'
import { AgentReportQueue } from './agent-report-queue.tsx'

export type AgentCenter = Awaited<ReturnType<typeof trpcClient.agentMcp.getCenter.query>>

const clientLabels: Record<string, string> = {
  codex: 'Codex',
  claude: 'Claude',
  opencode: 'OpenCode',
  other: 'Other',
}

const statusLabels: Record<string, string> = {
  active: 'Active',
  disabled: 'Disabled',
  revoked: 'Revoked',
  expired: 'Expired',
}

const buttonClass =
  'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium'
const primaryButtonClass =
  'min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]'
const fieldClass =
  'mt-1.5 w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)]'

function displayDate(value: string): string {
  return formatCommercialDate(value)
}

export function AgentsMcpSection({
  ownerEmail,
  initialCenter,
}: {
  ownerEmail: string
  initialCenter: AgentCenter
}) {
  const [center, setCenter] = useState(initialCenter)
  const [pairOpen, setPairOpen] = useState(false)
  const [pairing, setPairing] = useState(false)
  const [pairError, setPairError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [oneTimeCredential, setOneTimeCredential] = useState<string | null>(null)
  const [statusBusy, setStatusBusy] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  async function refresh() {
    setCenter(await trpcClient.agentMcp.getCenter.query())
  }

  function closePairing() {
    setPairOpen(false)
    setPairError(null)
    setOneTimeCredential(null)
  }

  useEffect(() => {
    if (!pairOpen) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const dialog = dialogRef.current
    if (!dialog) {
      return () => {
        document.body.style.overflow = previousOverflow
      }
    }
    const focusableSelector =
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter((element) => !element.hasAttribute('aria-hidden'))
    focusable()[0]?.focus()

    function keepFocusInside(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closePairing()
        return
      }
      if (event.key !== 'Tab') return
      const elements = focusable()
      if (elements.length === 0) {
        event.preventDefault()
        return
      }
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', keepFocusInside)
    return () => {
      document.removeEventListener('keydown', keepFocusInside)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus()
      previousFocusRef.current = null
    }
  }, [pairOpen])

  async function pair(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pairing) return
    const form = new FormData(event.currentTarget)
    const roots = String(form.get('allowedRoots') ?? '')
      .split('\n')
      .map((root) => root.trim())
      .filter(Boolean)
    setPairing(true)
    setPairError(null)
    setMessage(null)
    try {
      const result = await trpcClient.agentMcp.pair.mutate({
        client: String(form.get('client') ?? 'other') as 'codex' | 'claude' | 'opencode' | 'other',
        device: String(form.get('device') ?? ''),
        allowedRoots: roots,
        lifetime: String(form.get('lifetime') ?? 'thirty_days') as 'one_hour' | 'one_day' | 'seven_days' | 'thirty_days',
      })
      await refresh()
      setOneTimeCredential(result.credential)
    } catch (cause) {
      setPairError(cause instanceof Error ? cause.message : 'The coding-agent connection could not be created. Nothing changed; try again.')
    } finally {
      setPairing(false)
    }
  }

  async function updateStatus(
    connection: AgentCenter['connections'][number],
    action: 'disable' | 'enable' | 'revoke',
  ) {
    setStatusBusy(connection.id)
    setMessage(null)
    try {
      await trpcClient.agentMcp.setStatus.mutate({
        connectionId: connection.id,
        action,
        expectedRevision: connection.revision,
      })
      await refresh()
      setMessage(
        action === 'revoke'
          ? 'Connection revoked. Its prior receipts remain available, and the credential stops working immediately.'
          : action === 'disable'
            ? 'Connection disabled. No new Reports can be submitted until it is enabled again.'
            : 'Connection enabled for future Work Report submissions.',
      )
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'That connection changed. Reload and try again.')
    } finally {
      setStatusBusy(null)
    }
  }

  return (
    <section aria-labelledby="agents-mcp-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
      <div>
        <h2 id="agents-mcp-heading" className="text-[length:var(--text-xl)] font-semibold">Agents &amp; MCP</h2>
        <p className="mt-2 text-[var(--color-text-secondary)]">
          Pair a local coding agent as a submission-only source of Work Reports. Trekie receives repository evidence and returns a durable receipt; the agent cannot read Projects, Tasks, Notes, Decisions, members, permissions, or interpretations.
        </p>
      </div>

      <button type="button" className={primaryButtonClass} onClick={() => { setPairOpen(true); setPairError(null); setMessage(null) }}>
        Connect coding agent
      </button>

      {message ? <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{message}</p> : null}

      <AgentReportQueue center={center} onRefresh={refresh} onMessage={setMessage} />

      <AgentInbox center={center} onRefresh={refresh} onMessage={setMessage} />

      <div className="space-y-3" aria-label="Connected coding agents">
        <h3 className="text-[length:var(--text-lg)] font-semibold">Connected agents</h3>
        {center.connections.length === 0 ? (
          <p className="text-[var(--color-text-secondary)]">No coding agents are paired yet. A connection grants Work Report submission only.</p>
        ) : (
          <ul className="space-y-3">
            {center.connections.map((connection) => (
              <li key={connection.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-medium">{clientLabels[connection.client] ?? connection.client} · {connection.device}</h4>
                    <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                      Owner: {ownerEmail} · Status: {statusLabels[connection.status] ?? connection.status}
                    </p>
                  </div>
                  <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[length:var(--text-xs)] font-medium">
                    {statusLabels[connection.status] ?? connection.status}
                  </span>
                </div>
                <dl className="mt-3 space-y-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Allowed repository roots: </dt><dd className="inline">{connection.allowedRoots.join(', ')}</dd></div>
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Credential fingerprint: </dt><dd className="inline font-mono">{connection.credentialFingerprint}</dd></div>
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Expires: </dt><dd className="inline">{displayDate(connection.expiresAt)}</dd></div>
                  <div><dt className="inline font-medium text-[var(--color-text-muted)]">Last successful receipt: </dt><dd className="inline">{connection.lastReceiptAt ? displayDate(connection.lastReceiptAt) : 'None yet'}</dd></div>
                </dl>
                {connection.status !== 'revoked' && connection.status !== 'expired' ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={statusBusy === connection.id}
                      onClick={() => void updateStatus(connection, connection.status === 'disabled' ? 'enable' : 'disable')}
                    >
                      {statusBusy === connection.id ? 'Saving…' : connection.status === 'disabled' ? 'Enable connection' : 'Disable connection'}
                    </button>
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={statusBusy === connection.id}
                      onClick={() => void updateStatus(connection, 'revoke')}
                    >
                      Revoke credential
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3" aria-labelledby="agent-receipts-heading">
        <h3 id="agent-receipts-heading" className="text-[length:var(--text-lg)] font-semibold">Recent Work Report receipts</h3>
        {center.receipts.length === 0 ? (
          <p className="text-[var(--color-text-secondary)]">No Work Reports received yet. Accepted receipts will appear here without exposing the Report body to the agent.</p>
        ) : (
          <ol className="space-y-2">
            {center.receipts.map((receipt) => (
              <li key={receipt.reportId} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)]">
                <p className="font-medium">Accepted · {receipt.reportId}</p>
                <p className="mt-1 text-[var(--color-text-secondary)]">{clientLabels[receipt.client] ?? receipt.client} on {receipt.device} · {displayDate(receipt.submittedAt)}</p>
                <p className="mt-1 text-[var(--color-text-secondary)]">Repository: {receipt.repositoryRoot} · Worktree: {receipt.worktree}</p>
                <p className="mt-1 text-[var(--color-text-secondary)]">Branch: {receipt.branch ?? 'unavailable'} · Commit: {receipt.commit ?? 'unavailable'} · Interpretation remains inside Trekie.</p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="space-y-3" aria-labelledby="agent-denials-heading">
        <h3 id="agent-denials-heading" className="text-[length:var(--text-lg)] font-semibold">Recent denials</h3>
        {center.denials.length === 0 ? (
          <p className="text-[var(--color-text-secondary)]">No denied submissions.</p>
        ) : (
          <ul className="space-y-2">
            {center.denials.map((denial) => <li key={denial.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)]">Submission denied · {denial.reason ?? 'policy boundary'} · {displayDate(denial.createdAt)}</li>)}
          </ul>
        )}
      </div>

      {pairOpen ? (
        <div role="dialog" aria-modal="true" aria-labelledby="pair-agent-title" className="fixed inset-0 z-30 flex items-stretch justify-center overflow-y-auto bg-black/30 px-0 py-0 sm:items-start sm:px-4 sm:py-10">
          <div ref={dialogRef} className="h-[100dvh] w-full max-w-none rounded-none border-0 bg-[var(--color-surface)] p-4 shadow-xl sm:h-auto sm:max-h-[90vh] sm:max-w-[620px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Pairing</p>
                <h3 id="pair-agent-title" className="mt-2 text-[length:var(--text-xl)] font-semibold">Connect coding agent</h3>
              </div>
              <button type="button" className={buttonClass} onClick={closePairing}>{oneTimeCredential ? 'Done' : 'Cancel'}</button>
            </div>

            {oneTimeCredential ? (
              <div className="mt-5 space-y-4">
                <p role="status" aria-live="polite">Connection created. Store this credential now; it will not be shown again.</p>
                <div>
                  <label htmlFor="one-time-agent-credential" className="block text-[length:var(--text-sm)] font-medium">One-time submission credential</label>
                  <code id="one-time-agent-credential" data-testid="agent-credential" className="mt-1.5 block break-all rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-[length:var(--text-sm)]">{oneTimeCredential}</code>
                </div>
                <div>
                  <p className="text-[length:var(--text-sm)] font-medium">Local stdio instructions</p>
                  <pre className="mt-1.5 overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-[length:var(--text-xs)]">{`TREKIE_MCP_CREDENTIAL=${oneTimeCredential}\nbun run mcp`}</pre>
                </div>
                <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">The connection is submission-only. It has no Trekie read, search, resource, prompt, subscription, notification, or consequential mutation capability.</p>
              </div>
            ) : (
              <form className="mt-5 space-y-4" onSubmit={(event) => void pair(event)}>
                <div>
                  <label htmlFor="agent-owner" className="block text-[length:var(--text-sm)] font-medium">Owning member</label>
                  <input id="agent-owner" value={ownerEmail} readOnly className={`${fieldClass} bg-[var(--color-canvas)]`} />
                  <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Pairing always binds to the signed-in member. An agent cannot choose an owner.</p>
                </div>
                <div>
                  <label htmlFor="agent-client" className="block text-[length:var(--text-sm)] font-medium">Client</label>
                  <select id="agent-client" name="client" defaultValue="codex" className={fieldClass}>
                    <option value="codex">Codex</option>
                    <option value="claude">Claude</option>
                    <option value="opencode">OpenCode</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="agent-device" className="block text-[length:var(--text-sm)] font-medium">Device</label>
                  <input id="agent-device" name="device" required maxLength={200} placeholder="Doruk laptop" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor="agent-roots" className="block text-[length:var(--text-sm)] font-medium">Allowed repository roots</label>
                  <textarea id="agent-roots" name="allowedRoots" required rows={3} placeholder="/absolute/path/to/repository\nOne explicit root per line" className={`${fieldClass} py-2`} />
                  <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Explicit absolute roots only. Wildcards and a filesystem-wide grant are refused.</p>
                </div>
                <div>
                  <label htmlFor="agent-lifetime" className="block text-[length:var(--text-sm)] font-medium">Credential lifetime</label>
                  <select id="agent-lifetime" name="lifetime" defaultValue="thirty_days" className={fieldClass}>
                    <option value="one_hour">1 hour</option>
                    <option value="one_day">1 day</option>
                    <option value="seven_days">7 days</option>
                    <option value="thirty_days">30 days</option>
                  </select>
                </div>
                <fieldset className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
                  <legend className="px-1 text-[length:var(--text-sm)] font-medium">Submission-only contract</legend>
                  <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">This connection can submit Work Report v1 from the selected roots. It cannot read Trekie state, list or search content, access Resources or Prompts, subscribe to updates, choose Trekie identifiers, or commit Trekie changes.</p>
                  <label className="mt-3 flex items-start gap-2 text-[length:var(--text-sm)]">
                    <input name="contract" type="checkbox" required className="mt-1 h-4 w-4" />
                    <span>I understand this connection receives only durable receipt information.</span>
                  </label>
                </fieldset>
                {pairError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{pairError}</p> : null}
                <button type="submit" disabled={pairing} className={primaryButtonClass}>{pairing ? 'Creating connection…' : 'Generate submission-only connection'}</button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}
