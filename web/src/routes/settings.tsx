import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AppShell } from '../components/app-shell.tsx'
import { formatCommercialDate, type CommercialView } from '../components/commercial.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

type Receipt = Awaited<ReturnType<typeof trpcClient.commercial.listReceipts.query>>[number]

export const Route = createFileRoute('/settings')({
  loader: async () => {
    const [user, entitlement, receipts] = await Promise.all([
      queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.getEntitlement.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.listReceipts.queryOptions()),
    ])
    if (!user) throw new Error('Sign-in required')
    return { user, entitlement: entitlement as CommercialView, receipts: receipts as Receipt[] }
  },
  component: SettingsPage,
})

function SettingsPage() {
  const { user, entitlement: initialEntitlement, receipts } = Route.useLoaderData()
  const [entitlement, setEntitlement] = useState(initialEntitlement)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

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
          <p className="text-[var(--color-text-secondary)]">Export the retained commercial record in Trekie JSON format. Account deletion and broader workspace export follow the recoverable data controls in the next data-management slice.</p>
          <a href="/export" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Export retained data</a>
        </section>
      </main>
    </AppShell>
  )
}
