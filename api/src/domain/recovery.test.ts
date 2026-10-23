import { describe, expect, it } from 'vitest'
import {
  chooseSmallProject,
  hasElapsedAbsence,
  recoveryCopy,
  recoveryRecommendation,
  validateRecoveryDecision,
} from './recovery.ts'

describe('Recovery Today rules', () => {
  it('chooses the first active Project with a valid action', () => {
    expect(
      chooseSmallProject([
        { status: 'blocked', hasValidNextAction: true },
        { status: 'active', hasValidNextAction: true },
        { status: 'active', hasValidNextAction: false },
      ]),
    ).toEqual({ status: 'active', hasValidNextAction: true })
  })

  it('does not choose a Project without a valid next action', () => {
    expect(chooseSmallProject([{ status: 'active', hasValidNextAction: false }])).toBeNull()
  })

  it('does not promote a paused, waiting, or blocked Project into the primary action', () => {
    expect(
      chooseSmallProject([
        { status: 'paused', hasValidNextAction: true },
        { status: 'waiting', hasValidNextAction: true },
        { status: 'blocked', hasValidNextAction: true },
      ]),
    ).toBeNull()
  })

  it('requires three inactive calendar days before treating a return as an absence', () => {
    expect(
      hasElapsedAbsence({
        today: '2026-08-05',
        lastTouchedAt: '2026-08-04T12:00:00.000Z',
        lastProgressAt: '2026-08-04T12:30:00.000Z',
      }),
    ).toBe(false)
    expect(
      hasElapsedAbsence({
        today: '2026-08-08',
        lastTouchedAt: '2026-08-04T12:00:00.000Z',
        lastProgressAt: '2026-08-04T12:30:00.000Z',
      }),
    ).toBe(true)
  })

  it('marks missing actions for reduction and blocked states for a decision', () => {
    expect(
      recoveryRecommendation({
        status: 'active',
        hasValidNextAction: false,
        hasOpenDecision: false,
      }),
    ).toBe('reduce')
    expect(
      recoveryRecommendation({
        status: 'blocked',
        hasValidNextAction: true,
        hasOpenDecision: false,
      }),
    ).toBe('decide')
  })

  it('requires a concrete next action before continue or reduce', () => {
    expect(
      validateRecoveryDecision({ action: 'continue', currentNextAction: null }).ok,
    ).toBe(false)
    expect(
      validateRecoveryDecision({ action: 'reduce', currentNextAction: 'old', nextAction: '  ' }).ok,
    ).toBe(false)
    expect(
      validateRecoveryDecision({
        action: 'reduce',
        currentNextAction: 'old',
        nextAction: 'write the first paragraph',
      }),
    ).toEqual({
      ok: true,
      action: 'reduce',
      nextAction: 'write the first paragraph',
      reason: null,
      summary: null,
    })
  })

  it('requires an explicit pause reason and end summary', () => {
    expect(validateRecoveryDecision({ action: 'pause', currentNextAction: 'x' }).ok).toBe(false)
    expect(validateRecoveryDecision({ action: 'end', currentNextAction: 'x' }).ok).toBe(false)
    expect(
      validateRecoveryDecision({
        action: 'pause',
        currentNextAction: 'x',
        reason: 'Waiting for a clearer constraint',
      }),
    ).toMatchObject({ ok: true, action: 'pause', reason: 'Waiting for a clearer constraint' })
  })

  it('uses neutral copy without absence-as-failure framing', () => {
    const copy = recoveryCopy()
    expect(`${copy.title} ${copy.description} ${copy.planDescription}`).not.toMatch(
      /failure|debt|streak|overdue|catch up/i,
    )
  })
})
