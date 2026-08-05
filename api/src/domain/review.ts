export const REVIEW_STEPS = ['summary', 'open_loops', 'tomorrow'] as const
export type ReviewStep = (typeof REVIEW_STEPS)[number]
export type ReviewStatus = ReviewStep | 'complete'

export const REVIEW_LOOP_DISPOSITIONS = ['resolve', 'carry_forward'] as const
export type ReviewLoopDisposition = (typeof REVIEW_LOOP_DISPOSITIONS)[number]

export const REVIEW_MAIN_OUTCOME_DISPOSITIONS = [
  'preserve',
  'move',
  'drop',
  'none',
] as const
export type ReviewMainOutcomeDisposition =
  (typeof REVIEW_MAIN_OUTCOME_DISPOSITIONS)[number]

export const REVIEW_CAPACITIES = ['high', 'normal', 'reduced'] as const
export type ReviewCapacity = (typeof REVIEW_CAPACITIES)[number]

type ReviewValidation =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string }

type OpenLoopDecisionValidation =
  | {
      readonly ok: true
      readonly disposition: ReviewLoopDisposition
      readonly resolution?: string
    }
  | { readonly ok: false; readonly message: string }

function isLoopDisposition(value: string): value is ReviewLoopDisposition {
  return REVIEW_LOOP_DISPOSITIONS.some((option) => option === value)
}

function isReviewCapacity(value: string): value is ReviewCapacity {
  return REVIEW_CAPACITIES.some((option) => option === value)
}

function isMainOutcomeDisposition(
  value: string,
): value is ReviewMainOutcomeDisposition {
  return REVIEW_MAIN_OUTCOME_DISPOSITIONS.some((option) => option === value)
}

export function validateOpenLoopDecision(input: {
  readonly disposition: string
  readonly resolution: string
}): OpenLoopDecisionValidation {
  if (!isLoopDisposition(input.disposition)) {
    return { ok: false, message: 'Choose whether to resolve or carry forward this open loop.' }
  }

  const disposition = input.disposition
  const resolution = input.resolution.trim()
  if (disposition === 'resolve' && resolution.length === 0) {
    return {
      ok: false,
      message: 'Describe what changed before resolving this open loop.',
    }
  }

  return resolution.length > 0
    ? { ok: true, disposition, resolution }
    : { ok: true, disposition }
}

export function validateDailyReviewClose(input: {
  readonly hasMainOutcome: boolean
  readonly mainOutcomeDisposition: string
  readonly tomorrowOutcome: string
  readonly tomorrowFirstTask: string
  readonly tomorrowCapacity: string
  readonly fixedCommitments: string
  readonly openLoopCount: number
  readonly decidedLoopCount: number
}): ReviewValidation {
  if (!isMainOutcomeDisposition(input.mainOutcomeDisposition)) {
    return { ok: false, message: 'Choose what happens to today’s Main outcome.' }
  }
  if (input.hasMainOutcome && input.mainOutcomeDisposition === 'none') {
    return { ok: false, message: 'Choose what happens to today’s Main outcome.' }
  }
  if (!input.hasMainOutcome && input.mainOutcomeDisposition !== 'none') {
    return { ok: false, message: 'There is no Main outcome to carry into tomorrow.' }
  }
  if (input.mainOutcomeDisposition.trim().length === 0) {
    return { ok: false, message: 'Choose what happens to today’s Main outcome.' }
  }
  if (input.openLoopCount !== input.decidedLoopCount) {
    return { ok: false, message: 'Decide what to do with every open loop.' }
  }
  if (input.tomorrowOutcome.trim().length === 0) {
    return { ok: false, message: 'Add tomorrow’s proposed Main outcome.' }
  }
  if (input.tomorrowFirstTask.trim().length === 0) {
    return { ok: false, message: 'Add tomorrow’s proposed first Task.' }
  }
  if (!isReviewCapacity(input.tomorrowCapacity)) {
    return { ok: false, message: 'Choose tomorrow’s expected capacity.' }
  }
  return { ok: true }
}

export function nextReviewStep(step: ReviewStep): ReviewStatus {
  const index = REVIEW_STEPS.indexOf(step)
  const next = REVIEW_STEPS[index + 1]
  return next ?? 'complete'
}
