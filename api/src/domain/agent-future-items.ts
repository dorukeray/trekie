/**
 * Framework-free governance rules for Reported future items (M07, M08, M19).
 * Agent priority is evidence about the submitting agent's view; it is never a
 * Trekie priority and never authorizes a consequential write.
 */

export const FUTURE_ITEM_KINDS = [
  'todo',
  'expectation',
  'risk',
  'opportunity',
  'technical_debt',
  'investigation',
] as const
export type FutureItemKind = (typeof FUTURE_ITEM_KINDS)[number]

export const FUTURE_ITEM_URGENCY = ['now', 'next', 'soon', 'later', 'unspecified'] as const
export type FutureItemUrgency = (typeof FUTURE_ITEM_URGENCY)[number]

export const FUTURE_ITEM_EFFORTS = ['minutes', 'hours', 'days', 'weeks', 'unknown'] as const
export type FutureItemEffort = (typeof FUTURE_ITEM_EFFORTS)[number]

export const FUTURE_ITEM_CONFIDENCE = ['low', 'medium', 'high'] as const
export type FutureItemConfidence = (typeof FUTURE_ITEM_CONFIDENCE)[number]

/** A validated future item copied from the immutable Work Report body. */
export type FutureItemForGovernance = Readonly<{
  kind: FutureItemKind
  title: string
  description: string
  agentPriority: number
  priorityRationale: string
  expectedValue: string
  consequenceIfIgnored: string
  urgency: FutureItemUrgency
  estimatedEffort: FutureItemEffort
  confidence: FutureItemConfidence
  futureItemId?: string | null
}>

export const GOVERNABLE_PROJECT_STATUSES = ['planned', 'active', 'waiting', 'blocked', 'paused'] as const
export type GovernableProjectStatus = (typeof GOVERNABLE_PROJECT_STATUSES)[number]

export type FutureItemProposalDiff = Readonly<{
  action: 'change_project_status'
  futureItemId: string | null
  projectId: string
  projectRevision: number
  priorStatus: GovernableProjectStatus
  desiredStatus: GovernableProjectStatus
  projectRevisionAfter?: number
}>

export type FutureItemProposal = Readonly<{
  agentPriority: number
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  diff: FutureItemProposalDiff
}>

export type FutureItemProjectForProposal = Readonly<{
  id: string
  name: string
  status: GovernableProjectStatus
  revision: number
}>

export function futureItemEvidence(item: FutureItemForGovernance): string {
  return [
    `Agent-reported priority: ${item.agentPriority}/5 (evidence only; not Trekie priority).`,
    `Priority rationale: ${item.priorityRationale}`,
    `Expected value: ${item.expectedValue}`,
    `Consequence if ignored: ${item.consequenceIfIgnored}`,
    `Urgency: ${item.urgency}; estimated effort: ${item.estimatedEffort}; confidence: ${item.confidence}.`,
  ].join(' ')
}

export function buildFutureItemProposal(input: {
  readonly item: FutureItemForGovernance
  readonly project: FutureItemProjectForProposal
  readonly desiredStatus: GovernableProjectStatus
}): FutureItemProposal {
  if (input.project.status === input.desiredStatus) {
    throw new Error('The proposed Project status is already current.')
  }
  return {
    agentPriority: input.item.agentPriority,
    recommendation: `Present an editable proposal to change ${input.project.name} from ${input.project.status} to ${input.desiredStatus}.`,
    reason: `The Work Report describes “${input.item.title}” as a ${input.item.kind}. Trekie is surfacing that evidence for the owner to review.`,
    evidence: futureItemEvidence(input.item),
    effect: `Only human approval may change the Project status. Until approval, no Project, Task, priority, deadline, assignment, visibility, or Decision state changes.`,
    reversal: `After approval, the owner can reverse the status change while the Project remains unchanged by another action.`,
    diff: {
      action: 'change_project_status',
      futureItemId: input.item.futureItemId ?? null,
      projectId: input.project.id,
      projectRevision: input.project.revision,
      priorStatus: input.project.status,
      desiredStatus: input.desiredStatus,
    },
  }
}

export function isGovernableProjectStatus(value: string): value is GovernableProjectStatus {
  return (GOVERNABLE_PROJECT_STATUSES as readonly string[]).includes(value)
}

export function parseFutureItemProposalDiff(
  value: Readonly<Record<string, unknown>> | null,
): FutureItemProposalDiff | null {
  if (!value || value.action !== 'change_project_status') return null
  if (
    typeof value.projectId !== 'string' ||
    typeof value.projectRevision !== 'number' ||
    !Number.isInteger(value.projectRevision) ||
    typeof value.priorStatus !== 'string' ||
    !isGovernableProjectStatus(value.priorStatus) ||
    typeof value.desiredStatus !== 'string' ||
    !isGovernableProjectStatus(value.desiredStatus)
  ) return null
  const futureItemId = value.futureItemId
  if (futureItemId === undefined || (futureItemId !== null && typeof futureItemId !== 'string')) return null
  const projectRevisionAfter = value.projectRevisionAfter
  if (
    projectRevisionAfter !== undefined &&
    (typeof projectRevisionAfter !== 'number' || !Number.isInteger(projectRevisionAfter))
  ) return null
  return {
    action: 'change_project_status',
    futureItemId,
    projectId: value.projectId,
    projectRevision: value.projectRevision,
    priorStatus: value.priorStatus,
    desiredStatus: value.desiredStatus,
    ...(projectRevisionAfter === undefined ? {} : { projectRevisionAfter }),
  }
}
