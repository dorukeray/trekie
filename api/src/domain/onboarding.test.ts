import { describe, expect, it } from 'vitest'
import {
  deriveFirstNextAction,
  deriveQuickStartAnswers,
  nextOnboardingStep,
  validateOnboardingAnswers,
} from './onboarding.ts'

describe('onboarding domain rules', () => {
  it('requires real work boundaries before producing an executable Project draft', () => {
    const result = validateOnboardingAnswers({
      desiredResult: '  Launch the first customer interview  ',
      definitionOfDone: 'The interview guide is ready and the session is booked.',
      commitmentType: 'none',
      primaryDirection: 'Make the first customer learning concrete.',
      bestWorkPeriod: 'morning',
      commonBlocker: 'unclear',
      capacity: 'normal',
      importChoice: 'skip',
    })

    expect(result).toEqual({
      ok: true,
      answers: {
        desiredResult: 'Launch the first customer interview',
        definitionOfDone: 'The interview guide is ready and the session is booked.',
        commitmentType: 'none',
        commitmentText: '',
        fixedEventTitle: '',
        fixedEventStartMinute: null,
        fixedEventEndMinute: null,
        primaryDirection: 'Make the first customer learning concrete.',
        bestWorkPeriod: 'morning',
        commonBlocker: 'unclear',
        capacity: 'normal',
        importChoice: 'skip',
      },
      project: {
        name: 'Launch the first customer interview',
        purpose: 'Make the first customer learning concrete.',
        desiredResult: 'Launch the first customer interview',
        definitionOfDone: 'The interview guide is ready and the session is booked.',
        nextAction: 'Define the first concrete step toward Launch the first customer interview',
        taskDefinitionOfDone:
          'A concrete first step toward the desired result is written and ready to start.',
      },
    })
  })

  it('rejects a fixed commitment without a bounded event', () => {
    const result = validateOnboardingAnswers({
      desiredResult: 'Prepare the launch review',
      definitionOfDone: 'The review agenda is ready.',
      commitmentType: 'fixed_event',
      fixedEventTitle: 'Launch review',
      fixedEventStartMinute: 14 * 60,
      fixedEventEndMinute: 14 * 60,
      primaryDirection: 'Prepare for the review.',
      bestWorkPeriod: 'afternoon',
      commonBlocker: 'missing-information',
      capacity: 'reduced',
      importChoice: 'skip',
    })

    expect(result).toEqual({
      ok: false,
      errors: {
        fixedEventEndMinute: 'Set a fixed commitment that ends after it starts.',
      },
    })
  })

  it('keeps progress ordered and derives the first action without asking for project administration', () => {
    expect(nextOnboardingStep('result')).toBe('definition')
    expect(nextOnboardingStep('definition')).toBe('commitments')
    expect(nextOnboardingStep('import')).toBe('plan')
    expect(nextOnboardingStep('plan')).toBe('complete')
    expect(deriveFirstNextAction('  Build a launch plan  ')).toBe(
      'Define the first concrete step toward Build a launch plan',
    )
  })

  it('derives an honest starting structure from one short result', () => {
    expect(deriveQuickStartAnswers('  Prepare the customer interview  ')).toEqual({
      desiredResult: 'Prepare the customer interview',
      definitionOfDone: 'The result is complete and ready to use.',
      commitmentType: 'none',
      commitmentText: '',
      fixedEventTitle: '',
      fixedEventStartMinute: null,
      fixedEventEndMinute: null,
      primaryDirection:
        'Move Prepare the customer interview forward with the smallest useful step.',
      bestWorkPeriod: 'morning',
      commonBlocker: 'unclear',
      capacity: 'normal',
      importChoice: 'skip',
    })
  })
})
