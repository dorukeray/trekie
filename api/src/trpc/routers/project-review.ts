import { TRPCError } from '@trpc/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { projectReviews, projects, projectActivity, nextActions } from '../../db/schema.ts'
import {
  PROJECT_REVIEW_DECISIONS,
  PROJECT_REVIEW_END_OUTCOMES,
  PROJECT_REVIEW_TRIGGERS,
  projectPauseReason,
  validateProjectReview,
} from '../../domain/project-review.ts'
import { protectedProcedure, t } from '../procedures.ts'
import {
  loadOwnedProject,
  loadProjectReviewContext,
  loadValidNextAction,
} from '../project-review-data.ts'
import { recordProgressEvent } from '../progress-store.ts'

const startInput = z.object({
  projectId: z.string(),
  expectedProjectRevision: z.number().int().positive(),
  trigger: z.enum(PROJECT_REVIEW_TRIGGERS),
})

const reviewInput = z.object({
  reviewId: z.string(),
  expectedReviewRevision: z.number().int().positive(),
  expectedProjectRevision: z.number().int().positive(),
  decision: z.enum(PROJECT_REVIEW_DECISIONS),
  revisedResult: z.string(),
  centralBlocker: z.string(),
  removedScope: z.string(),
  nextAction: z.string(),
  restartCondition: z.string(),
  reviewDate: z.string(),
  endOutcome: z.enum(PROJECT_REVIEW_END_OUTCOMES).or(z.literal('')),
})

export type ProjectReviewResult =
  | {
      readonly kind: 'completed'
      readonly projectId: string
      readonly reviewId: string
      readonly decision: 'continue' | 'pause'
      readonly projectRevision: number
    }
  | {
      readonly kind: 'end_pending'
      readonly projectId: string
      readonly reviewId: string
      readonly reviewRevision: number
      readonly projectRevision: number
    }

function firstValidationError(errors: Partial<Record<string, string>>): string {
  return Object.values(errors).find((message) => message !== undefined) ?? 'Complete the Project Review.'
}

export const projectReviewRouter = t.router({
  getProjectReview: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }) => loadProjectReviewContext(ctx.auth.user.id, input)),

  startProjectReview: protectedProcedure
    .input(startInput)
    .mutation(async ({ ctx, input }) => {
      const project = await loadOwnedProject(ctx.auth.user.id, input.projectId)
      if (!project) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Project could not be found.' })
      }
      if (project.revision !== input.expectedProjectRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This Project changed. Reload before reviewing it.' })
      }
      if (project.status === 'completed' || project.status === 'abandoned') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'A terminal Project cannot be reviewed again.' })
      }

      const existing = await db.query.projectReviews.findFirst({
        where: (row, { and, eq }) =>
          and(eq(row.projectId, project.id), eq(row.ownerId, ctx.auth.user.id), eq(row.status, 'in_progress')),
      })
      if (!existing) {
        await db.insert(projectReviews).values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          projectRevision: project.revision,
          trigger: input.trigger,
        })
      }
      const context = await loadProjectReviewContext(ctx.auth.user.id, project.id)
      if (!context) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Project Review could not be started.' })
      return context
    }),

  finalizeProjectReview: protectedProcedure
    .input(reviewInput)
    .mutation(async ({ ctx, input }): Promise<ProjectReviewResult> => {
      const review = await db.query.projectReviews.findFirst({
        where: (row, { and, eq }) =>
          and(eq(row.id, input.reviewId), eq(row.ownerId, ctx.auth.user.id), eq(row.status, 'in_progress')),
      })
      if (!review) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Project Review is no longer available.' })
      }
      const project = await loadOwnedProject(ctx.auth.user.id, review.projectId)
      if (!project) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Project could not be found.' })
      }
      if (review.revision !== input.expectedReviewRevision || project.revision !== input.expectedProjectRevision || review.projectRevision !== input.expectedProjectRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This Project or Review changed. Reload before finalizing.' })
      }

      const currentNextAction = await loadValidNextAction(project.id)
      const effectiveNextAction = input.nextAction.trim() || currentNextAction?.action || ''
      const validation = validateProjectReview({
        trigger: review.trigger,
        decision: input.decision,
        revisedResult: input.revisedResult,
        centralBlocker: input.centralBlocker,
        removedScope: input.removedScope,
        nextAction: effectiveNextAction,
        restartCondition: input.restartCondition,
        reviewDate: input.reviewDate,
        endOutcome: input.endOutcome,
      })
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: firstValidationError(validation.errors) })
      }

      const now = new Date()
      const draft = validation.draft
      if (draft.decision === 'end') {
        const [updated] = await db
          .update(projectReviews)
          .set({
            decision: 'end',
            revisedResult: draft.revisedResult || null,
            centralBlocker: draft.centralBlocker || null,
            removedScope: draft.removedScope || null,
            nextAction: draft.nextAction || null,
            restartCondition: draft.restartCondition || null,
            reviewDate: draft.reviewDate || null,
            endOutcome: draft.endOutcome === '' ? null : draft.endOutcome,
            revision: review.revision + 1,
            updatedAt: now,
          })
          .where(and(eq(projectReviews.id, review.id), eq(projectReviews.revision, review.revision)))
          .returning({ revision: projectReviews.revision })
        if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'This Project Review changed. Reload before finalizing.' })
        return {
          kind: 'end_pending',
          projectId: project.id,
          reviewId: review.id,
          reviewRevision: updated.revision,
          projectRevision: project.revision,
        }
      }

      const projectRevision = project.revision + 1
      await db.transaction(async (tx) => {
        const [updatedProject] = await tx
          .update(projects)
          .set({
            status: draft.decision === 'continue' ? 'active' : 'paused',
            statusReason: draft.decision === 'pause'
              ? projectPauseReason(draft)
              : null,
            desiredResult: draft.revisedResult || project.desiredResult,
            revision: projectRevision,
            updatedAt: now,
          })
          .where(and(eq(projects.id, project.id), eq(projects.revision, input.expectedProjectRevision)))
          .returning({ id: projects.id })
        if (!updatedProject) throw new TRPCError({ code: 'CONFLICT', message: 'This Project changed. Reload before finalizing.' })

        if (draft.decision === 'continue' && draft.nextAction !== (currentNextAction?.action ?? '')) {
          if (currentNextAction) {
            await tx
              .update(nextActions)
              .set({ validity: 'invalidated', updatedAt: now })
              .where(and(eq(nextActions.projectId, project.id), eq(nextActions.validity, 'valid')))
          }
          await tx.insert(nextActions).values({ projectId: project.id, action: draft.nextAction })
        }

        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          type: 'status_change',
          description: draft.decision === 'continue'
            ? 'Project Review confirmed continuing the Project.'
            : 'Project Review paused the Project with a restart condition.',
          createdAt: now,
        })
        if (draft.decision === 'continue' && draft.nextAction !== (currentNextAction?.action ?? '')) {
          await tx.insert(projectActivity).values({
            ownerId: ctx.auth.user.id,
            projectId: project.id,
            type: 'next_action_changed',
            description: 'Project Review recorded a new next action.',
            createdAt: now,
          })
        }
        const [updatedReview] = await tx
          .update(projectReviews)
          .set({
            status: 'completed',
            decision: draft.decision,
            revisedResult: draft.revisedResult || null,
            centralBlocker: draft.centralBlocker || null,
            removedScope: draft.removedScope || null,
            nextAction: draft.nextAction || null,
            restartCondition: draft.restartCondition || null,
            reviewDate: draft.reviewDate || null,
            revision: review.revision + 1,
            completedAt: now,
            updatedAt: now,
          })
          .where(and(eq(projectReviews.id, review.id), eq(projectReviews.revision, review.revision)))
          .returning({ id: projectReviews.id })
        if (!updatedReview) {
          throw new TRPCError({ code: 'CONFLICT', message: 'This Project Review changed. Reload before finalizing.' })
        }
        await recordProgressEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'review',
          sourceType: 'project_review',
          sourceId: review.id,
          occurredAt: now,
        })
        if (draft.removedScope) {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'scope_reduction',
            sourceType: 'project_review',
            sourceId: review.id,
            occurredAt: now,
          })
        }
      })

      return {
        kind: 'completed',
        projectId: project.id,
        reviewId: review.id,
        decision: draft.decision,
        projectRevision,
      }
    }),
})
