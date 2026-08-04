/**
 * Dependency rules (M05 §4.17, M06 §5.2, PROJECT-10; US-18, US-30).
 *
 * A Dependency describes why work cannot proceed and what remains possible:
 * what is required, the affected work, the owner or source, follow-up, and
 * available alternative work. While a Dependency is Open, affected Tasks are
 * honestly marked Blocked or Waiting — never silently — and executable
 * alternatives stay visible.
 *
 * The consequential step is the unblocking. Resolving a Dependency NEVER
 * changes Task status directly (PROJECT-10): it produces unblock proposals
 * the user must confirm. Accepting a proposal moves the Task to ready;
 * rejecting it leaves the Task where it is. Cancelling or reopening preserves
 * the Dependency record and its affected relationships.
 */

// --- Length limits (M06 §5.1 storage safeguard) ---

export const MAX_DEPENDENCY_REQUIRED_LENGTH = 2_000
export const MAX_DEPENDENCY_OWNER_LENGTH = 200
export const MAX_DEPENDENCY_FOLLOWUP_LENGTH = 2_000
export const MAX_DEPENDENCY_ALTERNATIVE_LENGTH = 2_000

// --- Dependency lifecycle (M06 §5.2) ---

export type DependencyStatus = 'open' | 'resolved' | 'cancelled'

export const DEPENDENCY_STATUSES: readonly DependencyStatus[] = [
  'open',
  'resolved',
  'cancelled',
]

/**
 * The honest status applied to affected Tasks while the Dependency is open
 * (M05 §4.17: Open Dependencies mark affected work Blocked or Waiting).
 */
export type DependencyAffectedStatus = 'blocked' | 'waiting'

export const DEPENDENCY_AFFECTED_STATUSES: readonly DependencyAffectedStatus[] =
  ['blocked', 'waiting']

/** Unblock proposal lifecycle (PROJECT-10): persisted until decided. */
export type UnblockProposalStatus = 'proposed' | 'accepted' | 'rejected'

export const UNBLOCK_PROPOSAL_STATUSES: readonly UnblockProposalStatus[] = [
  'proposed',
  'accepted',
  'rejected',
]

// --- Dependency draft validation ---

export type DependencyDraft = {
  whatIsRequired: string
  ownerOrSource: string | null
  followUp: string | null
  alternativeWork: string | null
  affectedTaskStatus: DependencyAffectedStatus
  affectedTaskIds: string[]
}

export type DependencyDraftValidation =
  | { ok: true; draft: DependencyDraft }
  | { ok: false; errors: Partial<Record<keyof DependencyDraft, string>> }

/**
 * M05 §4.17: a Dependency needs the required item and at least one affected
 * Task; owner or source, follow-up, and alternative work are optional but
 * recorded verbatim when present. The dependency declares whether affected
 * work is Blocked (cannot proceed) or Waiting (proceeding is possible once
 * the required item arrives).
 */
export function validateDependencyDraft(raw: {
  whatIsRequired: string
  ownerOrSource?: string
  followUp?: string
  alternativeWork?: string
  affectedTaskStatus: string
  affectedTaskIds: string[]
}): DependencyDraftValidation {
  const errors: Partial<Record<keyof DependencyDraft, string>> = {}

  if (raw.whatIsRequired.trim().length === 0) {
    errors.whatIsRequired = 'What is required to proceed?'
  } else if (raw.whatIsRequired.length > MAX_DEPENDENCY_REQUIRED_LENGTH) {
    errors.whatIsRequired = `Keep the required item under ${MAX_DEPENDENCY_REQUIRED_LENGTH.toLocaleString()} characters.`
  }

  if (raw.ownerOrSource && raw.ownerOrSource.length > MAX_DEPENDENCY_OWNER_LENGTH) {
    errors.ownerOrSource = `Keep the owner or source under ${MAX_DEPENDENCY_OWNER_LENGTH.toLocaleString()} characters.`
  }

  if (raw.followUp && raw.followUp.length > MAX_DEPENDENCY_FOLLOWUP_LENGTH) {
    errors.followUp = `Keep the follow-up under ${MAX_DEPENDENCY_FOLLOWUP_LENGTH.toLocaleString()} characters.`
  }

  if (
    raw.alternativeWork &&
    raw.alternativeWork.length > MAX_DEPENDENCY_ALTERNATIVE_LENGTH
  ) {
    errors.alternativeWork = `Keep the alternative work under ${MAX_DEPENDENCY_ALTERNATIVE_LENGTH.toLocaleString()} characters.`
  }

  if (
    !DEPENDENCY_AFFECTED_STATUSES.includes(
      raw.affectedTaskStatus as DependencyAffectedStatus,
    )
  ) {
    errors.affectedTaskStatus =
      'Choose whether affected work is Blocked or Waiting.'
  }

  const affectedTaskIds = [...new Set(raw.affectedTaskIds.map((id) => id.trim()).filter((id) => id.length > 0))]
  if (affectedTaskIds.length === 0) {
    errors.affectedTaskIds = 'A Dependency needs at least one affected Task.'
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: {
      whatIsRequired: raw.whatIsRequired.trim(),
      ownerOrSource: raw.ownerOrSource?.trim() || null,
      followUp: raw.followUp?.trim() || null,
      alternativeWork: raw.alternativeWork?.trim() || null,
      affectedTaskStatus: raw.affectedTaskStatus as DependencyAffectedStatus,
      affectedTaskIds,
    },
  }
}

// --- Dependency lifecycle rules ---

export type DependencyLifecycleCheck = { ok: true } | { ok: false; message: string }

/**
 * Only an Open Dependency can be resolved. A resolved Dependency keeps its
 * record; a cancelled one stays closed (M06 §5.2: Open, Resolved, Cancelled).
 */
export function resolveDependencyRules(input: {
  dependencyStatus: string
}): DependencyLifecycleCheck {
  if (!DEPENDENCY_STATUSES.includes(input.dependencyStatus as DependencyStatus)) {
    return { ok: false, message: 'That Dependency is in an unknown state.' }
  }
  if (input.dependencyStatus === 'resolved') {
    return { ok: false, message: 'That Dependency is already resolved.' }
  }
  if (input.dependencyStatus === 'cancelled') {
    return { ok: false, message: 'That Dependency was cancelled and stays closed.' }
  }
  return { ok: true }
}

/** Only an Open Dependency can be cancelled; the record is preserved. */
export function cancelDependencyRules(input: {
  dependencyStatus: string
}): DependencyLifecycleCheck {
  if (!DEPENDENCY_STATUSES.includes(input.dependencyStatus as DependencyStatus)) {
    return { ok: false, message: 'That Dependency is in an unknown state.' }
  }
  if (input.dependencyStatus === 'cancelled') {
    return { ok: false, message: 'That Dependency is already cancelled.' }
  }
  if (input.dependencyStatus === 'resolved') {
    return { ok: false, message: 'That Dependency is resolved; it cannot be cancelled.' }
  }
  return { ok: true }
}

/** Only a Cancelled Dependency can be reopened; relationships are preserved. */
export function reopenDependencyRules(input: {
  dependencyStatus: string
}): DependencyLifecycleCheck {
  if (!DEPENDENCY_STATUSES.includes(input.dependencyStatus as DependencyStatus)) {
    return { ok: false, message: 'That Dependency is in an unknown state.' }
  }
  if (input.dependencyStatus !== 'cancelled') {
    return { ok: false, message: 'Only a cancelled Dependency can be reopened.' }
  }
  return { ok: true }
}

// --- Unblock proposals (PROJECT-10) ---

/** The durable proposal that resolving a Dependency produces (PROJECT-10). */
export type UnblockProposal = {
  taskId: string
  fromStatus: DependencyAffectedStatus
  toStatus: 'ready'
  reason: string
  effect: string
  reversal: string
}

/**
 * PROJECT-10: resolving an Open Dependency proposes unblocking the affected
 * Tasks instead of silently changing consequential status. Only Tasks
 * currently Blocked or Waiting get a proposal; Tasks in any other state are
 * not blocked by this Dependency and are left untouched.
 */
export function buildUnblockProposals(input: {
  whatIsRequired: string
  affectedTasks: Array<{ taskId: string; status: string }>
}): UnblockProposal[] {
  const proposals: UnblockProposal[] = []

  for (const task of input.affectedTasks) {
    if (task.status !== 'blocked' && task.status !== 'waiting') continue
    const fromStatus = task.status as DependencyAffectedStatus
    proposals.push({
      taskId: task.taskId,
      fromStatus,
      toStatus: 'ready',
      reason: `The Dependency "${input.whatIsRequired}" is resolved — this Task can proceed.`,
      effect: `The Task moves from ${fromStatus} to ready.`,
      reversal: `The Task returns to ${fromStatus} if the Dependency is reopened.`,
    })
  }

  return proposals
}

/** Only a still-proposed proposal can be accepted or rejected. */
export function decideUnblockProposalRules(input: {
  proposalStatus: string
}): DependencyLifecycleCheck {
  if (
    !UNBLOCK_PROPOSAL_STATUSES.includes(
      input.proposalStatus as UnblockProposalStatus,
    )
  ) {
    return { ok: false, message: 'That proposal is in an unknown state.' }
  }
  if (input.proposalStatus !== 'proposed') {
    return { ok: false, message: 'That proposal is already decided.' }
  }
  return { ok: true }
}

/**
 * Reopening a Cancelled Dependency re-applies the honest Blocked/Waiting
 * status to affected Tasks that are still executable. Completed, cancelled,
 * and already-marked Tasks are never re-marked (history is preserved).
 */
export function reopenReappliesStatusRules(input: {
  affectedTaskStatus: DependencyAffectedStatus
  affectedTasks: Array<{ taskId: string; status: string }>
}): { ok: true; taskIds: string[] } {
  const taskIds = input.affectedTasks
    .filter(
      (task) =>
        task.status !== 'completed' &&
        task.status !== 'cancelled' &&
        task.status !== input.affectedTaskStatus,
    )
    .map((task) => task.taskId)

  return { ok: true, taskIds }
}
