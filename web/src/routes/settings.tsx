import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AppShell } from '../components/app-shell.tsx'
import { AgentsMcpSection, type AgentCenter } from '../components/agent-mcp.tsx'
import { formatCommercialDate, type CommercialView } from '../components/commercial.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

type Receipt = Awaited<ReturnType<typeof trpcClient.commercial.listReceipts.query>>[number]
type AiSettings = Awaited<ReturnType<typeof trpcClient.aiActivity.getSettings.query>>

export const Route = createFileRoute('/settings')({
  loader: async () => {
    const [user, entitlement, receipts, aiSettings, agentCenter] = await Promise.all([
      queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.getEntitlement.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.listReceipts.queryOptions()),
      queryClient.fetchQuery(trpc.aiActivity.getSettings.queryOptions()),
      queryClient.fetchQuery(trpc.agentMcp.getCenter.queryOptions()),
    ])
    if (!user) throw new Error('Sign-in required')
    return { user, entitlement: entitlement as CommercialView, receipts: receipts as Receipt[], aiSettings: aiSettings as AiSettings, agentCenter: agentCenter as AgentCenter }
  },
  component: SettingsPage,
})

function SettingsPage() {
  const { user, entitlement: initialEntitlement, receipts, aiSettings: initialAiSettings, agentCenter } = Route.useLoaderData()
  const [entitlement, setEntitlement] = useState(initialEntitlement)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [aiSettings, setAiSettings] = useState(initialAiSettings)
  const [aiBusyScope, setAiBusyScope] = useState<string | null>(null)
  const [aiProposalBusy, setAiProposalBusy] = useState<string | null>(null)
  const [aiMessage, setAiMessage] = useState<string | null>(null)

  async function updateAiScope(scope: AiSettings['permissions'][number], enabled: boolean) {
    setAiBusyScope(scope.scope)
    setAiMessage(null)
    try {
      const updated = await trpcClient.aiActivity.updatePermission.mutate({
        scope: scope.scope,
        enabled,
        expectedRevision: scope.revision,
      })
      setAiSettings((current) => ({
        ...current,
        permissions: current.permissions.map((permission) =>
          permission.scope === scope.scope
            ? { ...permission, enabled: updated.enabled, revision: updated.revision }
            : permission,
        ),
      }))
      setAiMessage(`${scope.label} is ${enabled ? 'enabled' : 'disabled'} for future automated uses. Prior history remains available.`)
    } catch (cause) {
      setAiMessage(cause instanceof Error ? cause.message : 'AI permissions could not be saved. Reload and try again.')
    } finally {
      setAiBusyScope(null)
    }
  }

  async function governAiProposal(proposal: AiSettings['history'][number], action: 'reject' | 'reverse') {
    setAiProposalBusy(proposal.id)
    setAiMessage(null)
    try {
      if (action === 'reject') {
        await trpcClient.aiActivity.rejectProposal.mutate({
          proposalId: proposal.id,
          expectedRevision: proposal.revision,
        })
      } else {
        await trpcClient.aiActivity.reverseAcceptedProposal.mutate({
          proposalId: proposal.id,
          expectedRevision: proposal.revision,
        })
      }
      const refreshed = await trpcClient.aiActivity.getSettings.query()
      setAiSettings(refreshed)
      setAiMessage(action === 'reject' ? 'Suggestion rejected. No consequential change was applied.' : 'Accepted change reversed. The prior state was restored and the reversal was recorded.')
    } catch (cause) {
      setAiMessage(cause instanceof Error ? cause.message : 'That governance action could not be saved. Nothing changed; reload and try again.')
    } finally {
      setAiProposalBusy(null)
    }
  }

  async function updateSubscription(action: 'cancel' | 'restore') {
    setBusy(true)
    setMessage(null)
    try {
      const updated = action === 'cancel'
        ? await trpcClient.commercial.cancelSubscription.mutate({ expectedRevision: entitlement.revision })
        : await trpcClient.commercial.restoreSubscription.mutate({ expectedRevision: entitlement.revision })
      setEntitlement(updated as CommercialView)
      setMessage(action === 'cancel' ? 'Cancellation saved. Access continues through the paid period and will not renew.' : 'Subscription restoration saved. Renewal is active again.')
      await queryClient.invalidateQueries({ queryKey: [['commercial']] })
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Subscription settings could not be saved. Nothing changed; reload and retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell email={user.email} inboxCount={0}>
      <main aria-labelledby="settings-title" className="max-w-[760px] space-y-8">
        <header>
          <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Settings</p>
          <h1 id="settings-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Account and subscription</h1>
          <p className="mt-2 text-[var(--color-text-secondary)]">Your workspace is private to {user.email}. Commercial state is owner-scoped and does not expose personal work to anyone else.</p>
        </header>

        <section aria-labelledby="access-heading" className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <h2 id="access-heading" className="text-[length:var(--text-xl)] font-semibold">Access</h2>
          {entitlement.state === 'trial_active' ? <p>Full product trial · {entitlement.trialDaysRemaining} {entitlement.trialDaysRemaining === 1 ? 'day' : 'days'} remaining · ends {formatCommercialDate(entitlement.trialEndsAt)}.</p> : entitlement.state === 'trial_expired' ? <p>Trial expired on {formatCommercialDate(entitlement.trialEndsAt)}. Read-only access, retained-data export, and account controls remain available.</p> : <p>Complete {entitlement.planInterval} subscription · {entitlement.cancelAtPeriodEnd ? `access through ${formatCommercialDate(entitlement.currentPeriodEndsAt)}; will not renew` : `renews ${formatCommercialDate(entitlement.renewalDate)}`}.</p>}
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{entitlement.providerMessage}</p>
        </section>

        {entitlement.state === 'subscription_active' ? <button type="button" disabled={busy} onClick={() => void updateSubscription('cancel')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">{busy ? 'Saving…' : 'Cancel renewal'}</button> : entitlement.state === 'subscription_cancelled' ? <button type="button" disabled={busy} onClick={() => void updateSubscription('restore')} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{busy ? 'Saving…' : 'Restore subscription renewal'}</button> : null}
        {message ? <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{message}</p> : null}

        <section aria-labelledby="receipts-heading" className="space-y-3">
          <h2 id="receipts-heading" className="text-[length:var(--text-xl)] font-semibold">Receipts</h2>
          {receipts.length === 0 ? <p className="text-[var(--color-text-secondary)]">No receipts yet. Test checkout receipts will appear here.</p> : <ul className="space-y-2">{receipts.map((receipt) => <li key={receipt.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3"><span className="font-medium">{receipt.receiptNumber}</span> · ${receipt.amountCents / 100} {receipt.planInterval} · {receipt.completedAt ? formatCommercialDate(receipt.completedAt) : 'Date unavailable'} <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">(test mode)</span></li>)}</ul>}
        </section>

        <section aria-labelledby="data-heading" className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <h2 id="data-heading" className="text-[length:var(--text-xl)] font-semibold">Data and account controls</h2>
          <p className="text-[var(--color-text-secondary)]">Review the complete Trekie JSON export before it starts, move private content to Recently deleted, restore it during the 30-day recovery window, or request explicit account deletion.</p>
          <a href="/export" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Open data and privacy controls</a>
        </section>

        <AgentsMcpSection ownerEmail={user.email} initialCenter={agentCenter} />

        <section aria-labelledby="ai-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <div>
            <h2 id="ai-heading" className="text-[length:var(--text-xl)] font-semibold">AI permissions and activity</h2>
            <p className="mt-2 text-[var(--color-text-secondary)]">Choose which future suggestions Trekie may prepare. These scopes describe product behavior in plain language; they do not expose private model reasoning. Earlier proposals and audit records are not rewritten when a scope changes.</p>
          </div>

          <div aria-label="AI permission scopes" className="space-y-3">
            {aiSettings.permissions.map((permission) => (
              <div key={permission.scope} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{permission.label}</h3>
                    <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{permission.description}</p>
                    <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{permission.lastUsedAt ? `Last automated use: ${formatCommercialDate(permission.lastUsedAt)}` : 'No automated use recorded yet.'}</p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={permission.enabled}
                    disabled={aiBusyScope === permission.scope}
                    onClick={() => void updateAiScope(permission, !permission.enabled)}
                    className={`min-h-[44px] rounded-[var(--radius-control)] border px-4 text-[length:var(--text-sm)] font-medium ${permission.enabled ? 'border-[var(--color-border-strong)]' : 'border-[var(--color-accent)] bg-[var(--color-canvas)]'}`}
                  >
                    {aiBusyScope === permission.scope ? 'Saving…' : permission.enabled ? 'Disable scope' : 'Enable scope'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {aiMessage ? <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{aiMessage}</p> : null}

          <div>
            <h2 id="ai-uses-heading" className="text-[length:var(--text-xl)] font-semibold">Recent automated uses</h2>
            {aiSettings.recentUses.length === 0 ? (
              <p className="mt-2 text-[var(--color-text-secondary)]">No automated uses yet. When a suggestion is prepared, this list will show its scope and affected surface.</p>
            ) : (
              <ul aria-labelledby="ai-uses-heading" className="mt-3 space-y-2">
                {aiSettings.recentUses.map((event) => <li key={event.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)]"><span className="font-medium">{event.scopeLabel ?? 'AI activity'}</span> · {event.summary} <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">· {formatCommercialDate(event.createdAt)}</span></li>)}
              </ul>
            )}
          </div>

          <div>
            <h2 id="ai-history-heading" className="text-[length:var(--text-xl)] font-semibold">Proposal history</h2>
            <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">History distinguishes Draft, Presented, Accepted, Rejected, Expired, and Reversed. Each record names the affected object and keeps the recommendation contract visible without hidden reasoning.</p>
            {aiSettings.history.length === 0 ? (
              <p className="mt-3 text-[var(--color-text-secondary)]">No proposal history yet. Suggestions you review through Inbox, Today, Focus, or Review will appear here.</p>
            ) : (
              <ol aria-labelledby="ai-history-heading" className="mt-4 space-y-4">
                {aiSettings.history.map((proposal) => (
                  <li key={proposal.id} className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{proposal.scopeLabel} · {proposal.actionType}</p>
                        <h3 className="mt-1 font-medium">{proposal.targetLabel}</h3>
                      </div>
                      <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[length:var(--text-xs)] font-medium">{proposal.status.charAt(0).toUpperCase() + proposal.status.slice(1)}</span>
                    </div>
                    <p className="mt-3 text-[length:var(--text-sm)]">{proposal.recommendation}</p>
                    <dl className="mt-3 space-y-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                      <div><dt className="font-medium text-[var(--color-text-muted)]">Reason</dt><dd>{proposal.reason}</dd></div>
                      <div><dt className="font-medium text-[var(--color-text-muted)]">Evidence</dt><dd className="whitespace-pre-line">{proposal.evidence}</dd></div>
                      <div><dt className="font-medium text-[var(--color-text-muted)]">Effect</dt><dd>{proposal.effect}</dd></div>
                      <div><dt className="font-medium text-[var(--color-text-muted)]">Reversal</dt><dd>{proposal.reversal}</dd></div>
                    </dl>
                    <div className="mt-3 border-t border-[var(--color-border)] pt-3">
                      <p className="text-[length:var(--text-sm)] font-medium">Affected objects</p>
                      <ul className="mt-2 space-y-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                        {proposal.affectedObjects.map((object) => <li key={`${object.type}-${object.id}`}>{object.type}: {object.label}</li>)}
                      </ul>
                    </div>
                    {proposal.status === 'presented' ? <button type="button" disabled={aiProposalBusy === proposal.id} onClick={() => void governAiProposal(proposal, 'reject')} className="mt-4 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)]">{aiProposalBusy === proposal.id ? 'Saving…' : 'Reject suggestion'}</button> : null}
                    {proposal.reversible ? <button type="button" disabled={aiProposalBusy === proposal.id} onClick={() => void governAiProposal(proposal, 'reverse')} className="mt-4 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)]">{aiProposalBusy === proposal.id ? 'Saving…' : 'Undo accepted change'}</button> : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      </main>
    </AppShell>
  )
}
