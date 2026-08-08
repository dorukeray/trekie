/**
 * Shared status vocabulary (Constitution §8.3). Status meaning always carries
 * text, never color alone (M10 §9.2).
 */
export const STATUS_LABELS: Record<string, string> = {
  planned: 'Planned',
  active: 'Active',
  waiting: 'Waiting',
  blocked: 'Blocked',
  paused: 'Paused',
  completed: 'Completed',
  achieved: 'Achieved',
  abandoned: 'Abandoned',
  archived: 'Archived',
  open: 'Open',
  researching: 'Researching',
  answered: 'Answered',
  dropped: 'Dropped',
  proposed: 'Proposed',
  recorded: 'Recorded',
  superseded: 'Superseded',
  reversed: 'Reversed',
  resolved: 'Resolved',
  cancelled: 'Cancelled',
  accepted: 'Accepted',
  rejected: 'Rejected',
  ready: 'Ready',
}

/** File-reference availability (Ticket 11): `unavailable` is recoverable. */
export const AVAILABILITY_LABELS: Record<string, string> = {
  available: 'Available',
  unavailable: 'Unavailable',
}

/** M06 §5.1 origin: where the object came from, shown with linked context. */
export const ORIGIN_LABELS: Record<string, string> = {
  user: 'User',
  import: 'Imported',
  integration: 'Integration',
  ai_draft: 'AI draft',
}

/** M13 §12.2 source-integrity classifications, shown on Notes (NOTE-02). */
export const SOURCE_INTEGRITY_LABELS: Record<string, string> = {
  direct_quotation: 'Direct quotation',
  source_summary: 'Source summary',
  user_interpretation: 'User interpretation',
  user_claim: 'User claim',
  ai_generated: 'AI-generated',
}

/** Inbox destinations (M04 §3.2 step 6; Ticket 13). */
export const DESTINATION_LABELS: Record<string, string> = {
  task: 'Task',
  note: 'Note',
  idea: 'Idea',
  question: 'Question',
  source: 'Source',
  decision: 'Decision',
  project: 'Project',
}
