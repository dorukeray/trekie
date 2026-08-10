export const TRIAL_DAYS = 14
export const DAY_MS = 24 * 60 * 60 * 1000

export type CommercialAccess = 'full' | 'read_only'
export type ReminderSurface = 'none' | 'today' | 'paywall'

export function calculateTrialEnd(startedAt: Date): Date {
  return new Date(startedAt.getTime() + TRIAL_DAYS * DAY_MS)
}

export function daysRemaining(
  startedAt: Date,
  endsAt: Date,
  now: Date,
): number {
  if (now.getTime() < startedAt.getTime()) return TRIAL_DAYS
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS))
}

export function commercialAccess(input: {
  eligible: boolean
  trialEndsAt: Date | null
  now: Date
  subscriptionActive?: boolean
}): CommercialAccess {
  if (input.subscriptionActive) return 'full'
  if (!input.eligible || !input.trialEndsAt || input.now >= input.trialEndsAt) {
    return 'read_only'
  }
  return 'full'
}

export function reminderSurface(input: {
  access: CommercialAccess
  trialDaysRemaining: number
  activeFocus: boolean
}): ReminderSurface {
  if (input.activeFocus) return 'none'
  if (input.access === 'read_only') return 'paywall'
  if (input.trialDaysRemaining <= 12) return 'today'
  return 'none'
}
