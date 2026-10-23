/**
 * Recovery Today rules (M04, M05, M09, M12, M16).
 *
 * Recovery is a current-state decision point. It never treats an absence as
 * a debt to repay, and it never creates a valid Project action implicitly.
 */

export const RECOVERY_ACTIONS = ['continue', 'pause', 'reduce', 'end'] as const
export type RecoveryAction = (typeof RECOVERY_ACTIONS)[number]

export type RecoveryProjectSignal = {
  readonly status: string
  readonly hasValidNextAction: boolean
  readonly hasOpenDecision: boolean
}

export type RecoveryRecommendation = 'continue' | 'reduce' | 'decide'

function isRecoveryAction(value: string): value is RecoveryAction {
  return RECOVERY_ACTIONS.some((action) => action === value)
}

export function recoveryRecommendation(
  signal: RecoveryProjectSignal,
): RecoveryRecommendation {
  if (!signal.hasValidNextAction) return 'reduce'
  if (signal.status === 'blocked' || signal.status === 'waiting' || signal.status === 'paused') {
    return 'decide'
  }
  if (signal.hasOpenDecision) return 'decide'
  return 'continue'
}

export function chooseSmallProject<
  T extends { readonly status: string; readonly hasValidNextAction: boolean },
>(
  projects: readonly T[],
): T | null {
  return projects.find(
    (project) => project.status === 'active' && project.hasValidNextAction,
  ) ?? null
}

/** Recovery is a return state only after three inactive calendar days. */
export function hasElapsedAbsence(input: {
  readonly today: string
  readonly lastTouchedAt: string
  readonly lastProgressAt: string | null
}): boolean {
  const today = Date.parse(`${input.today.slice(0, 10)}T00:00:00Z`)
  const lastTouchedAt = Date.parse(`${input.lastTouchedAt.slice(0, 10)}T00:00:00Z`)
  const lastProgressAt = input.lastProgressAt === null
    ? Number.NEGATIVE_INFINITY
    : Date.parse(`${input.lastProgressAt.slice(0, 10)}T00:00:00Z`)
  const lastActiveDay = Math.max(lastTouchedAt, lastProgressAt)
  const elapsedCalendarDays = Math.floor((today - lastActiveDay) / (24 * 60 * 60 * 1000))
  const inactiveCalendarDays = Math.max(0, elapsedCalendarDays - 1)
  return inactiveCalendarDays >= 3
}

export type RecoveryDecisionValidation =
  | {
      readonly ok: true
      readonly action: RecoveryAction
      readonly nextAction: string | null
      readonly reason: string | null
      readonly summary: string | null
    }
  | { readonly ok: false; readonly message: string }

export function validateRecoveryDecision(input: {
  action: string
  currentNextAction: string | null
  nextAction?: string
  reason?: string
  summary?: string
}): RecoveryDecisionValidation {
  if (!isRecoveryAction(input.action)) {
    return { ok: false, message: 'Choose how to handle this Project.' }
  }

  const action = input.action
  const nextAction = input.nextAction?.trim() || null
  const reason = input.reason?.trim() || null
  const summary = input.summary?.trim() || null

  if (action === 'continue' && !nextAction && !input.currentNextAction?.trim()) {
    return { ok: false, message: 'Add one concrete next action before continuing.' }
  }
  if (action === 'reduce' && !nextAction) {
    return { ok: false, message: 'Add the smaller next action.' }
  }
  if (action === 'pause' && !reason) {
    return { ok: false, message: 'Add a short reason for pausing this Project.' }
  }
  if (action === 'end' && !summary) {
    return { ok: false, message: 'Add a short summary before ending this Project.' }
  }

  return {
    ok: true,
    action,
    nextAction: nextAction ?? input.currentNextAction?.trim() ?? null,
    reason,
    summary,
  }
}

export function recoveryCopy(): {
  readonly title: string
  readonly description: string
  readonly planDescription: string
} {
  return {
    title: 'Recovery Today',
    description:
      'Start from what is true now. Your recent progress, open questions, and current constraints are here so you can choose a smaller next step.',
    planDescription:
      'Choose the capacity that fits today. Recovery proposes one small outcome and leaves room around it.',
  }
}
