/**
 * Framework-free rules for the AI trust surface (Ticket 28).
 *
 * These values are deliberately written in product language. The activity
 * screen exposes the scope and proposal contract, never private model traces
 * or hidden reasoning.
 */
export const AI_SCOPES = [
  'planning',
  'inbox',
  'knowledge',
  'focus',
  'reviews',
] as const

export type AiScope = (typeof AI_SCOPES)[number]

export const AI_SCOPE_LABELS: Record<AiScope, string> = {
  planning: 'Planning and Today',
  inbox: 'Inbox suggestions',
  knowledge: 'Relevant knowledge',
  focus: 'Focus preparation',
  reviews: 'Reviews and continuity',
}

export const AI_SCOPE_DESCRIPTIONS: Record<AiScope, string> = {
  planning: 'Drafts possible Today plans and explains their trade-offs.',
  inbox: 'Suggests where a Capture may belong. It never routes a Capture by itself.',
  knowledge: 'Surfaces relevant Notes and Topics without changing them.',
  focus: 'Drafts an intended output or first action for Focus preparation.',
  reviews: 'Drafts continuity fields during Reviews and session close.',
}

export const AI_PROPOSAL_STATUSES = [
  'draft',
  'presented',
  'accepted',
  'rejected',
  'expired',
  'reversed',
] as const

export type AiProposalStatus = (typeof AI_PROPOSAL_STATUSES)[number]

export const AI_AUDIT_EVENT_TYPES = [
  'automated_use',
  'proposal_presented',
  'proposal_accepted',
  'proposal_rejected',
  'proposal_expired',
  'proposal_reversed',
  'permission_changed',
] as const

export type AiAuditEventType = (typeof AI_AUDIT_EVENT_TYPES)[number]

export function scopeLabel(scope: AiScope): string {
  return AI_SCOPE_LABELS[scope]
}

export function scopeDescription(scope: AiScope): string {
  return AI_SCOPE_DESCRIPTIONS[scope]
}

export function isAiScope(value: string): value is AiScope {
  return (AI_SCOPES as readonly string[]).includes(value)
}

export function isAiProposalStatus(value: string): value is AiProposalStatus {
  return (AI_PROPOSAL_STATUSES as readonly string[]).includes(value)
}

/** A proposal can only move forward or be explicitly reversed. */
export function canTransitionProposal(
  from: AiProposalStatus,
  to: AiProposalStatus,
): boolean {
  if (from === to) return true
  if (from === 'draft' && to === 'presented') return true
  if ((from === 'draft' || from === 'presented') && (to === 'accepted' || to === 'rejected' || to === 'expired')) {
    return true
  }
  return from === 'accepted' && to === 'reversed'
}

export function proposalStatusLabel(status: AiProposalStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function defaultScopeEnabled(
  row: { readonly enabled: boolean } | null | undefined,
): boolean {
  return row?.enabled ?? true
}

export type AiAffectedObject = {
  readonly type: string
  readonly id: string
  readonly label: string
}
