import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { decisions, projectActivity, questions } from '../../db/schema.ts'
import {
  resolveQuestionRules,
  resolvedPriorStatus,
  supersedeRules,
  validateDecisionDraft,
  validateQuestionDraft,
} from '../../domain/questions.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { recordProgressEvent } from '../progress-store.ts'
import {
  loadReadableSourceNoteIds,
  projectSharingFields,
  requireProjectAccess,
  sharedProjectIdFor,
} from '../shared-project-access.ts'

export type QuestionResult = { ok: true; questionId: string }

export type DecisionResult = {
  ok: true
  decisionId: string
  resolvedQuestionId: string | null
}

export type QuestionView = {
  id: string
  projectId: string
  text: string
  whyItMatters: string
  status: string
  resolvedDecisionId: string | null
  createdAt: string
}

export type DecisionView = {
  id: string
  projectId: string
  statement: string
  context: string
  rationale: string
  alternatives: string | null
  evidence: string | null
  assumptions: string | null
  consequences: string | null
  reversalConditions: string | null
  status: string
  supersedesId: string | null
  sourceNoteId: string | null
  createdAt: string
}

const decisionFields = z.object({
  statement: z.string(),
  context: z.string(),
  rationale: z.string(),
  alternatives: z.string().optional(),
  evidence: z.string().optional(),
  assumptions: z.string().optional(),
  consequences: z.string().optional(),
  reversalConditions: z.string().optional(),
})

function toQuestionView(row: typeof questions.$inferSelect): QuestionView {
  return {
    id: row.id,
    projectId: row.projectId,
    text: row.text,
    whyItMatters: row.whyItMatters,
    status: row.status,
    resolvedDecisionId: row.resolvedDecisionId,
    createdAt: row.createdAt.toISOString(),
  }
}

function toDecisionView(
  row: typeof decisions.$inferSelect,
  sourceNoteId = row.sourceNoteId,
): DecisionView {
  return {
    id: row.id,
    projectId: row.projectId,
    statement: row.statement,
    context: row.context,
    rationale: row.rationale,
    alternatives: row.alternatives,
    evidence: row.evidence,
    assumptions: row.assumptions,
    consequences: row.consequences,
    reversalConditions: row.reversalConditions,
    status: row.status,
    supersedesId: row.supersedesId,
    sourceNoteId,
    createdAt: row.createdAt.toISOString(),
  }
}

export const questionsRouter = t.router({
  /**
   * Records an open Question (M05 §4.15): the question and why it matters,
   * stored separately from Tasks so uncertainty is never disguised as work.
   */
  createQuestion: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        text: z.string(),
        whyItMatters: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<QuestionResult> => {
      const validation = validateQuestionDraft({
        text: input.text,
        whyItMatters: input.whyItMatters,
      })
      if (!validation.ok) {
        const message =
          validation.errors.text ?? validation.errors.whyItMatters
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      const [created] = await db
        .insert(questions)
        .values({
          ownerId: ctx.auth.user.id,
          ...projectSharingFields(project),
          projectId: project.id,
          text: validation.draft.text,
          whyItMatters: validation.draft.whyItMatters,
          status: 'open',
        })
        .returning({ id: questions.id })

      await db.insert(projectActivity).values({
        ownerId: ctx.auth.user.id,
        projectId: project.id,
        type: 'status_change',
        description: `Question recorded: ${validation.draft.text}`,
      })

      return { ok: true, questionId: created.id }
    }),

  /** All Questions for one Project, newest first (M05 §4.15). */
  listProjectQuestions: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<Array<QuestionView>> => {
      const access = await requireProjectAccess(input, ctx.auth.user.id)
      const rows = await db
        .select()
        .from(questions)
        .where(
            and(
              eq(questions.projectId, input),
              isNull(questions.deletedAt),
              access.role === 'member'
                ? and(
                    eq(questions.visibility, 'shared'),
                    eq(questions.sharedProjectId, sharedProjectIdFor(access.project)),
                  )
                : or(
                    eq(questions.ownerId, ctx.auth.user.id),
                    and(
                      eq(questions.visibility, 'shared'),
                      eq(questions.sharedProjectId, sharedProjectIdFor(access.project)),
                    ),
                  ),
          ),
        )
        .orderBy(desc(questions.createdAt), desc(questions.id))

      return rows.map(toQuestionView)
    }),

  /**
   * Records a durable Decision (M05 §4.16). When questionId is given, the
   * Decision answers that Question: both records are kept and the Question
   * links to the Decision (checkbox: resolution preserves both).
   */
  recordDecision: protectedProcedure
    .input(decisionFields.extend({ projectId: z.string(), questionId: z.string().optional() }))
    .mutation(async ({ ctx, input }): Promise<DecisionResult> => {
      const validation = validateDecisionDraft(input)
      if (!validation.ok) {
        const message =
          validation.errors.statement ??
          validation.errors.context ??
          validation.errors.rationale
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      let question: (typeof questions.$inferSelect) | null = null
      if (input.questionId) {
        question =
          (await db.query.questions.findFirst({
            where: (row, { eq, and: all, isNull }) =>
              all(
                eq(row.id, input.questionId!),
                eq(row.projectId, project.id),
                isNull(row.deletedAt),
                access.role === 'member'
                  ? and(
                      eq(row.visibility, 'shared'),
                      eq(row.sharedProjectId, sharedProjectIdFor(project)),
                    )
                  : or(
                      eq(row.ownerId, ctx.auth.user.id),
                      and(
                        eq(row.visibility, 'shared'),
                        eq(row.sharedProjectId, sharedProjectIdFor(project)),
                      ),
                    ),
              ),
          })) ?? null
        if (!question) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'That Question could not be found.',
          })
        }
        const resolution = resolveQuestionRules({ questionStatus: question.status })
        if (!resolution.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: resolution.message })
        }
      }

      const created = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(decisions)
          .values({
            ownerId: ctx.auth.user.id,
            ...projectSharingFields(project),
            projectId: project.id,
            statement: validation.draft.statement,
            context: validation.draft.context,
            rationale: validation.draft.rationale,
            alternatives: validation.draft.alternatives,
            evidence: validation.draft.evidence,
            assumptions: validation.draft.assumptions,
            consequences: validation.draft.consequences,
            reversalConditions: validation.draft.reversalConditions,
            status: 'recorded',
          })
          .returning()

        if (question) {
          await tx
            .update(questions)
            .set({
              status: 'answered',
              resolvedDecisionId: inserted.id,
              revision: question.revision + 1,
              updatedAt: new Date(),
            })
            .where(eq(questions.id, question.id))
        }

        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          type: 'status_change',
          description: `Decision recorded: ${validation.draft.statement}`,
        })

        await recordProgressEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'decision',
          sourceType: 'decision',
          sourceId: inserted.id,
        })

        return inserted
      })

      return {
        ok: true,
        decisionId: created.id,
        resolvedQuestionId: question?.id ?? null,
      }
    }),

  /**
   * Corrects, supersedes, or reverses a recorded Decision (M06 §5.3). The
   * prior record is NEVER rewritten: a new linked Decision is recorded and the
   * prior one moves to Superseded or Reversed (PROJECT-09).
   */
  supersedeDecision: protectedProcedure
    .input(
      decisionFields.extend({
        decisionId: z.string(),
        relationship: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<DecisionResult> => {
      const validation = validateDecisionDraft(input)
      if (!validation.ok) {
        const message =
          validation.errors.statement ??
          validation.errors.context ??
          validation.errors.rationale
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const prior = await db.query.decisions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.decisionId),
            isNull(row.deletedAt),
          ),
      })
      if (!prior) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Decision could not be found.',
        })
      }

      const access = await requireProjectAccess(prior.projectId, ctx.auth.user.id)
      if (
        access.role === 'member' &&
        (prior.visibility !== 'shared' ||
          prior.sharedProjectId !== sharedProjectIdFor(access.project))
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Decision is not part of the shared Project.',
        })
      }

      const check = supersedeRules({
        priorStatus: prior.status,
        relationship: input.relationship,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const created = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(decisions)
          .values({
            ownerId: ctx.auth.user.id,
            ...projectSharingFields(access.project),
            projectId: prior.projectId,
            statement: validation.draft.statement,
            context: validation.draft.context,
            rationale: validation.draft.rationale,
            alternatives: validation.draft.alternatives,
            evidence: validation.draft.evidence,
            assumptions: validation.draft.assumptions,
            consequences: validation.draft.consequences,
            reversalConditions: validation.draft.reversalConditions,
            status: 'recorded',
            supersedesId: prior.id,
          })
          .returning()

        await tx
          .update(decisions)
          .set({
            status: resolvedPriorStatus(input.relationship),
            revision: prior.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(decisions.id, prior.id))

        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: prior.projectId,
          type: 'status_change',
          description: `Decision correction recorded: ${validation.draft.statement}`,
        })

        await recordProgressEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'decision',
          sourceType: 'decision',
          sourceId: inserted.id,
        })

        return inserted
      })

      return { ok: true, decisionId: created.id, resolvedQuestionId: null }
    }),

  /** All Decisions for one Project, newest first. */
  listProjectDecisions: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<Array<DecisionView>> => {
      const access = await requireProjectAccess(input, ctx.auth.user.id)
      const rows = await db
        .select()
        .from(decisions)
        .where(
            and(
              eq(decisions.projectId, input),
              isNull(decisions.deletedAt),
              access.role === 'member'
                ? and(
                    eq(decisions.visibility, 'shared'),
                    eq(decisions.sharedProjectId, sharedProjectIdFor(access.project)),
                  )
                : or(
                    eq(decisions.ownerId, ctx.auth.user.id),
                    and(
                      eq(decisions.visibility, 'shared'),
                      eq(decisions.sharedProjectId, sharedProjectIdFor(access.project)),
                    ),
                  ),
          ),
        )
        .orderBy(desc(decisions.createdAt), desc(decisions.id))

      const readableSourceNoteIds = await loadReadableSourceNoteIds(
        rows
          .map((row) => row.sourceNoteId)
          .filter((sourceNoteId): sourceNoteId is string => sourceNoteId !== null),
        ctx.auth.user.id,
        access.project,
      )
      return rows.map((row) =>
        toDecisionView(
          row,
          row.sourceNoteId && readableSourceNoteIds.has(row.sourceNoteId)
            ? row.sourceNoteId
            : null,
        ),
      )
    }),

  /**
   * The full immutable history of a Decision chain (PROJECT-09): the earliest
   * record first, then each correction/supersession/reversal in order. Any
   * member of the chain can be passed; the whole chain is returned.
   */
  getDecisionHistory: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<Array<DecisionView>> => {
      const start = await db.query.decisions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input),
            isNull(row.deletedAt),
          ),
      })
      if (!start) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Decision could not be found.',
        })
      }

      const access = await requireProjectAccess(start.projectId, ctx.auth.user.id)
      if (
        access.role === 'member' &&
        (start.visibility !== 'shared' ||
          start.sharedProjectId !== sharedProjectIdFor(access.project))
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Decision is not part of the shared Project.',
        })
      }

      const chain: Array<typeof decisions.$inferSelect> = []
      let cursor: (typeof decisions.$inferSelect) | null = start ?? null
      while (cursor) {
        chain.unshift(cursor)
        if (!cursor.supersedesId) break
        cursor =
          (await db.query.decisions.findFirst({
            where: (row, { eq }) => eq(row.id, cursor!.supersedesId!),
          })) ?? null
      }

      // Walk forward from the earliest record through the supersedes links.
      const ordered: Array<typeof decisions.$inferSelect> = [chain[0]]
      let current = chain[0]
      while (current) {
        const next = await db.query.decisions.findFirst({
          where: (row, { eq }) => eq(row.supersedesId, current.id),
          orderBy: (row, { asc }) => [asc(row.createdAt), asc(row.id)],
        })
        if (!next) break
        ordered.push(next)
        current = next
      }

      const readableSourceNoteIds = await loadReadableSourceNoteIds(
        ordered
          .map((row) => row.sourceNoteId)
          .filter((sourceNoteId): sourceNoteId is string => sourceNoteId !== null),
        ctx.auth.user.id,
        access.project,
      )
      return ordered.map((row) =>
        toDecisionView(
          row,
          row.sourceNoteId && readableSourceNoteIds.has(row.sourceNoteId)
            ? row.sourceNoteId
            : null,
        ),
      )
    }),
})
