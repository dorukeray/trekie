/**
 * Framework-free rules for the local-first continuity seam.
 *
 * The browser may keep working while a request is unavailable, but a replay
 * must never turn a newer accepted server revision into a silent overwrite.
 * These small value objects are shared conceptually by the API and client;
 * the API validates the wire shape with Zod at its boundary.
 */

export const CONTINUITY_OUTCOME_STATUSES = [
  'pending',
  'synchronized',
  'duplicate',
  'stale',
  'conflict',
  'failed',
] as const

export type ContinuityOutcomeStatus =
  (typeof CONTINUITY_OUTCOME_STATUSES)[number]

export type ContinuityVersion = Readonly<Record<string, unknown>>

export type DuplicateOutcome = {
  readonly status: 'duplicate'
  readonly idempotencyKey: string
  readonly entityId: string
  readonly serverRevision: number
}

export type RevisionMismatchOutcome = {
  readonly status: 'stale' | 'conflict'
  readonly idempotencyKey: string
  readonly entityId: string
  readonly scope: string
  readonly baseRevision: number
  readonly serverRevision: number
  readonly serverUpdatedAt: string
  readonly localVersion: ContinuityVersion
  readonly serverVersion: ContinuityVersion
}

export function duplicateOutcome(input: {
  readonly idempotencyKey: string
  readonly entityId: string
  readonly serverRevision: number
}): DuplicateOutcome {
  return {
    status: 'duplicate',
    idempotencyKey: input.idempotencyKey,
    entityId: input.entityId,
    serverRevision: input.serverRevision,
  }
}

export function classifyRevisionMismatch(input: {
  readonly kind: 'stale' | 'conflict'
  readonly idempotencyKey: string
  readonly entityId: string
  readonly scope: string
  readonly baseRevision: number
  readonly serverRevision: number
  readonly serverUpdatedAt: string
  readonly localVersion: ContinuityVersion
  readonly serverVersion: ContinuityVersion
}): RevisionMismatchOutcome {
  return {
    status: input.kind,
    idempotencyKey: input.idempotencyKey,
    entityId: input.entityId,
    scope: input.scope,
    baseRevision: input.baseRevision,
    serverRevision: input.serverRevision,
    serverUpdatedAt: input.serverUpdatedAt,
    localVersion: input.localVersion,
    serverVersion: input.serverVersion,
  }
}

export function recoveryNotice(
  status: 'pending' | 'failed' | 'conflict',
): string {
  switch (status) {
    case 'pending':
      return 'Saved on this device. Not synchronized yet.'
    case 'failed':
      return 'Saved on this device, but synchronization failed. Retry when ready.'
    case 'conflict':
      return 'Saved on this device. Both versions need your decision.'
  }
}
