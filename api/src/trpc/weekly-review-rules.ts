import { TRPCError } from '@trpc/server'
import {
  nextWeeklyReviewStep,
  validateWeeklyReviewCommitment,
  validateWeeklyReviewProcessDecision,
} from '../domain/weekly-review.ts'
import type { WeeklyReviewSnapshot } from './weekly-review-data.ts'

export type WeeklyProcessDecisionInput = {
  readonly sourceId: string
  readonly decision: 'resolve' | 'defer'
  readonly note: string
}

export type WeeklyCommitmentDecisionInput = {
  readonly projectId: string
  readonly projectRevision: number
  readonly disposition:
    | 'active'
    | 'paused'
    | 'dropped'
    | 'waiting'
    | 'blocked'
    | 'at_risk'
  readonly reason: string
}

function uniqueCount(values: readonly string[]): number {
  return new Set(values).size
}

export function processDecisionsFor(
  snapshot: WeeklyReviewSnapshot,
  input: readonly WeeklyProcessDecisionInput[],
): Map<string, WeeklyProcessDecisionInput> {
  const decisions = new Map(
    snapshot.processItems.flatMap((item) =>
      item.decision
        ? [[item.sourceId, { decision: item.decision, note: item.note ?? '', sourceId: item.sourceId }] as const]
        : [],
    ),
  )
  for (const decision of input) decisions.set(decision.sourceId, decision)
  return decisions
}

export function commitmentDecisionsFor(
  snapshot: WeeklyReviewSnapshot,
  input: readonly WeeklyCommitmentDecisionInput[],
): Map<string, WeeklyCommitmentDecisionInput> {
  const decisions = new Map(
    snapshot.commitments.flatMap((item) =>
      item.disposition
        ? [[item.projectId, {
            projectId: item.projectId,
            projectRevision: item.projectRevision,
            disposition: item.disposition,
            reason: item.reason ?? '',
          }] as const]
        : [],
    ),
  )
  for (const decision of input) decisions.set(decision.projectId, decision)
  return decisions
}

export function validateProcessInputs(
  snapshot: WeeklyReviewSnapshot,
  decisions: readonly WeeklyProcessDecisionInput[],
): void {
  if (uniqueCount(decisions.map((decision) => decision.sourceId)) !== decisions.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Each Process item may be decided once.' })
  }
  for (const decision of decisions) {
    if (!snapshot.processItems.some((item) => item.sourceId === decision.sourceId)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Process item is no longer available.' })
    }
    const validation = validateWeeklyReviewProcessDecision(decision)
    if (!validation.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
  }
}

export function validateCommitmentInputs(
  snapshot: WeeklyReviewSnapshot,
  decisions: readonly WeeklyCommitmentDecisionInput[],
): void {
  if (uniqueCount(decisions.map((decision) => decision.projectId)) !== decisions.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Each commitment may be decided once.' })
  }
  for (const decision of decisions) {
    const commitment = snapshot.commitments.find((item) => item.projectId === decision.projectId)
    if (!commitment) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'That commitment is no longer available.' })
    }
    if (commitment.projectRevision !== decision.projectRevision) {
      throw new TRPCError({ code: 'CONFLICT', message: 'A commitment changed. Reload Weekly Review before saving.' })
    }
    const validation = validateWeeklyReviewCommitment(decision)
    if (!validation.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
  }
}

export function ensureExpectedStage(
  snapshot: WeeklyReviewSnapshot,
  nextStep: string,
  commit: boolean,
): void {
  const storedStep = snapshot.review?.step
  const currentStep = storedStep === 'understand' ||
    storedStep === 'decide' ||
    storedStep === 'plan' ||
    storedStep === 'improve'
    ? storedStep
    : 'process'
  const expected = nextWeeklyReviewStep(currentStep)
  if (!(commit && currentStep === 'improve') && nextStep !== expected) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Weekly Review stages must be completed in order.' })
  }
}
