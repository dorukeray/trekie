import { TRPCError } from '@trpc/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  weeklyReviewCommitments,
  weeklyReviewProcessItems,
  weeklyReviews,
} from '../../db/schema.ts'
import {
  WEEKLY_REVIEW_CAPACITIES,
  WEEKLY_REVIEW_COMMITMENT_DISPOSITIONS,
  WEEKLY_REVIEW_PROCESS_DECISIONS,
  WEEKLY_REVIEW_STEPS,
  validateWeeklyReviewCommit,
} from '../../domain/weekly-review.ts'
import { protectedProcedure, t } from '../procedures.ts'
import {
  loadWeeklyReviewSnapshot,
  type WeeklyReviewSnapshot,
} from '../weekly-review-data.ts'
import {
  commitmentDecisionsFor,
  ensureExpectedStage,
  processDecisionsFor,
  validateCommitmentInputs,
  validateProcessInputs,
} from '../weekly-review-rules.ts'
import { recordProgressEvent } from '../progress-store.ts'

const weekInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const planInput = z.object({
  mainDirection: z.string(),
  capacity: z.enum(WEEKLY_REVIEW_CAPACITIES),
  fixedConstraints: z.string(),
  protectedCommitments: z.string(),
  administration: z.string(),
  nextWorkdayFirstTask: z.string(),
})
const experimentInput = z
  .object({
    title: z.string(),
    hypothesis: z.string(),
    measure: z.string(),
  })
  .nullable()
const processDecisionInput = z.object({
  sourceId: z.string(),
  decision: z.enum(WEEKLY_REVIEW_PROCESS_DECISIONS),
  note: z.string(),
})
const commitmentDecisionInput = z.object({
  projectId: z.string(),
  projectRevision: z.number().int().positive(),
  disposition: z.enum(WEEKLY_REVIEW_COMMITMENT_DISPOSITIONS),
  reason: z.string(),
})

export type WeeklyReviewView = WeeklyReviewSnapshot & {
  readonly status: 'not_started' | 'in_progress' | 'committed'
  readonly step: string
  readonly revision: number
}

function reviewView(snapshot: WeeklyReviewSnapshot): WeeklyReviewView {
  return {
    ...snapshot,
    status: snapshot.review?.status === 'committed'
      ? 'committed'
      : snapshot.review?.status === 'in_progress'
        ? 'in_progress'
        : 'not_started',
    step: snapshot.review?.step ?? 'process',
    revision: snapshot.review?.revision ?? 0,
  }
}

export const weeklyReviewRouter = t.router({
  getWeeklyReview: protectedProcedure
    .input(z.object({ weekStart: weekInput }))
    .query(async ({ ctx, input }): Promise<WeeklyReviewView> =>
      reviewView(await loadWeeklyReviewSnapshot(ctx.auth.user.id, input.weekStart)),
    ),

  saveWeeklyReview: protectedProcedure
    .input(
      z.object({
        weekStart: weekInput,
        expectedRevision: z.number().int().nonnegative(),
        step: z.enum(WEEKLY_REVIEW_STEPS),
        processDecisions: z.array(processDecisionInput),
        commitmentDecisions: z.array(commitmentDecisionInput),
        plan: planInput,
        experiment: experimentInput,
        commit: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<WeeklyReviewView> => {
      const snapshot = await loadWeeklyReviewSnapshot(ctx.auth.user.id, input.weekStart)
      const actualRevision = snapshot.review?.revision ?? 0
      if (actualRevision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Weekly Review changed. Reload before saving.' })
      }
      if (snapshot.review?.status === 'committed') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'This Weekly Review is already committed.' })
      }

      validateProcessInputs(snapshot, input.processDecisions)
      validateCommitmentInputs(snapshot, input.commitmentDecisions)
      ensureExpectedStage(snapshot, input.step, input.commit)

      const processDecisions = processDecisionsFor(snapshot, input.processDecisions)
      const commitmentDecisions = commitmentDecisionsFor(snapshot, input.commitmentDecisions)
      const processItemCount = snapshot.processItems.length
      const decidedProcessItemCount = snapshot.processItems.filter((item) => processDecisions.has(item.sourceId)).length
      const commitmentCount = snapshot.commitments.length
      const decidedCommitmentCount = snapshot.commitments.filter((item) => commitmentDecisions.has(item.projectId)).length

      if (input.step === 'understand' && decidedProcessItemCount !== processItemCount) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Resolve or defer every Process item.' })
      }
      if ((input.step === 'plan' || input.step === 'improve' || input.commit) && decidedCommitmentCount !== commitmentCount) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Decide what happens to every commitment.' })
      }
      if (input.step === 'improve' || input.commit) {
        const validation = validateWeeklyReviewCommit({
          processItemCount,
          decidedProcessItemCount,
          commitmentCount,
          decidedCommitmentCount,
          mainDirection: input.plan.mainDirection,
          capacity: input.plan.capacity,
          fixedConstraints: input.plan.fixedConstraints,
          protectedCommitments: input.plan.protectedCommitments,
          nextWorkdayFirstTask: input.plan.nextWorkdayFirstTask,
          experiment: input.experiment,
        })
        if (!validation.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      const now = new Date()
      await db.transaction(async (tx) => {
        const values = {
          ownerId: ctx.auth.user.id,
          weekStart: input.weekStart,
          plan: input.plan,
          experiment: input.experiment,
          status: input.commit ? 'committed' as const : 'in_progress' as const,
          step: input.commit ? 'complete' as const : input.step,
          committedAt: input.commit ? now : null,
          updatedAt: now,
        }
        let reviewId = snapshot.review?.id
        if (snapshot.review) {
          const [updated] = await tx
            .update(weeklyReviews)
            .set({
              ...values,
              revision: actualRevision + 1,
            })
            .where(
              and(
                eq(weeklyReviews.id, snapshot.review.id),
                eq(weeklyReviews.ownerId, ctx.auth.user.id),
                eq(weeklyReviews.revision, input.expectedRevision),
              ),
            )
            .returning({ id: weeklyReviews.id })
          if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'Weekly Review changed. Reload before saving.' })
        } else {
          const [created] = await tx.insert(weeklyReviews).values(values).returning({ id: weeklyReviews.id })
          if (!created) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Weekly Review could not be saved.' })
          reviewId = created.id
        }
        if (!reviewId) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Weekly Review could not be identified.' })

        await tx.delete(weeklyReviewProcessItems).where(eq(weeklyReviewProcessItems.reviewId, reviewId))
        if (snapshot.processItems.length > 0) {
          await tx.insert(weeklyReviewProcessItems).values(snapshot.processItems.map((item) => {
            const decision = processDecisions.get(item.sourceId)
            return {
              reviewId,
              ownerId: ctx.auth.user.id,
              sourceId: item.sourceId,
              sourceType: item.sourceType,
              projectId: item.projectId,
              title: item.title,
              detail: item.detail,
              decision: decision?.decision ?? null,
              note: decision?.note.trim() || null,
              updatedAt: now,
            }
          }))
        }
        await tx.delete(weeklyReviewCommitments).where(eq(weeklyReviewCommitments.reviewId, reviewId))
        if (snapshot.commitments.length > 0) {
          await tx.insert(weeklyReviewCommitments).values(snapshot.commitments.map((item) => {
            const decision = commitmentDecisions.get(item.projectId)
            return {
              reviewId,
              ownerId: ctx.auth.user.id,
              projectId: item.projectId,
              projectRevision: item.projectRevision,
              projectName: item.projectName,
              currentStatus: item.currentStatus,
              nextAction: item.nextAction,
              disposition: decision?.disposition ?? null,
              reason: decision?.reason.trim() || null,
              updatedAt: now,
            }
          }))
        }

        if (input.commit) {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'review',
            sourceType: 'weekly_review',
            sourceId: reviewId,
            occurredAt: now,
          })
        }
      })

      return reviewView(await loadWeeklyReviewSnapshot(ctx.auth.user.id, input.weekStart))
    }),
})
