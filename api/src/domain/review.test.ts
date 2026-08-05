import { describe, expect, it } from 'vitest'
import {
  REVIEW_STEPS,
  nextReviewStep,
  validateDailyReviewClose,
  validateOpenLoopDecision,
} from './review.ts'

describe('Daily Review rules', () => {
  it('requires an explicit disposition for every open loop', () => {
    const result = validateOpenLoopDecision({
      disposition: 'carry_forward',
      resolution: '',
    })

    expect(result).toEqual({ ok: true, disposition: 'carry_forward' })
  })

  it('requires a note when resolving an open loop', () => {
    const result = validateOpenLoopDecision({
      disposition: 'resolve',
      resolution: '  ',
    })

    expect(result).toEqual({
      ok: false,
      message: 'Describe what changed before resolving this open loop.',
    })
  })

  it('does not close until tomorrow has an editable proposal', () => {
    const result = validateDailyReviewClose({
      hasMainOutcome: true,
      mainOutcomeDisposition: 'preserve',
      tomorrowOutcome: '',
      tomorrowFirstTask: 'Start the first task',
      tomorrowCapacity: 'normal',
      fixedCommitments: '',
      openLoopCount: 0,
      decidedLoopCount: 0,
    })

    expect(result).toEqual({
      ok: false,
      message: 'Add tomorrow’s proposed Main outcome.',
    })
  })

  it('advances one step at a time so an interrupted review resumes', () => {
    expect(nextReviewStep('summary')).toBe('open_loops')
    expect(nextReviewStep('open_loops')).toBe('tomorrow')
    expect(nextReviewStep('tomorrow')).toBe('complete')
    expect(REVIEW_STEPS).toEqual(['summary', 'open_loops', 'tomorrow'])
  })
})
