import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { AppShell } from '../components/app-shell.tsx'
import { formatCommercialDate, type CommercialView } from '../components/commercial.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

const PLAN_OPTIONS = [
  { value: 'annual', label: 'Annual', price: '$180 per year', detail: 'Recommended value' },
  { value: 'monthly', label: 'Monthly', price: '$18 per month', detail: 'Change or cancel before renewal' },
] as const

type PlanInterval = (typeof PLAN_OPTIONS)[number]['value']
type Checkout = Awaited<ReturnType<typeof trpcClient.commercial.startCheckout.mutate>>

export const Route = createFileRoute('/paywall')({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo:
      typeof search.returnTo === 'string' && search.returnTo.startsWith('/') && !search.returnTo.startsWith('//')
        ? search.returnTo
        : '/today',
  }),
  loader: async () => {
    const [user, entitlement] = await Promise.all([
      queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.getEntitlement.queryOptions()),
    ])
    if (!user) throw new Error('Sign-in required')
    return { user, entitlement: entitlement as CommercialView }
  },
  component: PaywallPage,
})

function PaywallPage() {
  const { user, entitlement: initialEntitlement } = Route.useLoaderData()
  const { returnTo } = Route.useSearch()
  const navigate = useNavigate()
  const [entitlement, setEntitlement] = useState(initialEntitlement)
  const [selectedPlan, setSelectedPlan] = useState<PlanInterval | null>(null)
  const [checkout, setCheckout] = useState<Checkout | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function openCheckout() {
    if (!selectedPlan) return
    setBusy(true)
    setMessage(null)
    try {
      const created = await trpcClient.commercial.startCheckout.mutate({
        planInterval: selectedPlan,
        idempotencyKey: crypto.randomUUID(),
        returnTo,
      })
      setCheckout(created)
    } catch (cause) {
      setMessage(cause instanceof TRPCClientError ? cause.message : 'Checkout could not start. Nothing changed; try again.')
    } finally {
      setBusy(false)
    }
  }

  async function finish(outcome: 'success' | 'failure' | 'cancelled') {
    if (!checkout) return
    setBusy(true)
    setMessage(null)
    try {
      const result = await trpcClient.commercial.finishCheckout.mutate({
        checkoutId: checkout.id,
        outcome,
      })
      setCheckout(result.checkout as Checkout)
      setEntitlement(result.entitlement as CommercialView)
      if (outcome === 'success') {
        await queryClient.invalidateQueries({ queryKey: [['commercial']] })
        await navigate({ href: returnTo })
      } else if (outcome === 'failure') {
        setMessage('Checkout failed. No subscription was created and your work was preserved. You can safely retry.')
      } else {
        setMessage('Checkout cancelled. No subscription was created and your work was preserved.')
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Checkout status could not be confirmed. Check Subscription settings before retrying.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell email={user.email} inboxCount={0}>
      <main aria-labelledby="paywall-title" className="max-w-[720px] space-y-8">
        <header>
          <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Subscription</p>
          <h1 id="paywall-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Keep your work continuity.</h1>
          <p className="mt-3 text-[var(--color-text-secondary)]">
            Your trial has ended. Your Projects, sessions, Notes, and saved plans remain in your workspace while you choose what to do next.
          </p>
        </header>

        <section aria-labelledby="value-heading" className="space-y-3">
          <h2 id="value-heading" className="text-[length:var(--text-xl)] font-semibold">What Trekie keeps together</h2>
          <p className="text-[var(--color-text-secondary)]">Know what matters. Start the work. Never lose the thread.</p>
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Your saved continuity is retained; Trekie does not use inflated counters or urgency to make this choice.</p>
        </section>

        <section aria-labelledby="plans-heading" className="space-y-3">
          <h2 id="plans-heading" className="text-[length:var(--text-xl)] font-semibold">Choose one complete plan</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {PLAN_OPTIONS.map((option) => (
              <label key={option.value} className="block cursor-pointer rounded-[var(--radius-card)] border border-[var(--color-border)] p-4 has-[:checked]:border-[var(--color-border-strong)]">
                <input
                  type="radio"
                  name="plan"
                  value={option.value}
                  checked={selectedPlan === option.value}
                  onChange={() => setSelectedPlan(option.value)}
                  className="mr-2"
                />
                <span className="font-medium">{option.label}</span>
                {option.value === 'annual' ? <span className="ml-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{option.detail}</span> : null}
                <span className="mt-2 block text-[length:var(--text-xl)] font-semibold">{option.price}</span>
                <span className="mt-1 block text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{option.detail}</span>
              </label>
            ))}
          </div>
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Fair-use AI is included when available. Cancellation stops renewal and keeps access through the paid period. No add-ons or separate AI charge.</p>
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{entitlement.providerMessage}</p>
        </section>

        {message ? <p role="alert" aria-live="polite" className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">{message}</p> : null}

        {!checkout ? (
          <button type="button" disabled={!selectedPlan || busy} onClick={() => void openCheckout()} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 font-medium text-[var(--color-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50">
            {selectedPlan ? `Continue with ${selectedPlan}` : 'Choose a plan to continue'}
          </button>
        ) : checkout.status === 'created' ? (
          <section aria-labelledby="checkout-heading" className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-strong)] p-5">
            <h2 id="checkout-heading" className="text-[length:var(--text-xl)] font-semibold">Test checkout</h2>
            <p className="text-[var(--color-text-secondary)]">This local test path records your selected plan without contacting a payment provider. It returns you to {returnTo === '/focus' ? 'Focus' : 'your interrupted destination'} after success.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => void finish('success')} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Complete test checkout</button>
              <button type="button" disabled={busy} onClick={() => void finish('failure')} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Simulate failed payment</button>
              <button type="button" disabled={busy} onClick={() => void finish('cancelled')} className="min-h-[44px] rounded-[var(--radius-control)] px-4 underline">Cancel checkout</button>
            </div>
          </section>
        ) : checkout.status === 'failed' ? (
          <section aria-labelledby="retry-heading" className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
            <h2 id="retry-heading" className="text-[length:var(--text-xl)] font-semibold">Checkout needs a retry</h2>
            <p className="text-[var(--color-text-secondary)]">No duplicate subscription was created. Your saved work and trial record were preserved.</p>
            <button type="button" onClick={() => setCheckout(null)} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Try checkout again</button>
          </section>
        ) : checkout.status === 'cancelled' ? (
          <section aria-labelledby="cancelled-heading" className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
            <h2 id="cancelled-heading" className="text-[length:var(--text-xl)] font-semibold">Checkout cancelled</h2>
            <p className="text-[var(--color-text-secondary)]">Nothing changed. You can return to your saved workspace or choose a plan later.</p>
            <button type="button" onClick={() => void navigate({ href: returnTo })} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Return to work</button>
          </section>
        ) : null}

        <nav aria-label="Subscription alternatives" className="flex flex-wrap gap-4 text-[length:var(--text-sm)]">
          <a href="/export" className="underline">Export retained data</a>
          <a href="/settings" className="underline">Account and subscription settings</a>
        </nav>
        {entitlement.trialEndsAt ? <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Trial ended on {formatCommercialDate(entitlement.trialEndsAt)}.</p> : null}
      </main>
    </AppShell>
  )
}
