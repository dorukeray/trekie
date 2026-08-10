import { and, eq } from 'drizzle-orm'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  aiPermissionScopes,
  aiProposals,
  captureSuggestions,
  plans,
} from '../../db/schema.ts'
import {
  AI_SCOPES,
  AI_SCOPE_DESCRIPTIONS,
  AI_SCOPE_LABELS,
  type AiScope,
} from '../../domain/ai-activity.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { insertAiAuditEvent } from '../ai-activity-store.ts'

const scopeInput = z.enum(AI_SCOPES)

export type AiActivitySettingsView = {
  permissions: Array<{
    scope: AiScope
    label: string
    description: string
    enabled: boolean
    revision: number
    lastUsedAt: string | null
  }>
  history: Array<{
    id: string
    scope: string
    scopeLabel: string
    actionType: string
    status: string
    targetType: string
    targetId: string
    targetLabel: string
    affectedObjects: Array<{ type: string; id: string; label: string }>
    recommendation: string
    reason: string
    evidence: string
    effect: string
    reversal: string
    diff: Record<string, unknown> | null
    revision: number
    createdAt: string
    decidedAt: string | null
    reversedAt: string | null
    reversible: boolean
  }>
  recentUses: Array<{
    id: string
    eventType: string
    scope: string | null
    scopeLabel: string | null
    proposalId: string | null
    summary: string
    createdAt: string
  }>
}

function scopeLabel(scope: string | null) {
  return scope && scope in AI_SCOPE_LABELS
    ? AI_SCOPE_LABELS[scope as AiScope]
    : null
}

async function loadSettings(ownerId: string): Promise<AiActivitySettingsView> {
  const [permissionRows, useRows, proposalRows] = await Promise.all([
    db.query.aiPermissionScopes.findMany({
      where: (row, { eq }) => eq(row.ownerId, ownerId),
    }),
    db.query.aiAuditEvents.findMany({
      where: (row, { and, eq }) =>
        and(eq(row.ownerId, ownerId), eq(row.eventType, 'automated_use')),
      orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      limit: 20,
    }),
    db.query.aiProposals.findMany({
      where: (row, { and, eq, isNull }) =>
        and(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      limit: 50,
    }),
  ])

  const lastUsedByScope = new Map<string, string>()
  for (const event of useRows) {
    if (event.scope && !lastUsedByScope.has(event.scope)) {
      lastUsedByScope.set(event.scope, event.createdAt.toISOString())
    }
  }

  const reversibleProposalIds = new Set<string>()
  await Promise.all(
    proposalRows
      .filter((proposal) => proposal.status === 'accepted' && proposal.targetType === 'plan')
      .map(async (proposal) => {
        const currentPlan = await db.query.plans.findFirst({
          where: (row, { and, eq, isNull }) =>
            and(eq(row.id, proposal.targetId), eq(row.ownerId, ownerId), eq(row.status, 'accepted'), isNull(row.deletedAt)),
          columns: { date: true },
        })
        if (!currentPlan) return
        const priorPlan = await db.query.plans.findFirst({
          where: (row, { and, eq, isNull }) =>
            and(eq(row.ownerId, ownerId), eq(row.date, currentPlan.date), eq(row.status, 'superseded'), isNull(row.deletedAt)),
          columns: { id: true },
        })
        if (priorPlan) reversibleProposalIds.add(proposal.id)
      }),
  )

  return {
    permissions: AI_SCOPES.map((scope) => {
      const row = permissionRows.find((candidate) => candidate.scope === scope)
      return {
        scope,
        label: AI_SCOPE_LABELS[scope],
        description: AI_SCOPE_DESCRIPTIONS[scope],
        enabled: row?.enabled !== 0,
        revision: row?.revision ?? 1,
        lastUsedAt: lastUsedByScope.get(scope) ?? null,
      }
    }),
    history: proposalRows.map((proposal) => ({
      id: proposal.id,
      scope: proposal.scope,
      scopeLabel: AI_SCOPE_LABELS[proposal.scope],
      actionType: proposal.actionType,
      status: proposal.status,
      targetType: proposal.targetType,
      targetId: proposal.targetId,
      targetLabel: proposal.targetLabel,
      affectedObjects: proposal.affectedObjects ?? [],
      recommendation: proposal.recommendation,
      reason: proposal.reason,
      evidence: proposal.evidence,
      effect: proposal.effect,
      reversal: proposal.reversal,
      diff: proposal.diff ?? null,
      revision: proposal.revision,
      createdAt: proposal.createdAt.toISOString(),
      decidedAt: proposal.decidedAt?.toISOString() ?? null,
      reversedAt: proposal.reversedAt?.toISOString() ?? null,
      reversible: reversibleProposalIds.has(proposal.id),
    })),
    recentUses: useRows.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      scope: event.scope,
      scopeLabel: scopeLabel(event.scope),
      proposalId: event.proposalId,
      summary: event.summary,
      createdAt: event.createdAt.toISOString(),
    })),
  }
}

export const aiActivityRouter = t.router({
  getSettings: protectedProcedure.query(({ ctx }) =>
    loadSettings(ctx.auth.user.id),
  ),

  updatePermission: protectedProcedure
    .input(
      z.object({
        scope: scopeInput,
        enabled: z.boolean(),
        expectedRevision: z.number().int().positive(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const current = await db.query.aiPermissionScopes.findFirst({
        where: (row, { and, eq }) =>
          and(eq(row.ownerId, ctx.auth.user.id), eq(row.scope, input.scope)),
      })
      if (current && current.revision !== input.expectedRevision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'AI permissions changed in another window. Reload and try again.',
        })
      }
      if (!current && input.expectedRevision !== 1) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'AI permissions changed in another window. Reload and try again.',
        })
      }

      const now = new Date()
      const updated = await db.transaction(async (tx) => {
        const row = current
          ? (
              await tx
                .update(aiPermissionScopes)
                .set({
                  enabled: input.enabled ? 1 : 0,
                  revision: current.revision + 1,
                  updatedAt: now,
                })
                .where(
                  and(
                    eq(aiPermissionScopes.id, current.id),
                    eq(aiPermissionScopes.revision, current.revision),
                  ),
                )
                .returning()
            )[0]
          : (
              await tx
                .insert(aiPermissionScopes)
                .values({
                  ownerId: ctx.auth.user.id,
                  scope: input.scope,
                  enabled: input.enabled ? 1 : 0,
                  revision: 1,
                  createdAt: now,
                  updatedAt: now,
                })
                .returning()
            )[0]
        if (!row) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'AI permissions changed in another window. Reload and try again.',
          })
        }
        await insertAiAuditEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'permission_changed',
          scope: input.scope,
          summary: `${AI_SCOPE_LABELS[input.scope]} ${input.enabled ? 'enabled' : 'disabled'} for future automated uses. Prior history was kept.`,
        })
        return row
      })
      return {
        scope: updated.scope,
        enabled: updated.enabled !== 0,
        revision: updated.revision,
      }
    }),

  rejectProposal: protectedProcedure
    .input(z.object({ proposalId: z.string(), expectedRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const proposal = await db.query.aiProposals.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(
            eq(row.id, input.proposalId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!proposal) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That proposal could not be found.' })
      if (!['draft', 'presented'].includes(proposal.status)) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Only a presented proposal can be rejected.' })
      }
      if (proposal.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This proposal changed. Reload before rejecting.' })
      }

      const result = await db.transaction(async (tx) => {
        if (proposal.targetType === 'plan') {
          const targetPlan = await tx.query.plans.findFirst({
            where: (row, { and, eq }) =>
              and(eq(row.id, proposal.targetId), eq(row.ownerId, ctx.auth.user.id)),
            columns: { date: true },
          })
          const pendingPlans = targetPlan
            ? await tx.query.plans.findMany({
                where: (row, { and, eq }) =>
                  and(eq(row.ownerId, ctx.auth.user.id), eq(row.date, targetPlan.date), eq(row.status, 'proposed')),
                columns: { id: true },
              })
            : []
          await tx
            .delete(plans)
            .where(
              and(
                eq(plans.ownerId, ctx.auth.user.id),
                ...(targetPlan ? [eq(plans.date, targetPlan.date)] : [eq(plans.id, proposal.targetId)]),
                eq(plans.status, 'proposed'),
              ),
            )
          for (const pendingPlan of pendingPlans) {
            const pendingProposal = await tx.query.aiProposals.findFirst({
              where: (row, { and, eq }) =>
                and(
                  eq(row.ownerId, ctx.auth.user.id),
                  eq(row.targetType, 'plan'),
                  eq(row.targetId, pendingPlan.id),
                  eq(row.status, 'presented'),
                ),
            })
            if (pendingProposal && pendingProposal.id !== proposal.id) {
              await tx
                .update(aiProposals)
                .set({ status: 'rejected', revision: pendingProposal.revision + 1, decidedAt: new Date(), updatedAt: new Date() })
                .where(eq(aiProposals.id, pendingProposal.id))
              await insertAiAuditEvent(tx, {
                ownerId: ctx.auth.user.id,
                eventType: 'proposal_rejected',
                scope: pendingProposal.scope,
                proposalId: pendingProposal.id,
                targetType: pendingProposal.targetType,
                targetId: pendingProposal.targetId,
                summary: 'Rejected the planning suggestion. No consequential change was applied.',
              })
            }
          }
        }
        if (proposal.targetType === 'capture_suggestion') {
          await tx
            .update(captureSuggestions)
            .set({ status: 'rejected', decidedAt: new Date(), updatedAt: new Date() })
            .where(
              and(
                eq(captureSuggestions.id, proposal.targetId),
                eq(captureSuggestions.ownerId, ctx.auth.user.id),
              ),
            )
        }
        const [updated] = await tx
          .update(aiProposals)
          .set({
            status: 'rejected',
            revision: proposal.revision + 1,
            decidedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(aiProposals.id, proposal.id),
              eq(aiProposals.ownerId, ctx.auth.user.id),
              eq(aiProposals.revision, proposal.revision),
            ),
          )
          .returning()
        if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'This proposal changed. Reload before rejecting.' })
        await insertAiAuditEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'proposal_rejected',
          scope: proposal.scope,
          proposalId: proposal.id,
          targetType: proposal.targetType,
          targetId: proposal.targetId,
          summary: `Rejected: ${proposal.targetLabel}. No consequential change was applied.`,
        })
        return updated
      })
      return { ok: true as const, proposalId: result.id, status: result.status }
    }),

  reverseAcceptedProposal: protectedProcedure
    .input(z.object({ proposalId: z.string(), expectedRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const proposal = await db.query.aiProposals.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.id, input.proposalId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)),
      })
      if (!proposal) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That proposal could not be found.' })
      if (proposal.status !== 'accepted' || proposal.targetType !== 'plan') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That accepted change cannot be undone here.' })
      }
      if (proposal.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This accepted change changed. Reload before undoing.' })
      }

      const current = await db.query.plans.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.id, proposal.targetId), eq(row.ownerId, ctx.auth.user.id), eq(row.status, 'accepted'), isNull(row.deletedAt)),
      })
      if (!current) throw new TRPCError({ code: 'BAD_REQUEST', message: 'The accepted plan is no longer available to undo.' })
      if (proposal.targetRevision !== null && proposal.targetRevision !== current.revision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'The accepted plan changed since this proposal. Reload before undoing.',
        })
      }
      const previous = await db.query.plans.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.ownerId, ctx.auth.user.id), eq(row.date, current.date), eq(row.status, 'superseded'), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.updatedAt), desc(row.createdAt), desc(row.id)],
      })
      if (!previous) throw new TRPCError({ code: 'BAD_REQUEST', message: 'There is no prior accepted state to restore.' })

      await db.transaction(async (tx) => {
        await tx.update(plans).set({ status: 'superseded', updatedAt: new Date() }).where(eq(plans.id, current.id))
        await tx.update(plans).set({ status: 'accepted', revision: previous.revision + 1, updatedAt: new Date() }).where(eq(plans.id, previous.id))
        const [updated] = await tx
          .update(aiProposals)
          .set({ status: 'reversed', revision: proposal.revision + 1, reversedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.ownerId, ctx.auth.user.id), eq(aiProposals.revision, proposal.revision)))
          .returning()
        if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'This accepted change changed. Reload before undoing.' })
        await insertAiAuditEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'proposal_reversed',
          scope: proposal.scope,
          proposalId: proposal.id,
          targetType: proposal.targetType,
          targetId: proposal.targetId,
          summary: `Reversed accepted change: ${proposal.targetLabel}. The prior accepted plan was restored.`,
        })
      })
      return { ok: true as const, proposalId: proposal.id, status: 'reversed' as const }
    }),
})
