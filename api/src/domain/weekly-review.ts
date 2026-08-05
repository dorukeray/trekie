export const WEEKLY_REVIEW_STEPS = [
  'process',
  'understand',
  'decide',
  'plan',
  'improve',
] as const
export type WeeklyReviewStep = (typeof WEEKLY_REVIEW_STEPS)[number]
export type WeeklyReviewStatus = WeeklyReviewStep | 'complete'

export const WEEKLY_REVIEW_PROCESS_DECISIONS = ['resolve', 'defer'] as const
export type WeeklyReviewProcessDecision =
  (typeof WEEKLY_REVIEW_PROCESS_DECISIONS)[number]

export const WEEKLY_REVIEW_COMMITMENT_DISPOSITIONS = [
  'active',
  'paused',
  'dropped',
  'waiting',
  'blocked',
  'at_risk',
] as const
export type WeeklyReviewCommitmentDisposition =
  (typeof WEEKLY_REVIEW_COMMITMENT_DISPOSITIONS)[number]

export const WEEKLY_REVIEW_CAPACITIES = ['high', 'normal', 'reduced'] as const
export type WeeklyReviewCapacity = (typeof WEEKLY_REVIEW_CAPACITIES)[number]

export type WeeklyReviewExperiment = {
  readonly title: string
  readonly hypothesis: string
  readonly measure: string
}

type ReviewValidation =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string }

function includes<T extends readonly string[]>(values: T, value: string): value is T[number] {
  return values.some((option) => option === value)
}

export function validateWeeklyReviewProcessDecision(input: {
  readonly decision: string
  readonly note: string
}): ReviewValidation {
  if (!includes(WEEKLY_REVIEW_PROCESS_DECISIONS, input.decision)) {
    return { ok: false, message: 'Choose whether to resolve or defer this item.' }
  }
  if (input.decision === 'resolve' && input.note.trim().length === 0) {
    return {
      ok: false,
      message: 'Describe the resolution before marking this item resolved.',
    }
  }
  return { ok: true }
}

export function validateWeeklyReviewCommitment(input: {
  readonly disposition: string
  readonly reason: string
}): ReviewValidation {
  if (!includes(WEEKLY_REVIEW_COMMITMENT_DISPOSITIONS, input.disposition)) {
    return { ok: false, message: 'Choose what happens to this commitment.' }
  }
  if (
    (input.disposition === 'paused' ||
      input.disposition === 'dropped' ||
      input.disposition === 'at_risk') &&
    input.reason.trim().length === 0
  ) {
    return { ok: false, message: 'Add a reason for this commitment decision.' }
  }
  return { ok: true }
}

export function validateWeeklyReviewCommit(input: {
  readonly processItemCount: number
  readonly decidedProcessItemCount: number
  readonly commitmentCount: number
  readonly decidedCommitmentCount: number
  readonly mainDirection: string
  readonly capacity: string
  readonly fixedConstraints: string
  readonly protectedCommitments: string
  readonly nextWorkdayFirstTask: string
  readonly experiment: WeeklyReviewExperiment | null
}): ReviewValidation {
  if (input.processItemCount !== input.decidedProcessItemCount) {
    return { ok: false, message: 'Resolve or defer every Process item.' }
  }
  if (input.commitmentCount !== input.decidedCommitmentCount) {
    return { ok: false, message: 'Decide what happens to every commitment.' }
  }
  if (input.mainDirection.trim().length === 0) {
    return { ok: false, message: 'Choose one weekly Main direction.' }
  }
  if (!includes(WEEKLY_REVIEW_CAPACITIES, input.capacity)) {
    return { ok: false, message: 'Choose the week’s expected capacity.' }
  }
  if (input.protectedCommitments.trim().length === 0) {
    return { ok: false, message: 'Name the protected commitment for the week.' }
  }
  if (input.nextWorkdayFirstTask.trim().length === 0) {
    return { ok: false, message: 'Add the next workday’s first Task.' }
  }
  if (input.experiment) {
    if (
      input.experiment.title.trim().length === 0 ||
      input.experiment.hypothesis.trim().length === 0 ||
      input.experiment.measure.trim().length === 0
    ) {
      return { ok: false, message: 'Complete the one weekly experiment.' }
    }
  }
  return { ok: true }
}

export function nextWeeklyReviewStep(step: WeeklyReviewStep): WeeklyReviewStatus {
  const index = WEEKLY_REVIEW_STEPS.indexOf(step)
  const next = WEEKLY_REVIEW_STEPS[index + 1]
  return next ?? 'complete'
}
