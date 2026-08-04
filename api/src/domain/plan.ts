/**
 * Today-plan rules (M05 §4.2, M12 §11.2/§11.3/§11.7, M06 §5.2).
 *
 * Ticket 03 implements the narrow first slice of adaptive planning: the user
 * declares a capacity, chooses one Project outcome whose current next action
 * is executable, reviews the proposal, and accepts it. A proposal is never a
 * plan; accepting is the only mutation that changes the current plan, and it
 * supersedes — never destroys — the prior accepted plan (M06: revisions
 * supersede without destroying).
 *
 * Ticket 07 extends this with replanning: when reality changes, the user
 * triggers a rebuild, applies manual overrides (protect, reduce, replace,
 * exclude), reviews an explainable before/after diff, and accepts or rejects.
 * Accepting supersedes the prior accepted plan; rejecting leaves it unchanged.
 */

export const CAPACITIES = ['high', 'normal', 'reduced'] as const
export type Capacity = (typeof CAPACITIES)[number]

/** M06 §5.2 Plan lifecycle. Only proposed → accepted exists in this slice. */
export const PLAN_STATUSES = ['proposed', 'accepted', 'superseded', 'closed'] as const
export type PlanStatus = (typeof PLAN_STATUSES)[number]

export type CapacityDefaults = {
  /** Default planning envelope, as a percentage of available time. */
  envelopePercent: number
  /** Default minimum unallocated buffer, as a percentage. */
  minBufferPercent: number
  /** Default ceiling on high-energy sessions in one day. */
  maxHighEnergySessions: number
}

/**
 * M12 §11.2 proposal defaults. These shape proposals; they are not hard
 * limits the user cannot override (overrides are a later ticket).
 */
export const CAPACITY_DEFAULTS: Record<Capacity, CapacityDefaults> = {
  high: { envelopePercent: 70, minBufferPercent: 20, maxHighEnergySessions: 3 },
  normal: { envelopePercent: 65, minBufferPercent: 25, maxHighEnergySessions: 2 },
  reduced: { envelopePercent: 50, minBufferPercent: 35, maxHighEnergySessions: 1 },
}

/** Plain-language names for the three capacity levels. */
export const CAPACITY_LABELS: Record<Capacity, string> = {
  high: 'High',
  normal: 'Normal',
  reduced: 'Reduced',
}

/**
 * M12 §11.7 explainability: at most three high-value reasons, plain language
 * only — no numeric productivity score, no shame language. The router passes
 * the eligible outcomes that were not chosen as `displacedProjectNames`.
 */
export function explainFit(
  capacity: Capacity,
  chosenProjectName: string,
  displacedProjectNames: readonly string[],
): string[] {
  const defaults = CAPACITY_DEFAULTS[capacity]
  const label = CAPACITY_LABELS[capacity]

  // (a) Why the outcome fits the declared capacity (M12 §11.2 envelope +
  // buffer, §11.3 factor 5).
  const fitsCapacity = `${chosenProjectName} fits a ${label} day: the plan fills up to ${defaults.envelopePercent}% of available time and keeps at least ${defaults.minBufferPercent}% as buffer.`

  // (b) What did not fit (§11.3 factor 6, cost of displacement) — or a calm
  // statement that nothing else was left out.
  const displaced = displacedProjectNames.filter(
    (name) => name !== chosenProjectName,
  )
  const tradeoff =
    displaced.length > 0
      ? `Not planned today: ${displaced.join(', ')}. They stay available for another day.`
      : `Nothing else was left out — ${chosenProjectName} is the only eligible outcome.`

  // (c) Continuity framing (§11.3 factor 4) in plain language.
  const continuity = `Sticking with ${chosenProjectName} preserves momentum: its current task is ready to start and builds on the work already done.`

  return [fitsCapacity, tradeoff, continuity]
}

export type ProposalValidation =
  | { ok: true; capacity: Capacity }
  | { ok: false; message: string }

/** A proposal needs a known capacity and a chosen Project outcome. */
export function validateTodayProposal(input: {
  capacity: string
  mainProjectId: string
}): ProposalValidation {
  if (!CAPACITIES.includes(input.capacity as Capacity)) {
    return { ok: false, message: 'Choose a capacity for today.' }
  }
  if (input.mainProjectId.trim().length === 0) {
    return { ok: false, message: 'Choose a Project outcome for today.' }
  }
  return { ok: true, capacity: input.capacity as Capacity }
}

export type NextActionValidation =
  | { ok: true; action: string }
  | { ok: false; message: string }

/**
 * M06 §5.4: an outcome is planable only with a non-empty, whitespace-trimmed
 * next action. Task entities arrive in a later ticket, so the current Task is
 * the Project's next action, snapshotted into the proposal.
 */
export function validateProposalNextAction(raw: string | null): NextActionValidation {
  if (!raw || raw.trim().length === 0) {
    return {
      ok: false,
      message: 'That Project has no executable next action yet.',
    }
  }
  return { ok: true, action: raw.trim() }
}

export type AcceptTransition =
  | { ok: true; supersedePrior: boolean }
  | { ok: false; message: string }

/**
 * M06 §5.2: accepting a proposal makes it the day's plan and supersedes (never
 * destroys) any prior accepted plan for the same owner+date. Only `proposed`
 * plans can be accepted.
 */
export function resolveAcceptTransition(input: {
  planStatus: string
  hasPriorAccepted: boolean
}): AcceptTransition {
  if (input.planStatus !== 'proposed') {
    return { ok: false, message: 'That plan cannot be accepted.' }
  }
  return { ok: true, supersedePrior: input.hasPriorAccepted }
}

// ---------------------------------------------------------------------------
// Ticket 07 — Replanning (M12 §11.4–§11.7)
// ---------------------------------------------------------------------------

/**
 * M12 §11.6: replanning begins only by user action. The trigger declares why
 * the accepted plan no longer fits reality.
 */
export const REPLAN_TRIGGERS = [
  'capacity_changed',
  'work_took_longer',
  'work_could_not_begin',
  'interruption_occurred',
  'new_obligation',
  'priority_changed',
  'dependency_changed',
  'schedule_no_longer_fits',
] as const
export type ReplanTrigger = (typeof REPLAN_TRIGGERS)[number]

/** M12 §11.5 manual override set. Only one or a few overrides apply per replan. */
export type ReplanOverrides = {
  /** Protect the Main outcome — keep it despite reduced capacity. */
  keepMainOutcome?: boolean
  /** Replace the Main outcome with a different eligible project. */
  newMainProjectId?: string
  /** Reduce scope by narrowing the current task text. */
  reducedTaskText?: string
  /** Change capacity (high → reduced, normal → reduced, etc.). */
  newCapacity?: string
  /** Exclude flexible work items from the proposal before acceptance. */
  excludeScheduleItemIds?: readonly string[]
  /** Protect flexible work items from movement before acceptance. */
  protectedScheduleItemIds?: readonly string[]
  /** Persist a user-chosen work ordering on the proposal before acceptance. */
  orderedScheduleItemIds?: readonly string[]
}

export type ReplanValidation =
  | { ok: true }
  | { ok: false; message: string }

/**
 * Validates a replan proposal: the trigger must be known, the accepted plan
 * must exist, and at least one override must be present.
 */
export function validateReplanProposal(input: {
  trigger: string
  acceptedPlanId: string
  overrides: ReplanOverrides
}): ReplanValidation {
  if (!REPLAN_TRIGGERS.includes(input.trigger as ReplanTrigger)) {
    return { ok: false, message: 'Choose a reason for replanning.' }
  }
  if (input.acceptedPlanId.trim().length === 0) {
    return { ok: false, message: 'No accepted plan to replan.' }
  }

  const hasOverride =
    input.overrides.keepMainOutcome === true ||
    (input.overrides.newMainProjectId?.trim().length ?? 0) > 0 ||
    (input.overrides.reducedTaskText?.trim().length ?? 0) > 0 ||
    (input.overrides.newCapacity?.trim().length ?? 0) > 0 ||
    (input.overrides.excludeScheduleItemIds?.length ?? 0) > 0 ||
    (input.overrides.protectedScheduleItemIds?.length ?? 0) > 0 ||
    (input.overrides.orderedScheduleItemIds?.length ?? 0) > 0

  if (!hasOverride) {
    return {
      ok: false,
      message: 'Make at least one change to rebuild the plan.',
    }
  }

  return { ok: true }
}

/** M12 §11.5: protect the Main outcome — it stays fixed. */
export function protectOutcome(currentMainProjectId: string): {
  mainProjectId: string
} {
  return { mainProjectId: currentMainProjectId }
}

/** M12 §11.5: reduce scope — narrow the current task text. */
export function reduceScope(taskText: string): {
  currentTaskText: string
} {
  return { currentTaskText: taskText.trim() }
}

/** A single consequential change in a replan diff. */
export type PlanChange = {
  field: string
  from: string
  to: string
  reason: string
  effect: string
  reversal: string
}

/** The before/after comparison for a replanned plan (§4.9). */
export type PlanDiff = {
  trigger: ReplanTrigger
  triggerReason: string
  mainOutcomeChanged: boolean
  mainOutcomeFrom: string
  mainOutcomeTo: string
  taskChanged: boolean
  taskFrom: string
  taskTo: string
  capacityChanged: boolean
  capacityFrom: string
  capacityTo: string
  changes: PlanChange[]
}

/**
 * Computes the before/after diff between the accepted plan and the proposed
 * revision. Every consequential change is surfaced with reason, effect, and
 * reversal (M07 §6.2 proposal contract).
 */
export function planDiff(
  prior: { capacity: string; mainProjectName: string; currentTaskText: string },
  proposed: { capacity: string; mainProjectName: string; currentTaskText: string },
  trigger: ReplanTrigger,
  triggerReason: string,
): PlanDiff {
  const changes: PlanChange[] = []

  const mainOutcomeChanged = prior.mainProjectName !== proposed.mainProjectName
  if (mainOutcomeChanged) {
    changes.push({
      field: 'Main outcome',
      from: prior.mainProjectName,
      to: proposed.mainProjectName,
      reason: triggerReason,
      effect: `Main outcome changes from "${prior.mainProjectName}" to "${proposed.mainProjectName}". The previous outcome is no longer the focus today.`,
      reversal: 'You can rebuild again and re-select the original outcome.',
    })
  }

  const capacityChanged = prior.capacity !== proposed.capacity
  if (capacityChanged) {
    const priorLabel = CAPACITY_LABELS[prior.capacity as Capacity] ?? prior.capacity
    const proposedLabel = CAPACITY_LABELS[proposed.capacity as Capacity] ?? proposed.capacity
    changes.push({
      field: 'Capacity',
      from: priorLabel,
      to: proposedLabel,
      reason: triggerReason,
      effect: `Capacity changes from ${priorLabel} to ${proposedLabel}. The planning envelope and buffer adjust accordingly.`,
      reversal: 'You can rebuild again and choose the previous capacity.',
    })
  }

  const taskChanged = prior.currentTaskText !== proposed.currentTaskText
  if (taskChanged) {
    changes.push({
      field: 'Current task',
      from: prior.currentTaskText,
      to: proposed.currentTaskText,
      reason: triggerReason,
      effect: `The current task is narrowed from "${prior.currentTaskText}" to "${proposed.currentTaskText}".`,
      reversal: 'You can rebuild again and restore the broader task scope.',
    })
  }

  return {
    trigger,
    triggerReason,
    mainOutcomeChanged,
    mainOutcomeFrom: prior.mainProjectName,
    mainOutcomeTo: proposed.mainProjectName,
    taskChanged,
    taskFrom: prior.currentTaskText,
    taskTo: proposed.currentTaskText,
    capacityChanged,
    capacityFrom: prior.capacity,
    capacityTo: proposed.capacity,
    changes,
  }
}

/**
 * M12 §11.7 / M07 §6.2: explain the replan in plain language. Each
 * consequential change shows reason, effect, and reversal — never a numeric
 * score.
 */
export function explainReplan(diff: PlanDiff): string[] {
  const reasons: string[] = []

  // (a) Why replanning was triggered.
  const triggerLabel: Record<ReplanTrigger, string> = {
    capacity_changed: 'Your capacity changed',
    work_took_longer: 'Work took longer than expected',
    work_could_not_begin: 'Work could not begin as planned',
    interruption_occurred: 'An interruption occurred',
    new_obligation: 'A new obligation arrived',
    priority_changed: 'Priorities changed',
    dependency_changed: 'A dependency resolved or appeared',
    schedule_no_longer_fits: 'The remaining schedule no longer fits',
  }
  reasons.push(
    `${triggerLabel[diff.trigger]}. ${diff.triggerReason}`,
  )

  // (b) What changed and why it fits.
  if (diff.changes.length === 0) {
    reasons.push('The proposed plan is identical to the accepted plan.')
  } else {
    for (const change of diff.changes) {
      reasons.push(change.effect)
    }
  }

  // (c) What risk remains — stated neutrally (§4.9: "Keeping the previous plan
  // is allowed even when Trekie considers it unrealistic; risk is stated
  // neutrally once.").
  if (diff.capacityChanged && diff.capacityTo === 'reduced') {
    reasons.push(
      'With reduced capacity, less work fits today. The accepted plan had more scope.',
    )
  }

  return reasons
}
