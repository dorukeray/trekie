/**
 * Governed Inbox processing (Ticket 13) — framework-free rules.
 *
 * Design authority: M04 §3.2 (Capture → destination → trade-off → confirm),
 * M05 §4.20 (Inbox: suggestions visible and separate, one Confirm action per
 * destination, batch groups only similar low-risk actions, archive preserves
 * content, delete follows the recovery policy), M06 §5.2 (Capture lifecycle
 * Inbox/Processing/Routed/Archived/Deleted; "captures retain provenance after
 * conversion"), M07 §6.2 (proposal contract: recommendation, reason, evidence,
 * effect, reversal — proposals stay editable until accepted), M12 §11.5/§11.6
 * (the accepted Today plan is the reference against which activation cost is
 * judged), M17 INBOX-01..06, US-34..US-37.
 *
 * The original Capture is immutable provenance: NO rule in this module ever
 * rewrites capture content. Classification suggestions live in their own
 * record, are editable until accepted, and are never applied without an
 * explicitly confirmed destination.
 */

// --- Destination vocabulary (M04 §3.2 step 6, ticket checkbox 2) ---

export type InboxDestination =
  | 'task'
  | 'note'
  | 'idea'
  | 'question'
  | 'source'
  | 'decision'
  | 'project'

export const INBOX_DESTINATIONS: readonly InboxDestination[] = [
  'task',
  'note',
  'idea',
  'question',
  'source',
  'decision',
  'project',
]

/**
 * Destinations that add a commitment to the workload. M04 §3.2 step 8: "If
 * activation adds a commitment, Trekie shows the attention trade-off before
 * confirmation." A Task is executable work and a Project is a commitment to
 * produce a result; the other five destinations create reference or knowledge
 * records that never appear as work.
 */
export const COMMITMENT_DESTINATIONS: readonly InboxDestination[] = [
  'task',
  'project',
]

/** M04 §3.2 step 8 / US-36: only commitments demand the trade-off. */
export function requiresAttentionTradeOff(destination: string): boolean {
  return COMMITMENT_DESTINATIONS.includes(destination as InboxDestination)
}

// --- Suggestion lifecycle (M06 §5.2 AI proposal, persisted) ---

export type SuggestionStatus = 'pending' | 'accepted' | 'rejected'

export const SUGGESTION_STATUSES: readonly SuggestionStatus[] = [
  'pending',
  'accepted',
  'rejected',
]

// --- Deterministic classification heuristics (Ticket 13) ---

export type DestinationSuggestion = {
  destination: InboxDestination
  /** Why this destination was chosen, in plain language. */
  reason: string
  /** The concrete signals from the capture text that fired. */
  evidence: string
}

const QUESTION_START =
  /^(what|why|how|when|where|who|should|is|are|does|do|can|could|would|will|which|whose|whom)\b/i
const TASK_VERB_START =
  /^(write|create|fix|define|implement|plan|design|build|call|email|read|review|update|send|buy|prepare|organize|complete|research|specify|draft|refine|test|ship|publish|collect|schedule|contact|hire|launch|investigate|verify|set up|setup|summarize|document|migrate|deploy|ship)\b/i
const DECISION_WORD = /\b(decide|decision|decided|conclusion)\b/i
const IDEA_WORD = /\b(idea|what if|imagine|brainstorm)\b/i
const SOURCE_WORD = /\b(http|https|www\.|source|reference|url|link)\b/i
const PROJECT_WORD = /\b(project|initiative|program)\b/i

/**
 * The deterministic suggestion engine for this slice. The AI provider is
 * deliberately unfrozen (CLAUDE.md Technical Decision rule); these keyword
 * heuristics stand in for it and follow the same contract: the output is a
 * separate, editable suggestion — never an applied destination.
 */
export function suggestDestination(content: string): DestinationSuggestion {
  const text = content.trim()

  // "What if…" is an ideation prompt, not an information question — it must
  // win over the generic question-word check below.
  if (/^what if\b/i.test(text)) {
    return {
      destination: 'idea',
      reason: 'It proposes a possibility worth keeping as an Idea.',
      evidence: 'Matched: the "what if" idea signal.',
    }
  }
  if (text.includes('?') || QUESTION_START.test(text)) {
    return {
      destination: 'question',
      reason: 'It reads as an open question that needs an answer.',
      evidence: 'Matched: a question mark or a question word.',
    }
  }
  if (DECISION_WORD.test(text)) {
    return {
      destination: 'decision',
      reason: 'It settles a choice that should be recorded as a Decision.',
      evidence: 'Matched: the word "decision" or "decide".',
    }
  }
  if (IDEA_WORD.test(text)) {
    return {
      destination: 'idea',
      reason: 'It proposes a possibility worth keeping as an Idea.',
      evidence: 'Matched: the word "idea" or "what if".',
    }
  }
  if (SOURCE_WORD.test(text)) {
    return {
      destination: 'source',
      reason: 'It points at material to keep as a Source reference.',
      evidence: 'Matched: a link or source reference.',
    }
  }
  if (PROJECT_WORD.test(text)) {
    return {
      destination: 'project',
      reason: 'It names an effort big enough to become a Project.',
      evidence: 'Matched: the word "project".',
    }
  }
  if (TASK_VERB_START.test(text)) {
    return {
      destination: 'task',
      reason: 'It starts with an action verb — executable work.',
      evidence: 'Matched: an action verb at the start.',
    }
  }
  return {
    destination: 'note',
    reason: 'It is a thought worth keeping; no commitment signal stood out.',
    evidence: 'Matched: no question, decision, source, or task signal.',
  }
}

// --- The M07 §6.2 proposal contract ---

export type SuggestionContract = {
  /** The exact proposed change. */
  recommendation: string
  /** Why Trekie recommends it now. */
  reason: string
  /** The user data or constraint supporting it. */
  evidence: string
  /** What will move, change, or become unavailable. */
  effect: string
  /** How the user can undo the accepted change. */
  reversal: string
}

const DESTINATION_ARTICLE: Record<InboxDestination, string> = {
  task: 'a Task',
  note: 'a Note',
  idea: 'an Idea',
  question: 'a Question',
  source: 'a Source record',
  decision: 'a Decision',
  project: 'a Project',
}

/**
 * Builds the five-field proposal contract (M07 §6.2) for a suggested
 * destination. The user sees all five before deciding; the capture is never
 * rewritten by any of them.
 */
export function buildSuggestionContract(
  destination: InboxDestination,
  suggestion: DestinationSuggestion,
): SuggestionContract {
  const object = DESTINATION_ARTICLE[destination]
  return {
    recommendation: `Turn this capture into ${object}.`,
    reason: suggestion.reason,
    evidence: suggestion.evidence,
    effect: `${capitalize(object)} will be created from the capture content when you confirm. The capture itself stays in your Inbox, unchanged, until you confirm.`,
    reversal:
      'You can delete the created record later; your original capture is always preserved.',
  }
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

// --- Suggestion payloads (editable until accepted) ---

export type DestinationPayload = Record<string, string>

export type PayloadValidation =
  | { ok: true; payload: DestinationPayload }
  | { ok: false; message: string }

/**
 * Default payload for a destination, pre-filled from the capture content so
 * the user edits rather than retypes (M05 §4.20). Every field stays editable.
 */
export function defaultPayload(
  destination: InboxDestination,
  content: string,
): DestinationPayload {
  switch (destination) {
    case 'task':
      return { action: content, definitionOfDone: '', projectId: '' }
    case 'note':
    case 'idea':
      return { title: '', content }
    case 'question':
      return { text: content, whyItMatters: '', projectId: '' }
    case 'source':
      return { reference: content }
    case 'decision':
      return { statement: content, context: '', rationale: '', projectId: '' }
    case 'project':
      return { name: '', purpose: '', desiredResult: content, definitionOfDone: '' }
  }
}

/**
 * Validates an explicit destination payload against the required fields of
 * the object it would create. Reuses the canonical draft validators so the
 * Inbox route cannot create an object the regular creation routes would
 * refuse (same rules, same vocabulary).
 */
export function validateSuggestionPayload(
  destination: string,
  payload: DestinationPayload,
): PayloadValidation {
  if (!INBOX_DESTINATIONS.includes(destination as InboxDestination)) {
    return { ok: false, message: 'Choose a valid destination.' }
  }

  switch (destination as InboxDestination) {
    case 'task': {
      if (!payload.action?.trim()) {
        return { ok: false, message: 'A task needs a concrete action.' }
      }
      if (!payload.definitionOfDone?.trim()) {
        return { ok: false, message: 'What does done mean for this task?' }
      }
      if (!payload.projectId?.trim()) {
        return { ok: false, message: 'Choose a Project for this Task.' }
      }
      return { ok: true, payload: trimPayload(payload, ['action', 'definitionOfDone']) }
    }
    case 'note':
    case 'idea': {
      if (!payload.content?.trim()) {
        return { ok: false, message: 'Write something down first.' }
      }
      return { ok: true, payload: trimPayload(payload, ['title', 'content']) }
    }
    case 'question': {
      if (!payload.text?.trim()) {
        return { ok: false, message: 'What is the question?' }
      }
      if (!payload.whyItMatters?.trim()) {
        return { ok: false, message: 'Say why the answer matters.' }
      }
      if (!payload.projectId?.trim()) {
        return { ok: false, message: 'Choose a Project for this Question.' }
      }
      return { ok: true, payload: trimPayload(payload, ['text', 'whyItMatters']) }
    }
    case 'source': {
      if (!payload.reference?.trim()) {
        return { ok: false, message: 'What is the source reference?' }
      }
      return { ok: true, payload: trimPayload(payload, ['reference']) }
    }
    case 'decision': {
      if (!payload.statement?.trim()) {
        return { ok: false, message: 'What is the decision?' }
      }
      if (!payload.context?.trim()) {
        return { ok: false, message: 'What is the situation being decided?' }
      }
      if (!payload.rationale?.trim()) {
        return { ok: false, message: 'Why this way rather than the alternatives?' }
      }
      if (!payload.projectId?.trim()) {
        return { ok: false, message: 'Choose a Project for this Decision.' }
      }
      return {
        ok: true,
        payload: trimPayload(payload, ['statement', 'context', 'rationale']),
      }
    }
    case 'project': {
      if (!payload.purpose?.trim()) {
        return { ok: false, message: 'Say why this result matters.' }
      }
      if (!payload.desiredResult?.trim()) {
        return { ok: false, message: 'What are you trying to complete?' }
      }
      if (!payload.definitionOfDone?.trim()) {
        return { ok: false, message: 'What does done mean?' }
      }
      return {
        ok: true,
        payload: trimPayload(payload, [
          'name',
          'purpose',
          'desiredResult',
          'definitionOfDone',
        ]),
      }
    }
  }
}

/** Trims the given fields; unknown fields are preserved verbatim. */
function trimPayload(
  payload: DestinationPayload,
  fields: readonly string[],
): DestinationPayload {
  const result: DestinationPayload = { ...payload }
  for (const field of fields) {
    const value = result[field]
    if (typeof value === 'string') result[field] = value.trim()
  }
  return result
}

// --- Acceptance rules (US-34: nothing applies without explicit confirmation) ---

export type AcceptanceCheck = { ok: true } | { ok: false; message: string }

/**
 * Only an unprocessed, live Capture can be routed. The status guard makes
 * double-processing impossible and keeps the immutable-Capture invariant:
 * routing never rewrites content, it only marks the record processed.
 */
export function acceptClassificationRules(input: {
  captureStatus: string
  captureDeleted: boolean
}): AcceptanceCheck {
  if (input.captureDeleted) {
    return { ok: false, message: 'That capture could not be found.' }
  }
  if (input.captureStatus === 'routed') {
    return {
      ok: false,
      message: 'That capture has already been routed.',
    }
  }
  if (input.captureStatus !== 'inbox') {
    return {
      ok: false,
      message: 'That capture is no longer in the Inbox.',
    }
  }
  return { ok: true }
}

/** A suggestion can only be edited while it is still pending. */
export function editSuggestionRules(input: {
  suggestionStatus: string | null
}): AcceptanceCheck {
  if (input.suggestionStatus === null) {
    return { ok: true }
  }
  if (input.suggestionStatus !== 'pending') {
    return {
      ok: false,
      message: 'That suggestion has already been decided.',
    }
  }
  return { ok: true }
}

// --- Promotion trade-off (US-36, INBOX-03, M12) ---

export type AttentionTradeOff = {
  /** What would be created. */
  activation: string
  /** The accepted Today plan this commitment is judged against. */
  planSummary: string
  /** What the new commitment costs in attention. */
  attentionCost: string
  /** What will move, change, or become unavailable. */
  effect: string
  /** How the user can undo the activation. */
  reversal: string
}

export type AcceptedPlanContext = {
  capacity: string
  mainProjectName: string
  currentTaskText: string
}

/**
 * M04 §3.2 step 8 / M12 §11.5: promotion into active work surfaces the
 * attention trade-off against the ACCEPTED Today plan before activation. The
 * plan is read-only input here — nothing in this module changes it.
 */
export function attentionTradeOff(
  destination: InboxDestination,
  plan: AcceptedPlanContext | null,
): AttentionTradeOff {
  const object = DESTINATION_ARTICLE[destination]
  const planSummary = plan
    ? `Accepted plan for today · ${plan.capacity} capacity · Main outcome: ${plan.mainProjectName} · Current task: ${plan.currentTaskText}`
    : 'No accepted plan for today.'

  const attentionCost = plan
    ? `Today's accepted plan already reserves attention for "${plan.currentTaskText}". Adding ${object} is a new commitment: to give it real attention you would need to schedule it, which means displacing or delaying something already planned.`
    : `There is no accepted plan for today yet. Creating ${object} is still a commitment — it will need attention and scheduling once it exists.`

  return {
    activation: `${capitalize(object)} will be created from this capture.`,
    planSummary,
    attentionCost,
    effect: `The ${object.toLowerCase()} is created and the capture leaves the Inbox. Nothing is added to Today's accepted plan automatically.`,
    reversal:
      'You can delete the created record later; your original capture is always preserved.',
  }
}

/**
 * US-36 / INBOX-03: activation requires explicit approval of the trade-off.
 * Reject = no activation; nothing is created, the capture stays in the Inbox.
 */
export function promotionApprovalCheck(input: {
  destination: string
  tradeOffApproved: boolean
}): AcceptanceCheck {
  if (
    requiresAttentionTradeOff(input.destination) &&
    !input.tradeOffApproved
  ) {
    return {
      ok: false,
      message:
        'Approve the attention trade-off before activating this work. Nothing was created.',
    }
  }
  return { ok: true }
}

// --- Archive and Delete (INBOX-04, INBOX-05, M09 §7.3) ---

/**
 * INBOX-04: archive preserves content and creates no commitment. Only an
 * unprocessed capture can be archived; archived captures stay retrievable
 * through the archive list and can be restored to the Inbox.
 */
export function archiveCaptureRules(input: {
  captureStatus: string
  captureDeleted: boolean
}): AcceptanceCheck {
  return acceptClassificationRules(input)
}

/**
 * INBOX-05 / M09 §7.3: deletion is recoverable for 30 days — a soft-delete,
 * never a hard removal. Only an unprocessed capture can be deleted and a
 * deleted capture cannot be deleted again.
 */
export function deleteCaptureRules(input: {
  captureStatus: string
  captureDeleted: boolean
}): AcceptanceCheck {
  const check = acceptClassificationRules(input)
  if (!check.ok) return check
  return { ok: true }
}

/**
 * Restoring an archived or deleted capture returns it to the Inbox queue.
 * Recovery is always allowed; the content was never touched.
 */
export function recoverCaptureRules(input: {
  captureStatus: string
  captureDeleted: boolean
}): AcceptanceCheck {
  if (input.captureDeleted) {
    return { ok: false, message: 'That capture could not be found.' }
  }
  if (input.captureStatus === 'archived' || input.captureStatus === 'deleted') {
    return { ok: true }
  }
  return {
    ok: false,
    message: 'That capture is not archived or deleted.',
  }
}

// --- Batch processing (US-37, M05 §4.20) ---

export type BatchItem = {
  captureId: string
  destination: string
}

/**
 * US-37: batch processing applies only explicitly confirmed destinations.
 * The batch must be non-empty and each capture may appear once — a duplicate
 * would make one confirmation silently decide two payloads.
 */
export function validateBatchItems(
  items: readonly BatchItem[],
): AcceptanceCheck {
  if (items.length === 0) {
    return { ok: false, message: 'Choose at least one capture to process.' }
  }
  const seen = new Set<string>()
  for (const item of items) {
    if (seen.has(item.captureId)) {
      return {
        ok: false,
        message: 'A capture can only be processed once per batch.',
      }
    }
    seen.add(item.captureId)
    if (!INBOX_DESTINATIONS.includes(item.destination as InboxDestination)) {
      return { ok: false, message: 'Choose a valid destination for every item.' }
    }
  }
  return { ok: true }
}
