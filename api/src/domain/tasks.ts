/**
 * Task and Workstream rules (M06 §5.2, §5.4).
 *
 * A Task is a finite action with a definition of done. It may live inside a
 * Project directly or be grouped under an optional Workstream. Tasks have a
 * position for explicit ordering that persists across reordering (completion
 * or promotion must not silently reorder).
 *
 * The one-valid-next-action invariant (invariant 3 from M03 §1): completing a
 * Task that IS the current next action invalidates it and demands a replacement
 * next action or a status change. A Project must never end up with zero valid
 * next actions while Active.
 */

// --- Length limits (M06 §5.1 storage safeguard) ---

export const MAX_TASK_ACTION_LENGTH = 2_000
export const MAX_TASK_DEFINITION_LENGTH = 2_000
export const MAX_WORKSTREAM_NAME_LENGTH = 200

// --- Task lifecycle (M06 §5.2) ---

export type TaskStatus =
  | 'inbox'
  | 'planned'
  | 'ready'
  | 'in_progress'
  | 'waiting'
  | 'blocked'
  | 'completed'
  | 'cancelled'

export const TASK_STATUSES: readonly TaskStatus[] = [
  'inbox',
  'planned',
  'ready',
  'in_progress',
  'waiting',
  'blocked',
  'completed',
  'cancelled',
]

/** §4.14 visual order for the Work tab. */
export const TASK_VISUAL_ORDER: readonly TaskStatus[] = [
  'in_progress',
  'ready',
  'waiting',
  'blocked',
  'planned',
  'completed',
]

// --- Workstream lifecycle (M06 §5.2) ---

export type WorkstreamStatus = 'active' | 'completed' | 'archived'

export const WORKSTREAM_STATUSES: readonly WorkstreamStatus[] = [
  'active',
  'completed',
  'archived',
]

// --- Task draft validation ---

export type TaskDraft = {
  action: string
  definitionOfDone: string
}

export type TaskDraftValidation =
  | { ok: true; draft: TaskDraft }
  | { ok: false; errors: Partial<Record<keyof TaskDraft, string>> }

const required = (value: string) => value.trim().length > 0

export function validateTaskDraft(raw: {
  action: string
  definitionOfDone: string
}): TaskDraftValidation {
  const errors: Partial<Record<keyof TaskDraft, string>> = {}

  if (!required(raw.action)) {
    errors.action = 'A task needs a concrete action.'
  } else if (raw.action.length > MAX_TASK_ACTION_LENGTH) {
    errors.action = `Keep the action under ${MAX_TASK_ACTION_LENGTH.toLocaleString()} characters.`
  }

  if (!required(raw.definitionOfDone)) {
    errors.definitionOfDone = 'What does done mean for this task?'
  } else if (raw.definitionOfDone.length > MAX_TASK_DEFINITION_LENGTH) {
    errors.definitionOfDone = `Keep the definition of done under ${MAX_TASK_DEFINITION_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: {
      action: raw.action.trim(),
      definitionOfDone: raw.definitionOfDone.trim(),
    },
  }
}

// --- Workstream draft validation ---

export type WorkstreamDraft = { name: string }

export type WorkstreamDraftValidation =
  | { ok: true; draft: WorkstreamDraft }
  | { ok: false; message: string }

export function validateWorkstreamDraft(raw: {
  name: string
}): WorkstreamDraftValidation {
  const trimmed = raw.name.trim()
  if (!required(raw.name)) {
    return { ok: false, message: 'A workstream needs a name.' }
  }
  if (trimmed.length > MAX_WORKSTREAM_NAME_LENGTH) {
    return {
      ok: false,
      message: `Keep the name under ${MAX_WORKSTREAM_NAME_LENGTH.toLocaleString()} characters.`,
    }
  }
  return { ok: true, draft: { name: trimmed } }
}

// --- Task completion and next-action invariant ---

export type TaskCompletionResult =
  | { ok: true; invalidatesNextAction: false }
  | { ok: true; invalidatesNextAction: true; completedAction: string }
  | { ok: false; message: string }

/**
 * Completing a Task that is the current valid next action invalidates it.
 * The caller MUST then either set a new next action or change Project status
 * before leaving the flow — otherwise invariant 3 (every active Project has
 * exactly one valid next action) is violated.
 */
export function completeTaskRules(input: {
  taskStatus: string
  currentNextAction: string | null
  taskAction: string
}): TaskCompletionResult {
  if (!TASK_STATUSES.includes(input.taskStatus as TaskStatus)) {
    return { ok: false, message: 'Unknown task status.' }
  }

  const status = input.taskStatus as TaskStatus
  if (status === 'completed') {
    return { ok: false, message: 'That task is already completed.' }
  }
  if (status === 'cancelled') {
    return { ok: false, message: 'That task is already cancelled.' }
  }

  // The invariant: if this task's action is the current next action,
  // completing it invalidates the next action.
  const isCurrentNextAction =
    input.currentNextAction !== null &&
    input.currentNextAction.trim() === input.taskAction.trim()

  if (isCurrentNextAction) {
    return {
      ok: true,
      invalidatesNextAction: true,
      completedAction: input.taskAction,
    }
  }

  return { ok: true, invalidatesNextAction: false }
}

// --- Next-action replacement rules ---

export type NextActionReplacementValidation =
  | { ok: true }
  | { ok: false; message: string }

/**
 * After the current next action is invalidated (e.g. by completing the
 * associated Task), the caller must provide a replacement or change
 * Project status. A Project whose current next action is invalid cannot
 * be Active (PROJECT-03, PROJECT-07, invariant 3).
 */
export function validateNextActionReplacement(input: {
  projectStatus: string
  hasValidNextAction: boolean
  proposedAction?: string
}): NextActionReplacementValidation {
  if (input.projectStatus !== 'active') {
    return { ok: true }
  }
  if (input.hasValidNextAction) {
    return { ok: true }
  }
  if (input.proposedAction && input.proposedAction.trim().length > 0) {
    return { ok: true }
  }
  return {
    ok: false,
    message:
      'An Active project needs a valid next action. Set a new next action or change the project status.',
  }
}

// --- Activity append-only shape ---

export type ActivityEntryType =
  | 'session_close'
  | 'status_change'
  | 'task_completed'
  | 'task_created'
  | 'next_action_changed'

/**
 * An activity entry is append-only (M05 §4.12: "Activity is append-only
 * from the user's perspective"). Corrections are recorded; history is
 * never silently replaced.
 */
export type ActivityEntry = {
  type: ActivityEntryType
  timestamp: string
  description: string
  /** Source provenance for focus-related entries. */
  sourceSessionId?: string
}
