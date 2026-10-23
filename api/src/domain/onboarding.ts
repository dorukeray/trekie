import type { Capacity } from './plan.ts'

export const ONBOARDING_STEPS = [
  'result',
  'definition',
  'commitments',
  'direction',
  'reality',
  'import',
  'plan',
  'complete',
] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export const COMMITMENT_TYPES = ['none', 'deadline', 'fixed_event'] as const
export type CommitmentType = (typeof COMMITMENT_TYPES)[number]

export const WORK_PERIODS = ['morning', 'midday', 'afternoon', 'evening'] as const
export type WorkPeriod = (typeof WORK_PERIODS)[number]

export const COMMON_BLOCKERS = [
  'unclear',
  'too-large',
  'missing-information',
  'avoidance',
  'other',
] as const
export type CommonBlocker = (typeof COMMON_BLOCKERS)[number]

export type OnboardingAnswers = {
  desiredResult: string
  definitionOfDone: string
  commitmentType: CommitmentType
  commitmentText: string
  fixedEventTitle: string
  fixedEventStartMinute: number | null
  fixedEventEndMinute: number | null
  primaryDirection: string
  bestWorkPeriod: WorkPeriod
  commonBlocker: CommonBlocker
  capacity: Capacity
  importChoice: 'skip' | 'connected'
}

export type OnboardingAnswerInput = Partial<OnboardingAnswers> & {
  desiredResult?: string
  definitionOfDone?: string
  commitmentType?: string
  bestWorkPeriod?: string
  commonBlocker?: string
  capacity?: string
  importChoice?: string
}

export type OnboardingProjectDraft = {
  name: string
  purpose: string
  desiredResult: string
  definitionOfDone: string
  nextAction: string
  taskDefinitionOfDone: string
}

export type OnboardingValidation =
  | {
      ok: true
      answers: OnboardingAnswers
      project: OnboardingProjectDraft
    }
  | {
      ok: false
    errors: Partial<Record<keyof OnboardingAnswers, string>>
  }

export type OnboardingStepValidation =
  | { ok: true }
  | { ok: false; errors: Partial<Record<keyof OnboardingAnswers, string>> }

const required = (value: string | undefined): value is string =>
  typeof value === 'string' && value.trim().length > 0

function normalized(value: string | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ')
}

function asNullableMinute(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null
}

/** The smallest honest executable action the first Project can start with. */
export function deriveFirstNextAction(desiredResult: string): string {
  const result = normalized(desiredResult)
  const boundedResult = result.slice(0, 440)
  return `Define the first concrete step toward ${boundedResult}`
}

export function deriveQuickStartAnswers(desiredResult: string): OnboardingAnswers {
  const result = normalized(desiredResult)
  return {
    ...emptyOnboardingAnswers(),
    desiredResult: result,
    definitionOfDone: 'The result is complete and ready to use.',
    primaryDirection: `Move ${result} forward with the smallest useful step.`,
  }
}

export function nextOnboardingStep(step: string): OnboardingStep {
  const index = ONBOARDING_STEPS.indexOf(step as OnboardingStep)
  if (index < 0) return 'result'
  return ONBOARDING_STEPS[index + 1] ?? 'complete'
}

export function emptyOnboardingAnswers(): OnboardingAnswers {
  return {
    desiredResult: '',
    definitionOfDone: '',
    commitmentType: 'none',
    commitmentText: '',
    fixedEventTitle: '',
    fixedEventStartMinute: null,
    fixedEventEndMinute: null,
    primaryDirection: '',
    bestWorkPeriod: 'morning',
    commonBlocker: 'unclear',
    capacity: 'normal',
    importChoice: 'skip',
  }
}

/** Validates only the boundary the user is advancing past. */
export function validateOnboardingStep(
  step: string,
  raw: OnboardingAnswerInput,
): OnboardingStepValidation {
  const merged = { ...emptyOnboardingAnswers(), ...raw }
  const errors: Partial<Record<keyof OnboardingAnswers, string>> = {}

  if (step === 'result' && !required(merged.desiredResult)) {
    errors.desiredResult = 'Describe what you are currently trying to complete.'
  }
  if (step === 'definition' && !required(merged.definitionOfDone)) {
    errors.definitionOfDone = 'Describe what done means for this work.'
  }
  if (step === 'commitments') {
    if (!COMMITMENT_TYPES.includes(merged.commitmentType as CommitmentType)) {
      errors.commitmentType = 'Choose whether there is a deadline or fixed commitment.'
    }
    if (merged.commitmentType === 'deadline' && !required(merged.commitmentText)) {
      errors.commitmentText = 'Describe the real deadline or commitment.'
    }
    if (merged.commitmentType === 'fixed_event') {
      if (!required(merged.fixedEventTitle)) {
        errors.fixedEventTitle = 'Name the fixed commitment.'
      }
      if (merged.fixedEventStartMinute === null) {
        errors.fixedEventStartMinute = 'Set when the fixed commitment starts.'
      }
      if (
        merged.fixedEventEndMinute === null ||
        (merged.fixedEventStartMinute !== null &&
          merged.fixedEventEndMinute <= merged.fixedEventStartMinute)
      ) {
        errors.fixedEventEndMinute = 'Set a fixed commitment that ends after it starts.'
      }
    }
  }
  if (step === 'direction' && !required(merged.primaryDirection)) {
    errors.primaryDirection = 'Name the result that matters most over the next several weeks.'
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true }
}

/**
 * Validates the complete answer set at the only consequential onboarding
 * boundary: creating the first Project and its executable plan. Intermediate
 * saves can keep partial answers, but this function never creates a partial
 * Project.
 */
export function validateOnboardingAnswers(
  raw: OnboardingAnswerInput,
): OnboardingValidation {
  const answers: OnboardingAnswers = {
    desiredResult: normalized(raw.desiredResult),
    definitionOfDone: normalized(raw.definitionOfDone),
    commitmentType: COMMITMENT_TYPES.includes(
      raw.commitmentType as CommitmentType,
    )
      ? (raw.commitmentType as CommitmentType)
      : 'none',
    commitmentText: normalized(raw.commitmentText),
    fixedEventTitle: normalized(raw.fixedEventTitle),
    fixedEventStartMinute: asNullableMinute(raw.fixedEventStartMinute),
    fixedEventEndMinute: asNullableMinute(raw.fixedEventEndMinute),
    primaryDirection: normalized(raw.primaryDirection),
    bestWorkPeriod: WORK_PERIODS.includes(raw.bestWorkPeriod as WorkPeriod)
      ? (raw.bestWorkPeriod as WorkPeriod)
      : 'morning',
    commonBlocker: COMMON_BLOCKERS.includes(raw.commonBlocker as CommonBlocker)
      ? (raw.commonBlocker as CommonBlocker)
      : 'unclear',
    capacity: ['high', 'normal', 'reduced'].includes(raw.capacity as string)
      ? (raw.capacity as Capacity)
      : 'normal',
    importChoice: raw.importChoice === 'connected' ? 'connected' : 'skip',
  }

  const errors: Partial<Record<keyof OnboardingAnswers, string>> = {}
  if (!required(answers.desiredResult)) {
    errors.desiredResult = 'Describe what you are currently trying to complete.'
  }
  if (!required(answers.definitionOfDone)) {
    errors.definitionOfDone = 'Describe what done means for this work.'
  }
  if (!required(answers.primaryDirection)) {
    errors.primaryDirection = 'Name the result that matters most over the next several weeks.'
  }

  if (answers.commitmentType === 'deadline' && !required(answers.commitmentText)) {
    errors.commitmentText = 'Describe the real deadline or commitment.'
  }
  if (answers.commitmentType === 'fixed_event') {
    if (!required(answers.fixedEventTitle)) {
      errors.fixedEventTitle = 'Name the fixed commitment.'
    }
    if (answers.fixedEventStartMinute === null) {
      errors.fixedEventStartMinute = 'Set when the fixed commitment starts.'
    }
    if (
      answers.fixedEventEndMinute === null ||
      (answers.fixedEventStartMinute !== null &&
        answers.fixedEventEndMinute <= answers.fixedEventStartMinute)
    ) {
      errors.fixedEventEndMinute = 'Set a fixed commitment that ends after it starts.'
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const nextAction = deriveFirstNextAction(answers.desiredResult)
  return {
    ok: true,
    answers,
    project: {
      name: answers.desiredResult.slice(0, 120),
      purpose: answers.primaryDirection,
      desiredResult: answers.desiredResult,
      definitionOfDone: answers.definitionOfDone,
      nextAction,
      taskDefinitionOfDone:
        'A concrete first step toward the desired result is written and ready to start.',
    },
  }
}
