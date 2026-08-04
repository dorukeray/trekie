/**
 * Project rules (M05 §4.13, M06 §5.4).
 *
 * Creation requires a purpose, a desired result, a definition of done, and —
 * before activation — a valid next action. Activating is refused until the
 * mechanical conditions hold; the semantic ones (dependency resolved, no
 * consequential uncertainty) are declared by the user, because judging them
 * is Trekie's later AI layer, never silent automation.
 */

export const MAX_PROJECT_TEXT_LENGTH = 2_000
export const MAX_PROJECT_NAME_LENGTH = 120
export const MAX_NEXT_ACTION_LENGTH = 500

export type ProjectDraft = {
  name: string
  purpose: string
  desiredResult: string
  definitionOfDone: string
}

export type DraftValidation =
  | { ok: true; draft: ProjectDraft }
  | { ok: false; errors: Partial<Record<keyof ProjectDraft, string>> }

const required = (value: string) => value.trim().length > 0

export function validateProjectDraft(raw: {
  name: string
  purpose: string
  desiredResult: string
  definitionOfDone: string
}): DraftValidation {
  const errors: Partial<Record<keyof ProjectDraft, string>> = {}

  if (!required(raw.purpose)) {
    errors.purpose = 'Say why this result matters.'
  } else if (raw.purpose.length > MAX_PROJECT_TEXT_LENGTH) {
    errors.purpose = `Keep the purpose under ${MAX_PROJECT_TEXT_LENGTH.toLocaleString()} characters.`
  }

  if (!required(raw.desiredResult)) {
    errors.desiredResult = 'What are you trying to complete?'
  } else if (raw.desiredResult.length > MAX_PROJECT_TEXT_LENGTH) {
    errors.desiredResult = `Keep the desired result under ${MAX_PROJECT_TEXT_LENGTH.toLocaleString()} characters.`
  }

  if (!required(raw.definitionOfDone)) {
    errors.definitionOfDone = 'What does done mean?'
  } else if (raw.definitionOfDone.length > MAX_PROJECT_TEXT_LENGTH) {
    errors.definitionOfDone = `Keep the definition of done under ${MAX_PROJECT_TEXT_LENGTH.toLocaleString()} characters.`
  }

  // The name derives from the desired result but stays editable (M05 §4.13).
  const name = raw.name.trim() || deriveProjectName(raw.desiredResult)
  if (name.length > MAX_PROJECT_NAME_LENGTH) {
    errors.name = `Keep the name under ${MAX_PROJECT_NAME_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: { ...raw, name },
  }
}

/** Name derives from the desired result and stays editable (M05 §4.13). */
export function deriveProjectName(desiredResult: string): string {
  const collapsed = desiredResult.trim().replace(/\s+/g, ' ')
  if (collapsed.length === 0) return 'Untitled project'
  return collapsed.slice(0, MAX_PROJECT_NAME_LENGTH)
}

export type NextActionValidation =
  | { ok: true; action: string }
  | { ok: false; message: string }

export function validateNextAction(raw: string): NextActionValidation {
  if (raw.trim().length === 0) {
    return {
      ok: false,
      message: 'An Active project needs a concrete first next action.',
    }
  }

  if (raw.length > MAX_NEXT_ACTION_LENGTH) {
    return {
      ok: false,
      message: `Keep the next action under ${MAX_NEXT_ACTION_LENGTH.toLocaleString()} characters.`,
    }
  }

  return { ok: true, action: raw }
}

export type CreationStatus =
  | 'planned'
  | 'active'
  | 'waiting'
  | 'blocked'
  | 'paused'

export const CREATION_STATUSES: readonly CreationStatus[] = [
  'planned',
  'active',
  'waiting',
  'blocked',
  'paused',
]

export type StatusResolution =
  | { ok: true; status: CreationStatus }
  | { ok: false; message: string }

/**
 * M06 §5.4: an Active Project must leave creation with one unblocked next
 * action. Semantic validity (dependency resolved, no consequential
 * uncertainty) is the user's declaration; when it fails, honest non-executable
 * statuses are offered instead (PROJECT-03, US-26).
 */
export function resolveCreationStatus(input: {
  requestedStatus: string
  nextAction: string
  hasUnresolved: boolean
}): StatusResolution {
  if (!CREATION_STATUSES.includes(input.requestedStatus as CreationStatus)) {
    return {
      ok: false,
      message: 'That status is not available when creating a project.',
    }
  }
  const requestedStatus = input.requestedStatus as CreationStatus

  if (requestedStatus === 'active') {
    if (!validateNextAction(input.nextAction).ok || input.hasUnresolved) {
      return {
        ok: false,
        message:
          'An Active project needs a valid, unblocked next action. Save it as Planned, Blocked, Waiting, or Paused instead.',
      }
    }
    return { ok: true, status: 'active' }
  }

  return { ok: true, status: requestedStatus }
}

/**
 * PROJECT-03: clarification work uses Blocked with a Needs clarification
 * reason; a typed reason always wins over the default.
 */
export function resolveStatusReason(
  status: CreationStatus,
  reason: string,
): string | null {
  const trimmed = reason.trim()
  if (status === 'blocked') return trimmed || 'Needs clarification'
  return trimmed || null
}
