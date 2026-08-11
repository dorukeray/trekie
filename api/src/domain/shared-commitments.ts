/**
 * Framework-free rules for coordinating consequential fields on a shared
 * Task. The API deliberately turns user input into this small value object so
 * proposal explanations can never accidentally include personal planning
 * context.
 */

export const sharedCommitmentKinds = [
  'assignment',
  'commitment',
  'deadline',
  'priority',
  'protected',
] as const

export type SharedCommitmentKind = (typeof sharedCommitmentKinds)[number]

export const sharedCommitmentProposalStatuses = [
  'proposed',
  'approved',
  'rejected',
  'withdrawn',
  'conflict',
] as const

export type SharedCommitmentProposalStatus =
  (typeof sharedCommitmentProposalStatuses)[number]

export const sharedCommitmentConflictResolutions = [
  'keep_current',
  'apply_proposed',
] as const

export type SharedCommitmentConflictResolution =
  (typeof sharedCommitmentConflictResolutions)[number]

export type SharedCommitmentState = {
  assigneeId: string | null
  commitment: string | null
  deadline: string | null
  priority: number | null
  isProtected: boolean
}
export type SharedCommitmentInputValue =
  | string
  | number
  | boolean
  | null

type RuleFailure = { ok: false; message: string }

type RuleSuccess<T> = { ok: true; value: T }

export type RuleResult<T> = RuleFailure | RuleSuccess<T>

function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  )
}

/** Applies one explicitly named shared field to a copy of the current state. */
export function applySharedCommitmentChange(
  current: SharedCommitmentState,
  kind: SharedCommitmentKind,
  value: SharedCommitmentInputValue,
): RuleResult<SharedCommitmentState> {
  const next: SharedCommitmentState = { ...current }

  switch (kind) {
    case 'assignment':
      if (value !== null && (typeof value !== 'string' || value.trim() === '')) {
        return { ok: false, message: 'Choose a shared Project member or clear the assignment.' }
      }
      next.assigneeId = typeof value === 'string' ? value : null
      break
    case 'commitment':
      if (value !== null && typeof value !== 'string') {
        return { ok: false, message: 'A shared commitment needs text or can be cleared.' }
      }
      if (typeof value === 'string' && value.trim().length > 2000) {
        return { ok: false, message: 'Keep the shared commitment under 2,000 characters.' }
      }
      next.commitment = typeof value === 'string' ? value.trim() || null : null
      break
    case 'deadline':
      if (value !== null && (typeof value !== 'string' || !isDateOnly(value))) {
        return { ok: false, message: 'Use a valid calendar date for the shared deadline.' }
      }
      next.deadline = typeof value === 'string' ? value : null
      break
    case 'priority':
      if (
        value !== null &&
        (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 5)
      ) {
        return { ok: false, message: 'Shared priority must be a whole number from 1 to 5.' }
      }
      next.priority = typeof value === 'number' ? value : null
      break
    case 'protected':
      if (typeof value !== 'boolean') {
        return { ok: false, message: 'Protected shared work needs an explicit yes or no.' }
      }
      next.isProtected = value
      break
  }

  if (JSON.stringify(current) === JSON.stringify(next)) {
    return { ok: false, message: 'That shared value is already current.' }
  }
  return { ok: true, value: next }
}

/** Only the member whose shared work is affected may approve or resolve it. */
export function canApproveSharedCommitment(actorId: string, affectedMemberId: string): boolean {
  return actorId === affectedMemberId
}

export function canRejectSharedCommitment(
  actorId: string,
  affectedMemberId: string,
): boolean {
  return canApproveSharedCommitment(actorId, affectedMemberId)
}

export function canWithdrawSharedCommitment(
  actorId: string,
  proposerId: string,
): boolean {
  return actorId === proposerId
}

export function canResolveSharedCommitmentConflict(
  actorId: string,
  affectedMemberId: string,
): boolean {
  return canApproveSharedCommitment(actorId, affectedMemberId)
}

export function canTransitionSharedCommitmentProposal(
  status: SharedCommitmentProposalStatus,
  action: 'approve' | 'reject' | 'withdraw' | 'resolve',
): boolean {
  if (action === 'resolve') return status === 'conflict'
  if (action === 'approve' || action === 'reject' || action === 'withdraw') {
    return status === 'proposed'
  }
  return false
}
