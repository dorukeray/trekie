import { Link } from '@tanstack/react-router'

export type CommercialView = {
  id: string
  revision: number
  eligible: boolean
  state: string
  access: 'full' | 'read_only'
  trialStartedAt: string | null
  trialEndsAt: string | null
  trialDaysRemaining: number
  planInterval: 'monthly' | 'annual' | null
  amountCents: number | null
  currency: string
  currentPeriodEndsAt: string | null
  cancelAtPeriodEnd: boolean
  cancelledAt: string | null
  renewalAmount: string | null
  renewalInterval: 'monthly' | 'annual' | null
  renewalDate: string | null
  testMode: boolean
  providerMessage: string
}

export function formatCommercialDate(value: string | null): string {
  if (!value) return 'Not set'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function TrialStatusNotice({ entitlement }: { entitlement: CommercialView }) {
  if (entitlement.access === 'read_only') return null
  if (entitlement.state !== 'trial_active') return null

  return (
    <aside
      aria-label="Trial status"
      className="mb-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <p className="text-[length:var(--text-sm)] font-medium">
        Trial: {entitlement.trialDaysRemaining} {entitlement.trialDaysRemaining === 1 ? 'day' : 'days'} remaining
      </p>
      <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        Complete product access ends on {formatCommercialDate(entitlement.trialEndsAt)}. Your saved work stays yours.
      </p>
      <Link to="/settings" className="mt-2 inline-flex min-h-[44px] items-center text-[length:var(--text-sm)] underline">
        View trial and subscription
      </Link>
    </aside>
  )
}
