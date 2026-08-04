/**
 * Question and Decision rules (M05 §4.15/§4.16, M06 §5.2/§5.3).
 *
 * A Question records uncertainty separately from Tasks: what is open and why
 * it matters (US-29). A Decision is an immutable record of consequential
 * judgment (US-28): statement, context, rationale, and — when present —
 * alternatives, evidence, assumptions, consequences, and reversal conditions.
 *
 * Recording a Decision may answer the Question that prompted it: the Question
 * moves to Answered and links to the Decision, while both records are kept
 * (M06 §5.3: QUESTION }o--o{ DECISION ... PROJECT ||--o{ DECISION : preserves).
 *
 * Decisions are never rewritten in place. Correction, supersession, or
 * reversal creates a NEW linked Decision (M06 §5.3: "Decisions are immutable
 * records. Correction, reversal, or supersession creates a linked Decision.")
 * and moves the prior record to Superseded or Reversed — history is never
 * silently replaced.
 */

// --- Length limits (M06 §5.1 storage safeguard) ---

export const MAX_QUESTION_TEXT_LENGTH = 2_000
export const MAX_QUESTION_WHY_LENGTH = 2_000
export const MAX_DECISION_TEXT_LENGTH = 2_000

// --- Question lifecycle (M06 §5.2) ---

export type QuestionStatus = 'open' | 'researching' | 'answered' | 'dropped'

export const QUESTION_STATUSES: readonly QuestionStatus[] = [
  'open',
  'researching',
  'answered',
  'dropped',
]

// --- Decision lifecycle (M06 §5.2) ---

export type DecisionStatus = 'proposed' | 'recorded' | 'superseded' | 'reversed'

export const DECISION_STATUSES: readonly DecisionStatus[] = [
  'proposed',
  'recorded',
  'superseded',
  'reversed',
]

/**
 * How a new Decision relates to the one it replaces (M06 §5.3). Correction and
 * supersession both move the prior record to Superseded; reversal moves it to
 * Reversed. The prior record is never edited.
 */
export type DecisionRelationship = 'supersedes' | 'reverses'

export const DECISION_RELATIONSHIPS: readonly DecisionRelationship[] = [
  'supersedes',
  'reverses',
]

// --- Question draft validation ---

export type QuestionDraft = {
  text: string
  whyItMatters: string
}

export type QuestionDraftValidation =
  | { ok: true; draft: QuestionDraft }
  | { ok: false; errors: Partial<Record<keyof QuestionDraft, string>> }

/** M05 §4.15: a Question needs the question and why it matters. */
export function validateQuestionDraft(raw: {
  text: string
  whyItMatters: string
}): QuestionDraftValidation {
  const errors: Partial<Record<keyof QuestionDraft, string>> = {}

  if (raw.text.trim().length === 0) {
    errors.text = 'What is the question?'
  } else if (raw.text.length > MAX_QUESTION_TEXT_LENGTH) {
    errors.text = `Keep the question under ${MAX_QUESTION_TEXT_LENGTH.toLocaleString()} characters.`
  }

  if (raw.whyItMatters.trim().length === 0) {
    errors.whyItMatters = 'Say why the answer matters.'
  } else if (raw.whyItMatters.length > MAX_QUESTION_WHY_LENGTH) {
    errors.whyItMatters = `Keep the reason under ${MAX_QUESTION_WHY_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: { text: raw.text.trim(), whyItMatters: raw.whyItMatters.trim() },
  }
}

// --- Decision draft validation ---

export type DecisionDraft = {
  statement: string
  context: string
  rationale: string
  alternatives: string | null
  evidence: string | null
  assumptions: string | null
  consequences: string | null
  reversalConditions: string | null
}

export type DecisionDraftValidation =
  | { ok: true; draft: DecisionDraft }
  | { ok: false; errors: Partial<Record<keyof DecisionDraft, string>> }

/**
 * M06 §5.2: a Decision requires the decision, its context, and the reasoning.
 * The other fields (alternatives, evidence, assumptions, consequences, reversal
 * conditions) are optional but recorded verbatim when present.
 */
export function validateDecisionDraft(raw: {
  statement: string
  context: string
  rationale: string
  alternatives?: string
  evidence?: string
  assumptions?: string
  consequences?: string
  reversalConditions?: string
}): DecisionDraftValidation {
  const errors: Partial<Record<keyof DecisionDraft, string>> = {}

  if (raw.statement.trim().length === 0) {
    errors.statement = 'What did you decide?'
  } else if (raw.statement.length > MAX_DECISION_TEXT_LENGTH) {
    errors.statement = `Keep the decision under ${MAX_DECISION_TEXT_LENGTH.toLocaleString()} characters.`
  }

  if (raw.context.trim().length === 0) {
    errors.context = 'What was the situation being decided?'
  } else if (raw.context.length > MAX_DECISION_TEXT_LENGTH) {
    errors.context = `Keep the context under ${MAX_DECISION_TEXT_LENGTH.toLocaleString()} characters.`
  }

  if (raw.rationale.trim().length === 0) {
    errors.rationale = 'Why did you decide this way?'
  } else if (raw.rationale.length > MAX_DECISION_TEXT_LENGTH) {
    errors.rationale = `Keep the rationale under ${MAX_DECISION_TEXT_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: {
      statement: raw.statement.trim(),
      context: raw.context.trim(),
      rationale: raw.rationale.trim(),
      alternatives: raw.alternatives?.trim() || null,
      evidence: raw.evidence?.trim() || null,
      assumptions: raw.assumptions?.trim() || null,
      consequences: raw.consequences?.trim() || null,
      reversalConditions: raw.reversalConditions?.trim() || null,
    },
  }
}

// --- Resolving a Question with a Decision ---

export type ResolutionCheck = { ok: true } | { ok: false; message: string }

/**
 * M05 §4.15: only an open Question can be answered. An already answered
 * Question keeps its existing resolution link; a dropped Question is closed.
 */
export function resolveQuestionRules(input: {
  questionStatus: string
}): ResolutionCheck {
  if (!QUESTION_STATUSES.includes(input.questionStatus as QuestionStatus)) {
    return { ok: false, message: 'That Question is in an unknown state.' }
  }
  if (input.questionStatus === 'answered') {
    return { ok: false, message: 'That Question is already answered.' }
  }
  if (input.questionStatus === 'dropped') {
    return { ok: false, message: 'That Question was dropped and stays closed.' }
  }
  return { ok: true }
}

// --- Superseding / reversing a Decision ---

export type SupersedeCheck = { ok: true } | { ok: false; message: string }

/**
 * M06 §5.3: correction, supersession, or reversal never rewrites the prior
 * Decision — it creates a new linked record. Only a currently recorded
 * Decision can be the prior record; a superseded or reversed one is history.
 */
export function supersedeRules(input: {
  priorStatus: string
  relationship: string
}): SupersedeCheck {
  if (!DECISION_RELATIONSHIPS.includes(input.relationship as DecisionRelationship)) {
    return { ok: false, message: 'That relationship is not available.' }
  }
  if (!DECISION_STATUSES.includes(input.priorStatus as DecisionStatus)) {
    return { ok: false, message: 'That Decision is in an unknown state.' }
  }
  if (input.priorStatus !== 'recorded') {
    return {
      ok: false,
      message:
        'Only a recorded Decision can be changed; the change is recorded as a new linked Decision.',
    }
  }
  return { ok: true }
}

/** The status the prior Decision moves to when a new linked Decision is recorded. */
export function resolvedPriorStatus(relationship: string): DecisionStatus {
  return relationship === 'reverses' ? 'reversed' : 'superseded'
}
