import { describe, expect, it } from 'vitest'
import {
  WEEKLY_REVIEW_STEPS,
  nextWeeklyReviewStep,
  validateWeeklyReviewCommit,
  validateWeeklyReviewCommitment,
  validateWeeklyReviewProcessDecision,
} from './weekly-review.ts'

describe('Weekly Review rules', () => {
  it('keeps the five stages in order and resumable', () => {
    expect(WEEKLY_REVIEW_STEPS).toEqual([
      'process',
      'understand',
      'decide',
      'plan',
      'improve',
    ])
    expect(nextWeeklyReviewStep('process')).toBe('understand')
    expect(nextWeeklyReviewStep('understand')).toBe('decide')
    expect(nextWeeklyReviewStep('decide')).toBe('plan')
    expect(nextWeeklyReviewStep('plan')).toBe('improve')
    expect(nextWeeklyReviewStep('improve')).toBe('complete')
  })

  it('requires an explicit outcome for every Process item', () => {
    expect(
      validateWeeklyReviewProcessDecision({
        decision: 'resolve',
        note: '',
      }),
    ).toEqual({
      ok: false,
      message: 'Describe the resolution before marking this item resolved.',
    })
  })

  it('requires a reason for pausing, dropping, or marking a commitment at risk', () => {
    expect(
      validateWeeklyReviewCommitment({
        disposition: 'at_risk',
        reason: '  ',
      }),
    ).toEqual({
      ok: false,
      message: 'Add a reason for this commitment decision.',
    })
  })

  it('requires one Main direction and one explicit experiment choice to commit', () => {
    expect(
      validateWeeklyReviewCommit({
        processItemCount: 1,
        decidedProcessItemCount: 1,
        commitmentCount: 1,
        decidedCommitmentCount: 1,
        mainDirection: '',
        capacity: 'normal',
        fixedConstraints: 'Partner call Tuesday',
        protectedCommitments: 'Ship the smallest slice',
        nextWorkdayFirstTask: 'Open the first task',
        experiment: null,
      }),
    ).toEqual({
      ok: false,
      message: 'Choose one weekly Main direction.',
    })
  })

  it('accepts a deliberate no-experiment choice without inventing one', () => {
    expect(
      validateWeeklyReviewCommit({
        processItemCount: 0,
        decidedProcessItemCount: 0,
        commitmentCount: 0,
        decidedCommitmentCount: 0,
        mainDirection: 'Finish the smallest valuable slice',
        capacity: 'reduced',
        fixedConstraints: '',
        protectedCommitments: 'Finish the smallest valuable slice',
        nextWorkdayFirstTask: 'Open the first task',
        experiment: null,
      }),
    ).toEqual({ ok: true })
  })
})
