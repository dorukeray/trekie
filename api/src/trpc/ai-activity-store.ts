import { db } from '../db/client.ts'
import { aiAuditEvents, aiProposals } from '../db/schema.ts'
import type { AiAffectedObject, AiAuditEventType, AiScope } from '../domain/ai-activity.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type AiProposalInsert = {
  ownerId: string
  visibility?: 'private' | 'shared'
  sharedProjectId?: string | null
  scope: AiScope
  actionType: string
  targetType: string
  targetId: string
  targetRevision?: number | null
  targetLabel: string
  affectedObjects: AiAffectedObject[]
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  sourceReportId?: string | null
  diff?: Record<string, unknown> | null
  inputFingerprint?: string | null
  status?: 'draft' | 'presented'
  origin?: 'user' | 'import' | 'integration' | 'ai_draft'
}

export async function insertAiProposal(
  tx: Transaction,
  input: AiProposalInsert,
): Promise<typeof aiProposals.$inferSelect> {
  const now = new Date()
  const [proposal] = await tx
    .insert(aiProposals)
    .values({
      ownerId: input.ownerId,
      visibility: input.visibility ?? 'private',
      sharedProjectId: input.sharedProjectId ?? null,
      scope: input.scope,
      actionType: input.actionType,
      targetType: input.targetType,
      targetId: input.targetId,
      targetRevision: input.targetRevision ?? null,
      targetLabel: input.targetLabel,
      affectedObjects: input.affectedObjects,
      recommendation: input.recommendation,
      reason: input.reason,
      evidence: input.evidence,
      effect: input.effect,
      reversal: input.reversal,
      sourceReportId: input.sourceReportId ?? null,
      diff: input.diff ?? null,
      inputFingerprint: input.inputFingerprint ?? null,
      status: input.status ?? 'presented',
      origin: input.origin ?? 'ai_draft',
      createdAt: now,
      updatedAt: now,
    })
    .returning()
  return proposal
}

export async function insertAiAuditEvent(
  tx: Transaction,
  input: {
    ownerId: string
    eventType: AiAuditEventType
    scope?: AiScope | null
    proposalId?: string | null
    targetType?: string | null
    targetId?: string | null
    summary: string
  },
) {
  const [event] = await tx
    .insert(aiAuditEvents)
    .values({
      ownerId: input.ownerId,
      eventType: input.eventType,
      scope: input.scope ?? null,
      proposalId: input.proposalId ?? null,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      summary: input.summary,
    })
    .returning()
  return event
}

/** Missing scope rows intentionally mean enabled, preserving the manual path. */
export async function isAiScopeEnabled(ownerId: string, scope: AiScope) {
  const row = await db.query.aiPermissionScopes.findFirst({
    where: (permission, { and, eq }) =>
      and(eq(permission.ownerId, ownerId), eq(permission.scope, scope)),
  })
  return row?.enabled !== 0
}
