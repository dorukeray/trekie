import { CAPACITY_DEFAULTS, CAPACITY_LABELS } from './plan.ts'
import type { Capacity } from './plan.ts'

export const PLAN_RECOMMENDATION_CONFIDENCES = ['high', 'medium', 'low'] as const
export type PlanRecommendationConfidence =
  (typeof PLAN_RECOMMENDATION_CONFIDENCES)[number]

export type PlanEvidenceItem = {
  readonly label: string
  readonly value: string
  readonly detail: string
}

export type ExplainableOverrideSummary = {
  readonly protectedWorkTitles: readonly string[]
  readonly reducedScope: string | null
  readonly excludedWorkTitles: readonly string[]
  readonly replacementOutcomeName: string | null
  readonly orderedWorkTitles: readonly string[]
}

export type ProposalBasedOn = {
  readonly acceptedPlanId: string
  readonly acceptedPlanRevision: number
  readonly inputFingerprint: string
}

export type ExplainablePlanRecommendationInput = {
  readonly capacity: Capacity
  readonly mainOutcomeName: string
  readonly currentTaskText: string
  readonly fixedConstraintMinutes: number
  readonly fixedConstraintCount: number
  readonly nextActionCount: number
  readonly durationMinutes: number
  readonly energyDemand: 'low' | 'medium' | 'high'
  readonly bufferMinutes: number
  readonly projectHealth: string
  readonly scheduleRiskCount: number
  readonly overrideSummary: ExplainableOverrideSummary
  readonly basedOn: ProposalBasedOn | null
  readonly inputFingerprint?: string
}

export type ExplainablePlanRecommendation = {
  readonly engine: 'deterministic_explainable_engine' | 'manual_fallback_engine'
  readonly inputFingerprint: string
  readonly recommendation: string
  readonly reason: string
  readonly evidence: readonly PlanEvidenceItem[]
  readonly effect: string
  readonly confidence: PlanRecommendationConfidence
  readonly reversalPath: string
  readonly manualFallback: {
    readonly available: true
    readonly reason: string
  }
  readonly overrideSummary: ExplainableOverrideSummary
  readonly basedOn: ProposalBasedOn | null
}

type FingerprintPrimitive = string | number | boolean | null
type FingerprintValue =
  | FingerprintPrimitive
  | readonly FingerprintValue[]
  | { readonly [key: string]: FingerprintValue }

export type PlanProposalFingerprintInput = {
  readonly acceptedPlanId: string | null
  readonly acceptedPlanRevision: number | null
  readonly capacity: string
  readonly mainProjectId: string
  readonly currentTaskText: string
  readonly projectHealth: string
  readonly eligibleOutcomeIds: readonly string[]
  readonly readyActionKeys: readonly string[]
  readonly manualSchedule: FingerprintValue
  readonly scheduleSummary: {
    readonly fixedMinutes: number
    readonly bufferMinutes: number
    readonly scheduledWorkMinutes: number
    readonly riskCount: number
  }
  readonly overrideSummary: ExplainableOverrideSummary
}

export function buildExplainablePlanRecommendation(
  input: ExplainablePlanRecommendationInput,
): ExplainablePlanRecommendation {
  const capacityDefaults = CAPACITY_DEFAULTS[input.capacity]
  const capacityLabel = CAPACITY_LABELS[input.capacity]
  const overrideDetail = overrideEvidence(input.overrideSummary)
  const fixedConstraintValue =
    input.fixedConstraintCount === 0
      ? 'None'
      : `${input.fixedConstraintCount} fixed, ${input.fixedConstraintMinutes} minutes`

  return {
    engine: 'deterministic_explainable_engine',
    inputFingerprint: input.inputFingerprint ?? input.basedOn?.inputFingerprint ?? fingerprintPlanProposalInputs({
      acceptedPlanId: null,
      acceptedPlanRevision: null,
      capacity: input.capacity,
      mainProjectId: input.mainOutcomeName,
      currentTaskText: input.currentTaskText,
      projectHealth: input.projectHealth,
      eligibleOutcomeIds: [],
      readyActionKeys: [],
      manualSchedule: null,
      scheduleSummary: {
        fixedMinutes: input.fixedConstraintMinutes,
        bufferMinutes: input.bufferMinutes,
        scheduledWorkMinutes: input.durationMinutes,
        riskCount: input.scheduleRiskCount,
      },
      overrideSummary: input.overrideSummary,
    }),
    recommendation: `Plan "${input.mainOutcomeName}" now, starting with "${input.currentTaskText}".`,
    reason: `${input.mainOutcomeName} is the best fit for ${capacityLabel.toLowerCase()} capacity because the next action is ready and the plan preserves explicit buffer.`,
    evidence: [
      {
        label: 'Capacity',
        value: capacityLabel,
        detail: `${capacityDefaults.envelopePercent}% planning envelope with at least ${capacityDefaults.minBufferPercent}% buffer.`,
      },
      {
        label: 'Main outcome',
        value: input.mainOutcomeName,
        detail: `Recommended work starts from the current next action: ${input.currentTaskText}.`,
      },
      {
        label: 'Fixed constraints',
        value: fixedConstraintValue,
        detail: 'Fixed events stay immovable and shape the available planning window.',
      },
      {
        label: 'Next actions',
        value: `${input.nextActionCount} ready`,
        detail: 'Only Projects with executable next actions were considered.',
      },
      {
        label: 'Duration and energy',
        value: `${input.durationMinutes} minutes, ${input.energyDemand} energy`,
        detail: `High-energy work is capped at ${capacityDefaults.maxHighEnergySessions} sessions for this capacity.`,
      },
      {
        label: 'Buffer',
        value: `${input.bufferMinutes} minutes`,
        detail: 'Buffer remains explicit so the plan can absorb normal drift.',
      },
      {
        label: 'Project health',
        value: input.projectHealth,
        detail: 'Project state, unfinished Tasks, and Workstreams influence continuity risk.',
      },
      {
        label: 'Overrides',
        value: overrideDetail.value,
        detail: overrideDetail.detail,
      },
    ],
    effect: `Accepting schedules ${input.durationMinutes} minutes for ${input.mainOutcomeName} and keeps ${input.bufferMinutes} minutes of buffer visible before anything becomes the accepted plan.`,
    confidence: confidenceFor(input),
    reversalPath:
      'Undo returns to the previously accepted plan; you can also rebuild and choose different overrides.',
    manualFallback: {
      available: true,
      reason:
        'No external AI runtime is required here; the deterministic recommendation is inspectable and the manual planning controls remain complete.',
    },
    overrideSummary: input.overrideSummary,
    basedOn: input.basedOn,
  }
}

export function manualPlanFallbackRecommendation(
  input: ExplainablePlanRecommendationInput,
): ExplainablePlanRecommendation {
  return {
    ...buildExplainablePlanRecommendation(input),
    engine: 'manual_fallback_engine',
    recommendation: `Manual plan for "${input.mainOutcomeName}" is available.`,
    reason:
      'The explainable recommendation could not be produced, so Trekie is preserving the complete manual planning path instead of inventing an AI result.',
    effect: `Manual scheduling can still prepare ${input.durationMinutes} minutes for ${input.mainOutcomeName}; accepting it still requires explicit acceptance.`,
    confidence: 'low',
    manualFallback: {
      available: true,
      reason:
        'Explainable proposal generation failed. The manual plan remains reviewable and accept-capable; no external AI result is being claimed.',
    },
  }
}

export function fingerprintPlanProposalInputs(
  input: PlanProposalFingerprintInput,
): string {
  return `plan-proposal-input-v1:${stableStringify(input)}`
}

export function proposalIsStale(input: {
  readonly proposalBasedOn: ProposalBasedOn | null
  readonly acceptedPlan: {
    readonly id: string
    readonly revision: number
    readonly inputFingerprint: string
  } | null
}): boolean {
  if (!input.proposalBasedOn) return false
  if (!input.acceptedPlan) return true
  return (
    input.proposalBasedOn.acceptedPlanId !== input.acceptedPlan.id ||
    input.proposalBasedOn.acceptedPlanRevision !== input.acceptedPlan.revision ||
    input.proposalBasedOn.inputFingerprint !== input.acceptedPlan.inputFingerprint
  )
}

function stableStringify(value: FingerprintValue): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (isFingerprintArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }

  const entries = Object.keys(value)
    .sort()
    .map((key) => {
      const item = value[key] ?? null
      return `${JSON.stringify(key)}:${stableStringify(item)}`
    })
  return `{${entries.join(',')}}`
}

function isFingerprintArray(value: object): value is readonly FingerprintValue[] {
  return Array.isArray(value)
}

function confidenceFor(
  input: ExplainablePlanRecommendationInput,
): PlanRecommendationConfidence {
  if (input.scheduleRiskCount > 1) return 'low'
  if (input.scheduleRiskCount === 1 || input.fixedConstraintCount === 0) return 'medium'
  return 'high'
}

function overrideEvidence(summary: ExplainableOverrideSummary): {
  readonly value: string
  readonly detail: string
} {
  const parts = [
    summary.protectedWorkTitles.length > 0
      ? `protected ${summary.protectedWorkTitles.join(', ')}`
      : null,
    summary.reducedScope ? `reduced to ${summary.reducedScope}` : null,
    summary.excludedWorkTitles.length > 0
      ? `excluded ${summary.excludedWorkTitles.join(', ')}`
      : null,
    summary.replacementOutcomeName
      ? `replaced with ${summary.replacementOutcomeName}`
      : null,
    summary.orderedWorkTitles.length > 0
      ? `reordered ${summary.orderedWorkTitles.join(' before ')}`
      : null,
  ].filter((part): part is string => part !== null)

  if (parts.length === 0) {
    return {
      value: 'None',
      detail: 'No manual override was applied before this proposal.',
    }
  }

  return {
    value: `${parts.length} applied`,
    detail: parts.join('; '),
  }
}
