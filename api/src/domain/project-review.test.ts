import { describe, expect, it } from 'vitest'
import {
  PROJECT_REVIEW_DECISIONS,
  PROJECT_REVIEW_END_OUTCOMES,
  PROJECT_REVIEW_TRIGGERS,
  validateProjectReview,
} from './project-review.ts'

describe('Project Review rules', () => {
  it('accepts Continue only when the reviewed Project has a valid next action', () => {
    const result = validateProjectReview({
      trigger: 'next_action',
      decision: 'continue',
      nextAction: 'Send the revised brief for review',
      restartCondition: '',
      reviewDate: '',
      endOutcome: '',
    })

    expect(result).toEqual({
      ok: true,
      draft: expect.objectContaining({
        decision: 'continue',
        nextAction: 'Send the revised brief for review',
      }),
    })
  })

  it('rejects Continue when the next action is blank', () => {
    const result = validateProjectReview({
      trigger: 'scope',
      decision: 'continue',
      nextAction: '   ',
      restartCondition: '',
      reviewDate: '',
      endOutcome: '',
    })

    expect(result).toEqual({
      ok: false,
      errors: { nextAction: expect.stringContaining('next action') },
    })
  })

  it('requires the revised smallest result when scope is the drift trigger', () => {
    const result = validateProjectReview({
      trigger: 'scope',
      decision: 'continue',
      nextAction: 'Choose the smaller slice',
      revisedResult: '   ',
      restartCondition: '',
      reviewDate: '',
      endOutcome: '',
    })

    expect(result).toEqual({
      ok: false,
      errors: { revisedResult: expect.stringContaining('smallest valuable result') },
    })
  })

  it('requires a restart condition or review date when pausing', () => {
    const result = validateProjectReview({
      trigger: 'deadline',
      decision: 'pause',
      nextAction: '',
      restartCondition: '',
      reviewDate: '',
      endOutcome: '',
    })

    expect(result).toEqual({
      ok: false,
      errors: { pause: expect.stringContaining('restart condition') },
    })
  })

  it('accepts a pause with a dated review even without a restart condition', () => {
    const result = validateProjectReview({
      trigger: 'health',
      decision: 'pause',
      nextAction: '',
      restartCondition: '',
      reviewDate: '2026-08-20',
      endOutcome: '',
    })

    expect(result).toEqual({
      ok: true,
      draft: expect.objectContaining({
        decision: 'pause',
        reviewDate: '2026-08-20',
      }),
    })
  })

  it('requires an explicit terminal outcome when ending', () => {
    const result = validateProjectReview({
      trigger: 'assumptions',
      decision: 'end',
      nextAction: '',
      restartCondition: '',
      reviewDate: '',
      endOutcome: '',
    })

    expect(result).toEqual({
      ok: false,
      errors: { endOutcome: expect.stringContaining('Completed or Abandoned') },
    })
  })

  it('keeps the review vocabulary explicit and closed', () => {
    expect(PROJECT_REVIEW_TRIGGERS).toEqual([
      'scope',
      'assumptions',
      'deadline',
      'health',
      'decision',
      'next_action',
    ])
    expect(PROJECT_REVIEW_DECISIONS).toEqual(['continue', 'pause', 'end'])
    expect(PROJECT_REVIEW_END_OUTCOMES).toEqual(['completed', 'abandoned'])
  })
})
