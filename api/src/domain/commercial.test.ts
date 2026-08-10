import { describe, expect, it } from 'vitest'
import {
  DAY_MS,
  TRIAL_DAYS,
  calculateTrialEnd,
  commercialAccess,
  daysRemaining,
  reminderSurface,
} from './commercial.ts'

const start = new Date('2026-08-10T09:30:00.000Z')

describe('commercial domain rules', () => {
  it('gives an eligible account exactly fourteen complete days', () => {
    const end = calculateTrialEnd(start)

    expect(end.toISOString()).toBe('2026-08-24T09:30:00.000Z')
    expect(daysRemaining(start, end, start)).toBe(TRIAL_DAYS)
    expect(daysRemaining(start, end, new Date(end.getTime() - 1))).toBe(1)
    expect(daysRemaining(start, end, end)).toBe(0)
  })

  it('keeps the full product available during trial and makes expiry read-only', () => {
    const end = calculateTrialEnd(start)

    expect(commercialAccess({ eligible: true, trialEndsAt: end, now: new Date(end.getTime() - DAY_MS) })).toBe('full')
    expect(commercialAccess({ eligible: true, trialEndsAt: end, now: end })).toBe('read_only')
    expect(commercialAccess({ eligible: false, trialEndsAt: null, now: start })).toBe('read_only')
  })

  it('never schedules a reminder inside Active Focus', () => {
    expect(reminderSurface({ access: 'full', trialDaysRemaining: 7, activeFocus: true })).toBe('none')
    expect(reminderSurface({ access: 'full', trialDaysRemaining: 7, activeFocus: false })).toBe('today')
    expect(reminderSurface({ access: 'read_only', trialDaysRemaining: 0, activeFocus: false })).toBe('paywall')
  })
})
