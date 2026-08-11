export const EXPORT_FORMAT = 'trekie-json-v1' as const
export const RECOVERABLE_DELETION_DAYS = 30 as const
export const PERMANENT_DELETION_CONFIRMATION = 'DELETE FOREVER' as const
export const RECOVERABLE_DELETION_CONFIRMATION = 'MOVE TO RECENTLY DELETED' as const
export const ACCOUNT_DELETION_CONFIRMATION = 'DELETE MY ACCOUNT' as const
export const ACCOUNT_DELETION_NOW_CONFIRMATION = 'DELETE MY ACCOUNT NOW' as const

export const EXPORT_OBJECT_TYPES = [
  'account profile',
  'captures and capture provenance',
  'imports and import item provenance',
  'Inbox suggestions and AI proposals',
  'AI permission scopes and audit history',
  'areas and goals',
  'projects and project hierarchy',
  'project memberships',
  'tasks and workstreams',
  'next actions and plans',
  'focus sessions and session closes',
  'reviews and review decisions',
  'blockers and dependencies',
  'questions and immutable decisions',
  'notes and source integrity blocks',
  'file references and project links',
  'topics and context feedback',
  'progress, skills, and evidence',
  'commercial entitlement and checkout history',
  'agent Work Reports and governed future items',
] as const

export type ExportObjectType = (typeof EXPORT_OBJECT_TYPES)[number]
export type DeletionMode = 'recoverable' | 'permanent'
export type DeletionVisibility = 'private' | 'shared'

export type ExportPlan = {
  readonly format: typeof EXPORT_FORMAT
  readonly formatLabel: string
  readonly includedObjectTypes: readonly ExportObjectType[]
  readonly scope: Readonly<{
    ownerId: string
    sharedProjectIds: readonly string[]
  }>
  readonly objectCounts: Readonly<Record<string, number>>
  readonly notes: readonly string[]
  readonly generatedAt: string
}

export function buildExportPlan(input: {
  readonly ownerId: string
  readonly sharedProjectIds: readonly string[]
  readonly objectCounts: Readonly<Record<string, number>>
  readonly generatedAt: Date
}): ExportPlan {
  return {
    format: EXPORT_FORMAT,
    formatLabel: 'Trekie JSON v1',
    includedObjectTypes: EXPORT_OBJECT_TYPES,
    scope: {
      ownerId: input.ownerId,
      sharedProjectIds: [...input.sharedProjectIds],
    },
    objectCounts: { ...input.objectCounts },
    notes: [
      'Private records are included only for the signed-in owner.',
      'Shared Project records include ownership, membership, relationship, and provenance fields.',
      'Authentication secrets, sessions, and provider tokens are never exported.',
    ],
    generatedAt: input.generatedAt.toISOString(),
  }
}

export type ContentDeletionDecision =
  | Readonly<{
      ok: true
      recoverableDays?: number
      recoverableUntil?: string
      irreversible?: boolean
    }>
  | Readonly<{
      ok: false
      reason:
        | 'not_owner'
        | 'shared_history'
        | 'already_deleted'
        | 'not_deleted'
        | 'confirmation_required'
        | 'provenance_required'
        | 'recovery_expired'
      message: string
    }>

export function evaluateContentDeletion(input: {
  readonly mode: DeletionMode
  readonly actorId: string
  readonly ownerId: string
  readonly visibility: DeletionVisibility
  readonly deletedAt: Date | null
  readonly hasProvenanceDependents: boolean
  readonly confirmation: string | undefined
  readonly now: Date
}): ContentDeletionDecision {
  if (input.visibility === 'shared') {
    return {
      ok: false,
      reason: 'shared_history',
      message: 'Shared Project history stays intact and cannot be deleted from a personal workspace.',
    }
  }
  if (input.actorId !== input.ownerId) {
    return { ok: false, reason: 'not_owner', message: 'Only the owner can delete this content.' }
  }

  if (input.mode === 'recoverable') {
    if (input.deletedAt) {
      return { ok: false, reason: 'already_deleted', message: 'That content is already in Recently deleted.' }
    }
    return {
      ok: true,
      recoverableDays: RECOVERABLE_DELETION_DAYS,
      recoverableUntil: new Date(
        input.now.getTime() + RECOVERABLE_DELETION_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString(),
    }
  }

  if (!input.deletedAt) {
    return { ok: false, reason: 'not_deleted', message: 'Move the content to Recently deleted before permanent deletion.' }
  }
  if (input.confirmation !== PERMANENT_DELETION_CONFIRMATION) {
    return {
      ok: false,
      reason: 'confirmation_required',
      message: `Type ${PERMANENT_DELETION_CONFIRMATION} to confirm the irreversible deletion.`,
    }
  }
  if (input.hasProvenanceDependents) {
    return {
      ok: false,
      reason: 'provenance_required',
      message: 'This record is still provenance for other content. Keep it recoverable so history is not silently broken.',
    }
  }
  return { ok: true, irreversible: true }
}

export function isWithinRecoveryWindow(deletedAt: Date, now: Date): boolean {
  const age = now.getTime() - deletedAt.getTime()
  return age >= 0 && age < RECOVERABLE_DELETION_DAYS * 24 * 60 * 60 * 1000
}

export function classifyAccountDeletionRows(
  rows: readonly Readonly<{
    id: string
    visibility: DeletionVisibility
    preservesSharedHistory: boolean
  }>[],
): Readonly<{ softDeleteIds: readonly string[]; retainedIds: readonly string[] }> {
  const softDeleteIds: string[] = []
  const retainedIds: string[] = []
  for (const row of rows) {
    if (row.visibility === 'shared' || row.preservesSharedHistory) retainedIds.push(row.id)
    else softDeleteIds.push(row.id)
  }
  return { softDeleteIds, retainedIds }
}
