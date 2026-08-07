import { TRPCError } from '@trpc/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { dailyReviewOpenLoops, dailyReviews } from '../../db/schema.ts'
import {
  REVIEW_CAPACITIES,
  REVIEW_LOOP_DISPOSITIONS,
  REVIEW_MAIN_OUTCOME_DISPOSITIONS,
  REVIEW_STEPS,
  validateDailyReviewClose,
  validateOpenLoopDecision,
} from '../../domain/review.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { loadDailyReviewSnapshot } from '../review-data.ts'
import { recordProgressEvent } from '../progress-store.ts'

const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const proposalInput = z.object({
  outcome: z.string(),
  firstTask: z.string(),
  capacity: z.enum(REVIEW_CAPACITIES),
  fixedCommitments: z.string(),
})
const loopDecisionInput = z.object({
  sourceId: z.string(),
  disposition: z.enum(REVIEW_LOOP_DISPOSITIONS),
  resolution: z.string(),
})

export type DailyReviewView = Awaited<ReturnType<typeof loadDailyReviewSnapshot>> & {
  readonly status: 'not_started' | 'in_progress' | 'closed'
  readonly step: string
}

function reviewView(
  snapshot: Awaited<ReturnType<typeof loadDailyReviewSnapshot>>,
): DailyReviewView {
  return {
    ...snapshot,
    status: snapshot.review?.status === 'closed'
      ? 'closed'
      : snapshot.review?.status === 'in_progress'
        ? 'in_progress'
        : 'not_started',
    step: snapshot.review?.step ?? 'summary',
  }
}

export const reviewRouter = t.router({
  getDailyReview: protectedProcedure
    .input(z.object({ date: dateInput }))
    .query(async ({ ctx, input }): Promise<DailyReviewView> =>
      reviewView(await loadDailyReviewSnapshot(ctx.auth.user.id, input.date)),
    ),

  saveDailyReview: protectedProcedure
    .input(
      z.object({
        date: dateInput,
        step: z.enum(REVIEW_STEPS),
        mainOutcomeDisposition: z.enum(REVIEW_MAIN_OUTCOME_DISPOSITIONS),
        tomorrowProposal: proposalInput,
        loopDecisions: z.array(loopDecisionInput),
        close: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<DailyReviewView> => {
      const snapshot = await loadDailyReviewSnapshot(ctx.auth.user.id, input.date)
      const decisionBySource = new Map(
        input.loopDecisions.map((decision) => [decision.sourceId, decision]),
      )
      const decidedLoops = snapshot.openLoops.filter((loop) =>
        decisionBySource.has(loop.sourceId),
      )

      for (const decision of input.loopDecisions) {
        const validation = validateOpenLoopDecision(decision)
        if (!validation.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
        }
        if (!snapshot.openLoops.some((loop) => loop.sourceId === decision.sourceId)) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'That open loop is no longer part of this Review.',
          })
        }
      }

      if (input.close) {
        const validation = validateDailyReviewClose({
          hasMainOutcome: snapshot.mainOutcome !== null,
          mainOutcomeDisposition: input.mainOutcomeDisposition,
          tomorrowOutcome: input.tomorrowProposal.outcome,
          tomorrowFirstTask: input.tomorrowProposal.firstTask,
          tomorrowCapacity: input.tomorrowProposal.capacity,
          fixedCommitments: input.tomorrowProposal.fixedCommitments,
          openLoopCount: snapshot.openLoops.length,
          decidedLoopCount: decidedLoops.length,
        })
        if (!validation.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
        }
      }

      const now = new Date()
      await db.transaction(async (tx) => {
        const [review] = await tx
          .insert(dailyReviews)
          .values({
            ownerId: ctx.auth.user.id,
            date: input.date,
            mainOutcomeDisposition: input.mainOutcomeDisposition,
            tomorrowProposal: input.tomorrowProposal,
            status: input.close ? 'closed' : 'in_progress',
            step: input.close ? 'complete' : input.step,
            closedAt: input.close ? now : null,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [dailyReviews.ownerId, dailyReviews.date],
            set: {
              mainOutcomeDisposition: input.mainOutcomeDisposition,
              tomorrowProposal: input.tomorrowProposal,
              status: input.close ? 'closed' : 'in_progress',
              step: input.close ? 'complete' : input.step,
              closedAt: input.close ? now : null,
              revision: 2,
              updatedAt: now,
            },
          })
          .returning({ id: dailyReviews.id })

        if (!review) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Daily Review could not be saved.',
          })
        }

        await tx
          .delete(dailyReviewOpenLoops)
          .where(eq(dailyReviewOpenLoops.reviewId, review.id))

        if (snapshot.openLoops.length > 0) {
          await tx.insert(dailyReviewOpenLoops).values(
            snapshot.openLoops.map((loop) => {
              const decision = decisionBySource.get(loop.sourceId)
              return {
                reviewId: review.id,
                ownerId: ctx.auth.user.id,
                projectId: loop.projectId,
                sourceId: loop.sourceId,
                kind: loop.kind,
                title: loop.title,
                detail: loop.detail,
                disposition: decision?.disposition,
                resolution: decision?.resolution.trim() || null,
                updatedAt: now,
              }
            }),
          )
        }

        if (input.close) {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'review',
            sourceType: 'daily_review',
            sourceId: review.id,
            occurredAt: now,
          })
        }
      })

      return reviewView(await loadDailyReviewSnapshot(ctx.auth.user.id, input.date))
    }),
})
