import { validateNextAction } from './project.ts'

export const PROJECT_REVIEW_TRIGGERS = [
  'scope',
  'assumptions',
  'deadline',
  'health',
  'decision',
  'next_action',
] as const
export type ProjectReviewTrigger = (typeof PROJECT_REVIEW_TRIGGERS)[number]

export const PROJECT_REVIEW_DECISIONS = ['continue', 'pause', 'end'] as const
export type ProjectReviewDecision = (typeof PROJECT_REVIEW_DECISIONS)[number]

export const PROJECT_REVIEW_END_OUTCOMES = ['completed', 'abandoned'] as const
export type ProjectReviewEndOutcome = (typeof PROJECT_REVIEW_END_OUTCOMES)[number]

export type ProjectReviewDraft = Readonly<{
  trigger: ProjectReviewTrigger
  decision: ProjectReviewDecision
  revisedResult: string
  centralBlocker: string
  removedScope: string
  nextAction: string
  restartCondition: string
  reviewDate: string
  endOutcome: ProjectReviewEndOutcome | ''
}>

export type ProjectReviewValidation =
  | { readonly ok: true; readonly draft: ProjectReviewDraft }
  | {
      readonly ok: false
      readonly errors: Partial<
        Record<'trigger' | 'decision' | 'revisedResult' | 'nextAction' | 'pause' | 'endOutcome', string>
      >
    }

function isOneOf<T extends readonly string[]>(values: T, value: string): value is T[number] {
  return values.some((candidate) => candidate === value)
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function validateProjectReview(input: {
  readonly trigger: string
  readonly decision: string
  readonly revisedResult?: string
  readonly centralBlocker?: string
  readonly removedScope?: string
  readonly nextAction: string
  readonly restartCondition: string
  readonly reviewDate: string
  readonly endOutcome: string
}): ProjectReviewValidation {
  const errors: Partial<
    Record<'trigger' | 'decision' | 'revisedResult' | 'nextAction' | 'pause' | 'endOutcome', string>
  > = {}
  if (!isOneOf(PROJECT_REVIEW_TRIGGERS, input.trigger)) {
    errors.trigger = 'Choose what became unreliable before reviewing the Project.'
  }
  if (!isOneOf(PROJECT_REVIEW_DECISIONS, input.decision)) {
    errors.decision = 'Choose whether to continue, pause, or end the Project.'
  }

  const trigger = isOneOf(PROJECT_REVIEW_TRIGGERS, input.trigger)
    ? input.trigger
    : null
  const decision = isOneOf(PROJECT_REVIEW_DECISIONS, input.decision)
    ? input.decision
    : null
  const nextAction = input.nextAction.trim()
  if (decision === 'continue' && !validateNextAction(nextAction).ok) {
    errors.nextAction = 'Continue requires a valid next action.'
  }
  if (trigger === 'scope' && input.revisedResult?.trim().length === 0) {
    errors.revisedResult = 'Scope changes require a revised smallest valuable result.'
  }

  const restartCondition = input.restartCondition.trim()
  const reviewDate = input.reviewDate.trim()
  if (decision === 'pause' && restartCondition.length === 0 && reviewDate.length === 0) {
    errors.pause = 'Pause requires a restart condition or Review date.'
  } else if (decision === 'pause' && reviewDate.length > 0 && !isDate(reviewDate)) {
    errors.pause = 'Review date must be a real date in YYYY-MM-DD format.'
  }

  const endOutcome = isOneOf(PROJECT_REVIEW_END_OUTCOMES, input.endOutcome)
    ? input.endOutcome
    : ''
  if (decision === 'end' && endOutcome === '') {
    errors.endOutcome = 'End requires choosing Completed or Abandoned.'
  }

  if (Object.keys(errors).length > 0 || trigger === null || decision === null) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    draft: {
      trigger,
      decision,
      revisedResult: input.revisedResult?.trim() ?? '',
      centralBlocker: input.centralBlocker?.trim() ?? '',
      removedScope: input.removedScope?.trim() ?? '',
      nextAction,
      restartCondition,
      reviewDate,
      endOutcome,
    },
  }
}

export function projectPauseReason(input: {
  readonly restartCondition: string
  readonly reviewDate: string
}): string {
  const parts = [
    input.restartCondition.trim(),
    input.reviewDate.trim() ? `Review on ${input.reviewDate.trim()}` : '',
  ].filter((part) => part.length > 0)
  return parts.join(' · ')
}
