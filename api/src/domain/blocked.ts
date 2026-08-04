/**
 * Blocked session rules (M05 §4.5, M06 §5.6/§5.7, M16 §15.5).
 *
 * Ticket 05 implements the blocked path of the Focus continuity loop:
 * Active Focus → Blocked → diagnosis → intervention → Active (revised) or
 * Session completion (Blocked). The seven blocker types come from the ticket's
 * binding list (unclear-scope, missing-information, dependency, technical,
 * Decision, access, environment); the eight-item M05 list diverges by adding
 * Too large, Avoidance, Boredom, Perfectionism, and Other — see open_question
 * in the work report.
 */

// ---------------------------------------------------------------------------
// Blocker type vocabulary (ticket 05 binding list)
// ---------------------------------------------------------------------------

/** The seven blocker types for this slice (M05 §4.5 mapped to ticket list). */
export const BLOCKER_TYPES = [
  'dependency',
  'missing-information',
  'technical',
  'decision',
  'access',
  'environment',
  'unclear-scope',
] as const

export type BlockerType = (typeof BLOCKER_TYPES)[number]

// ---------------------------------------------------------------------------
// Intervention defaults (M05 §4.5 intervention defaults table)
// ---------------------------------------------------------------------------

/** One deterministic intervention per blocker type — no AI provider needed. */
export interface InterventionDefault {
  /** The recommended intervention text shown to the user. */
  intervention: string
  /** What the user can expect as a bounded result. */
  expectedEffect: string
}

/** The exact intervention defaults from M05 §4.5, mapped to the ticket's 7 types. */
export const INTERVENTION_DEFAULTS: Record<BlockerType, InterventionDefault> = {
  'unclear-scope': {
    intervention:
      'State the unresolved decision and choose the smallest evidence needed',
    expectedEffect: 'One decision question plus evaluation criteria',
  },
  'missing-information': {
    intervention:
      'Time-box research and define evidence count',
    expectedEffect:
      'Two credible sources or one answered question within 20 minutes',
  },
  dependency: {
    intervention:
      'Record the waiting item and select unblocked work',
    expectedEffect: 'Dependency record plus alternative next action',
  },
  technical: {
    intervention:
      'Identify the specific technical obstacle and list the smallest verification step',
    expectedEffect: 'One verifiable technical question or proof-of-concept',
  },
  decision: {
    intervention:
      'State the unresolved decision and choose the smallest evidence needed',
    expectedEffect: 'One decision question plus evaluation criteria',
  },
  access: {
    intervention:
      'Name the access needed, who holds it, and the smallest step to obtain it',
    expectedEffect: 'One access request with a clear owner and follow-up action',
  },
  environment: {
    intervention:
      'Name the environment constraint and the smallest workaround or setup step',
    expectedEffect: 'One environment fix or documented workaround',
  },
}

// ---------------------------------------------------------------------------
// Blocker classification validation
// ---------------------------------------------------------------------------

export type BlockerClassificationValidation =
  | { ok: true; type: BlockerType }
  | { ok: false; message: string }

/**
 * BLOCK-01: a user can classify a blocker in one action. The type must be one
 * of the seven supported types.
 */
export function validateBlockerClassification(
  input: string,
): BlockerClassificationValidation {
  const trimmed = input.trim()
  if (trimmed.length === 0) {
    return {
      ok: false,
      message: 'Choose what is preventing progress.',
    }
  }
  if (!BLOCKER_TYPES.includes(trimmed as BlockerType)) {
    return {
      ok: false,
      message: 'Choose a blocker type from the list.',
    }
  }
  return { ok: true, type: trimmed as BlockerType }
}

// ---------------------------------------------------------------------------
// Intervention lookup
// ---------------------------------------------------------------------------

/**
 * BLOCK-03: selecting a blocker type yields exactly one recommended
 * intervention with a reason and a bounded expected effect. The intervention
 * is deterministic (no AI provider frozen).
 */
export function interventionFor(type: BlockerType): InterventionDefault {
  return INTERVENTION_DEFAULTS[type]
}

// ---------------------------------------------------------------------------
// Intervention application validation (BLOCK-04)
// ---------------------------------------------------------------------------

export type InterventionApplicationValidation =
  | {
      ok: true
      intervention: {
        type: BlockerType
        appliedIntervention: string
        expectedEffect: string
        priorAction: string
      }
    }
  | { ok: false; message: string }

/**
 * BLOCK-04/07: when the user selects "Use this intervention", the edited
 * form is the one applied. The intervention replaces the prior current action
 * in the session's current action without losing it from session history.
 */
export function validateInterventionApplication(input: {
  blockerType: string
  appliedIntervention: string
  priorAction: string
}): InterventionApplicationValidation {
  const classification = validateBlockerClassification(input.blockerType)
  if (!classification.ok) {
    return { ok: false, message: classification.message }
  }

  const trimmedIntervention = input.appliedIntervention.trim()
  if (trimmedIntervention.length === 0) {
    return {
      ok: false,
      message: 'Describe the intervention before applying it.',
    }
  }

  const trimmedPriorAction = input.priorAction.trim()
  if (trimmedPriorAction.length === 0) {
    return {
      ok: false,
      message: 'There is no prior action to replace.',
    }
  }

  return {
    ok: true,
    intervention: {
      type: classification.type,
      appliedIntervention: trimmedIntervention,
      expectedEffect: INTERVENTION_DEFAULTS[classification.type].expectedEffect,
      priorAction: trimmedPriorAction,
    },
  }
}

// ---------------------------------------------------------------------------
// Blocked close validation (BLOCK-06, CLOSE-03)
// ---------------------------------------------------------------------------

export type BlockedCloseValidation =
  | {
      ok: true
      close: {
        remainingIssue: string
        nextAction: string
        projectStatus: string
      }
    }
  | { ok: false; message: string }

/**
 * BLOCK-06 / CLOSE-03: "End session as blocked" opens Session completion with
 * Blocked preselected. An unfinished Active Project still requires a next
 * action (or a non-active project status is chosen).
 */
export function validateBlockedClose(input: {
  remainingIssue: string
  nextAction: string
  projectStatus: string
}): BlockedCloseValidation {
  const remainingIssue = input.remainingIssue.trim()
  if (remainingIssue.length === 0) {
    return {
      ok: false,
      message: 'Describe what remains unresolved.',
    }
  }

  const nextAction = input.nextAction.trim()
  if (input.projectStatus === 'active' && nextAction.length === 0) {
    return {
      ok: false,
      message: 'An unfinished Active project needs a next action.',
    }
  }

  return {
    ok: true,
    close: {
      remainingIssue,
      nextAction,
      projectStatus: input.projectStatus,
    },
  }
}

// ---------------------------------------------------------------------------
// Blocker description validation
// ---------------------------------------------------------------------------

export const MAX_BLOCKER_DESCRIPTION_LENGTH = 2_000

/**
 * Validates the optional description a user may add when reporting a blocker.
 * The description is free-form but bounded.
 */
export function validateBlockerDescription(input: string): {
  ok: true
  description: string
} | { ok: false; message: string } {
  const trimmed = input.trim()
  if (trimmed.length > MAX_BLOCKER_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      message: `Keep the description under ${MAX_BLOCKER_DESCRIPTION_LENGTH.toLocaleString()} characters.`,
    }
  }
  return { ok: true, description: trimmed }
}
