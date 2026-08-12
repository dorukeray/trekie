import { TRPCError } from '@trpc/server'
import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  blockers,
  focusSessions,
  nextActions,
  projects,
  sessionCloses,
} from '../../db/schema.ts'
import type { FocusState } from '../../domain/focus.ts'
import {
  validateFocusStart,
  validateSessionClose,
  validatePause,
  validateResume,
  canStartNewSession,
} from '../../domain/focus.ts'
import {
  validateBlockerClassification,
  interventionFor,
  validateInterventionApplication,
} from '../../domain/blocked.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { recordProgressEvent } from '../progress-store.ts'

/** The user's current session view (FOCUS-01, FOCUS-06). */
export type ActiveFocusView = {
  id: string
  revision: number
  projectRevision: number
  projectId: string
  projectName: string
  intendedOutput: string
  firstAction: string
  currentAction: string
  durationMinutes: number
  startedAt: string
  state: FocusState
  notes: string
  pausedAt: string | null
  accumulatedPauseMs: number
}

/** Blocked state view: the session plus its blocker and intervention. */
export type BlockedStateView = {
  sessionId: string
  revision: number
  projectId: string
  projectName: string
  intendedOutput: string
  currentAction: string
  blocker: {
    id: string
    type: string
    description: string | null
    intervention: string | null
    expectedEffect: string | null
    priorAction: string | null
    status: string
  } | null
}

/** Project resume content assembled from accepted records (M05 §4.8). */
export type ResumeState = {
  projectId: string
  projectName: string
  projectStatus: string
  nextAction: string | null
  lastClose: {
    result: string
    progressSummary: string
    remainingIssue: string | null
    nextAction: string | null
    restartSummary: string | null
    closedAt: string
  } | null
}

async function latestSession(ownerId: string, state: FocusState) {
  return db.query.focusSessions.findFirst({
    where: (session, { eq, and: all, isNull }) =>
      all(
        eq(session.ownerId, ownerId),
        eq(session.state, state),
        isNull(session.deletedAt),
      ),
    orderBy: (session, { desc }) => [desc(session.createdAt), desc(session.id)],
  })
}

async function currentNextAction(projectId: string) {
  const row = await db.query.nextActions.findFirst({
    where: (nextAction, { eq }) => eq(nextAction.projectId, projectId),
    orderBy: (nextAction, { desc }) => [
      desc(nextAction.createdAt),
      desc(nextAction.id),
    ],
  })
  return row?.action ?? null
}

function sessionView(
  session: {
    id: string
    revision: number
    projectId: string
    intendedOutput: string
    firstAction: string
    currentAction: string
    durationMinutes: number
    state: FocusState
    startedAt: Date
    notes: string | null
    pausedAt: Date | null
    accumulatedPauseMs: number
  },
  project: { name: string; revision: number },
): ActiveFocusView {
  return {
    id: session.id,
    revision: session.revision,
    projectRevision: project.revision,
    projectId: session.projectId,
    projectName: project.name,
    intendedOutput: session.intendedOutput,
    firstAction: session.firstAction,
    currentAction: session.currentAction,
    durationMinutes: session.durationMinutes,
    startedAt: session.startedAt.toISOString(),
    state: session.state,
    notes: session.notes ?? '',
    pausedAt: session.pausedAt?.toISOString() ?? null,
    accumulatedPauseMs: session.accumulatedPauseMs,
  }
}

export const focusRouter = t.router({
  /**
   * Creates an Active Focus session from accepted preparation (PREP-06). A
   * user can hold only one active or blocked session (FOCUS-06).
   */
  startFocus: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        intendedOutput: z.string(),
        firstAction: z.string(),
        durationMinutes: z.number().int().positive(),
        startCapacity: z.enum(['high', 'normal', 'reduced']),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<ActiveFocusView> => {
      const start = validateFocusStart({
        intendedOutput: input.intendedOutput,
        firstAction: input.firstAction,
        durationMinutes: input.durationMinutes,
      })
      if (!start.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: start.message })
      }

      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.projectId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!project) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project could not be found.',
        })
      }

      const existingActive = await latestSession(ctx.auth.user.id, 'active')
      const existingBlocked = await latestSession(ctx.auth.user.id, 'blocked')
      const existingPaused = await latestSession(ctx.auth.user.id, 'paused')
      const sessionCheck = canStartNewSession(
        [
          existingActive?.state,
          existingBlocked?.state,
          existingPaused?.state,
        ].filter(Boolean) as FocusState[],
      )
      if (!sessionCheck.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: sessionCheck.message,
        })
      }

      const [created] = await db
        .insert(focusSessions)
        .values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          intendedOutput: start.intendedOutput,
          firstAction: start.firstAction,
          currentAction: start.firstAction,
          durationMinutes: start.durationMinutes,
          startCapacity: input.startCapacity,
          state: 'active',
          startedAt: new Date(),
        })
        .returning()

      return sessionView(created, project)
    }),

  /** The user's active, blocked, or paused session, for continuity (FOCUS-06, M05 §4.6). */
  getActiveFocus: protectedProcedure.query(
    async ({ ctx }): Promise<ActiveFocusView | null> => {
      const session =
        (await latestSession(ctx.auth.user.id, 'active')) ??
        (await latestSession(ctx.auth.user.id, 'blocked')) ??
        (await latestSession(ctx.auth.user.id, 'paused'))
      if (!session) return null
      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true, revision: true },
      })
      return sessionView(
        session,
        project ?? { name: '', revision: 1 },
      )
    },
  ),

  /**
   * FOCUS-05 / M05 §4.6: transition Active → Paused. Preserves elapsed time
   * by recording pausedAt and saving notes. Pause does not alter Task status.
   */
  pauseSession: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        notes: z.string().optional(),
        expectedRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<ActiveFocusView> => {
      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }
      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This Focus session is stale. Review the latest state before pausing it.',
        })
      }

      const validation = validatePause(session.state)
      if (!validation.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: validation.message,
        })
      }

      const revision = session.revision + 1
      await db
        .update(focusSessions)
        .set({
          state: 'paused',
          pausedAt: new Date(),
          notes: input.notes ?? session.notes,
          revision,
          updatedAt: new Date(),
        })
        .where(eq(focusSessions.id, session.id))

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true, revision: true },
      })

      return sessionView(
        {
          ...session,
          revision,
          state: 'paused',
          pausedAt: new Date(),
          notes: input.notes ?? session.notes,
        },
        project ?? { name: '', revision: 1 },
      )
    }),

  /**
   * M05 §4.6: transition Paused → Active. Accumulates the pause duration
   * so elapsed computation never double-counts paused time.
   */
  resumeSession: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        expectedRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<ActiveFocusView> => {
      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }
      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This Focus session is stale. Review the latest state before resuming it.',
        })
      }

      const validation = validateResume(session.state)
      if (!validation.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: validation.message,
        })
      }

      if (!session.pausedAt) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session has no pause timestamp.',
        })
      }

      const pauseDuration = Date.now() - session.pausedAt.getTime()

      const revision = session.revision + 1
      await db
        .update(focusSessions)
        .set({
          state: 'active',
          pausedAt: null,
          accumulatedPauseMs: session.accumulatedPauseMs + pauseDuration,
          revision,
          updatedAt: new Date(),
        })
        .where(eq(focusSessions.id, session.id))

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true, revision: true },
      })

      return sessionView(
        {
          ...session,
          revision,
          state: 'active',
          pausedAt: null,
          accumulatedPauseMs: session.accumulatedPauseMs + pauseDuration,
        },
        project ?? { name: '', revision: 1 },
      )
    }),

  /** FOCUS-02 / M05 §4.4: save progress notes that survive pause and reload. */
  updateNotes: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        notes: z.string(),
        expectedRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<{ ok: true; revision: number }> => {
      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }

      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'These Focus notes are stale. The session changed elsewhere; review the latest notes before retrying.',
        })
      }

      const revision = session.revision + 1
      await db
        .update(focusSessions)
        .set({ notes: input.notes, revision, updatedAt: new Date() })
        .where(eq(focusSessions.id, session.id))

      return { ok: true, revision }
    }),

  /**
   * BLOCK-01: transition Active → Blocked. Pauses the work timer by flipping
   * the session state without creating a blocker yet.
   */
  blockSession: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        expectedRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<BlockedStateView> => {
      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }
      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This Focus session is stale. Review the latest state before blocking it.',
        })
      }
      if (session.state !== 'active') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session is no longer active.',
        })
      }

      const revision = session.revision + 1
      await db
        .update(focusSessions)
        .set({ state: 'blocked', revision, updatedAt: new Date() })
        .where(eq(focusSessions.id, session.id))

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true, revision: true },
      })

      return {
        sessionId: session.id,
        revision,
        projectId: session.projectId,
        projectName: project?.name ?? '',
        intendedOutput: session.intendedOutput,
        currentAction: session.currentAction,
        blocker: null,
      }
    }),

  /**
   * BLOCK-02: classify the blocker on an already-blocked session. Creates
   * an open blocker record with the deterministic intervention default.
   */
  classifyBlocker: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        blockerType: z.string(),
        description: z.string().optional(),
        expectedRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<BlockedStateView> => {
      const classification = validateBlockerClassification(input.blockerType)
      if (!classification.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: classification.message,
        })
      }

      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }
      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This blocked Focus is stale. Review the latest state before classifying it.',
        })
      }
      if (session.state !== 'blocked') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session is not blocked.',
        })
      }

      const intervention = interventionFor(classification.type)

      const created = await db
        .insert(blockers)
        .values({
          ownerId: ctx.auth.user.id,
          focusSessionId: session.id,
          type: classification.type,
          description: input.description?.trim() || null,
          intervention: intervention.intervention,
          expectedEffect: intervention.expectedEffect,
          status: 'open',
        })
        .returning()
        .then((rows) => rows[0])

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true, revision: true },
      })

      return {
        sessionId: session.id,
        revision: session.revision,
        projectId: session.projectId,
        projectName: project?.name ?? '',
        intendedOutput: session.intendedOutput,
        currentAction: session.currentAction,
        blocker: created
          ? {
              id: created.id,
              type: created.type,
              description: created.description,
              intervention: created.intervention,
              expectedEffect: created.expectedEffect,
              priorAction: created.priorAction,
              status: created.status,
            }
          : null,
      }
    }),

  /**
   * The user's blocked session with its latest open blocker (BLOCK-03 view).
   */
  getBlockedState: protectedProcedure.query(
    async ({ ctx }): Promise<BlockedStateView | null> => {
      const session = await latestSession(ctx.auth.user.id, 'blocked')
      if (!session) return null

      const blocker = await db.query.blockers.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.focusSessionId, session.id),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
        orderBy: (row, { desc }) => [desc(row.createdAt)],
      })

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true },
      })

      return {
        sessionId: session.id,
        revision: session.revision,
        projectId: session.projectId,
        projectName: project?.name ?? '',
        intendedOutput: session.intendedOutput,
        currentAction: session.currentAction,
        blocker: blocker
          ? {
              id: blocker.id,
              type: blocker.type,
              description: blocker.description,
              intervention: blocker.intervention,
              expectedEffect: blocker.expectedEffect,
              priorAction: blocker.priorAction,
              status: blocker.status,
            }
          : null,
      }
    }),

  /**
   * BLOCK-04/07: apply the (possibly edited) intervention. The timer resumes
   * with the revised action replacing the prior current action without losing
   * it from session history.
   */
  useIntervention: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        blockerId: z.string(),
        appliedIntervention: z.string(),
        expectedRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<ActiveFocusView> => {
      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }
      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This blocked Focus is stale. Review the latest state before applying the intervention.',
        })
      }
      if (session.state !== 'blocked') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session is not blocked.',
        })
      }

      const blocker = await db.query.blockers.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.blockerId),
            eq(row.focusSessionId, session.id),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!blocker) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That blocker could not be found.',
        })
      }

      const validation = validateInterventionApplication({
        blockerType: blocker.type,
        appliedIntervention: input.appliedIntervention,
        priorAction: session.currentAction,
      })
      if (!validation.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: validation.message,
        })
      }

      const revision = session.revision + 1
      await db.transaction(async (tx) => {
        await tx
          .update(blockers)
          .set({
            intervention: validation.intervention.appliedIntervention,
            priorAction: validation.intervention.priorAction,
            status: 'resolved',
            updatedAt: new Date(),
          })
          .where(eq(blockers.id, blocker.id))

        await tx
          .update(focusSessions)
          .set({
            state: 'active',
            currentAction: validation.intervention.appliedIntervention,
            revision,
            updatedAt: new Date(),
          })
          .where(eq(focusSessions.id, session.id))
      })

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
        columns: { name: true, revision: true },
      })

      return sessionView(
        {
          ...session,
          revision,
          state: 'active',
          currentAction: validation.intervention.appliedIntervention,
        },
        project ?? { name: '', revision: 1 },
      )
    }),

  /**
   * Finishes a session with an accepted close (CLOSE-08). Works for both
   * active and blocked sessions (BLOCK-06: "End session as blocked").
   */
  finishFocus: protectedProcedure
    .input(
      z.object({
        focusSessionId: z.string(),
        expectedRevision: z.number().int().positive().optional(),
        expectedProjectRevision: z.number().int().positive().optional(),
        closeId: z.string().uuid().optional(),
        result: z.string(),
        progressSummary: z.string(),
        remainingIssue: z.string(),
        nextAction: z.string(),
        restartSummary: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<ResumeState> => {
      const session = await db.query.focusSessions.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.focusSessionId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!session) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session could not be found.',
        })
      }
      if (session.state !== 'active' && session.state !== 'blocked' && session.state !== 'paused') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Focus session is no longer active.',
        })
      }

      if (
        input.expectedRevision !== undefined &&
        session.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This Focus session is stale. Review the latest session and Project state before saving the close.',
        })
      }

      const project = await db.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, session.projectId),
      })
      if (!project) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project could not be found.',
        })
      }

      if (
        input.expectedProjectRevision !== undefined &&
        project.revision !== input.expectedProjectRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'The Project changed while this close was open. Review its latest next action before saving.',
        })
      }

      const close = validateSessionClose({
        result: input.result,
        progressSummary: input.progressSummary,
        remainingIssue: input.remainingIssue,
        nextAction: input.nextAction,
        restartSummary: input.restartSummary,
        projectStatus: project.status,
      })
      if (!close.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: close.message })
      }

      const priorAction = await currentNextAction(project.id)
      const closedAt = new Date()
      const revision = session.revision + 1

      await db.transaction(async (tx) => {
        await tx.insert(sessionCloses).values({
          id: input.closeId,
          ownerId: ctx.auth.user.id,
          focusSessionId: session.id,
          result: close.close.result,
          progressSummary: close.close.progressSummary,
          remainingIssue: close.close.remainingIssue || null,
          nextAction: close.close.nextAction || null,
          restartSummary: close.close.restartSummary || null,
        })

        await tx
          .update(focusSessions)
          .set({ state: 'closed', endedAt: closedAt, revision, updatedAt: closedAt })
          .where(eq(focusSessions.id, session.id))

        if (
          close.close.nextAction &&
          close.close.nextAction !== priorAction
        ) {
          await tx
            .update(nextActions)
            .set({ validity: 'invalidated', updatedAt: new Date() })
            .where(eq(nextActions.projectId, project.id))
          await tx.insert(nextActions).values({
            projectId: project.id,
            action: close.close.nextAction,
          })
          await tx
            .update(projects)
            .set({ revision: sql`${projects.revision} + 1`, updatedAt: closedAt })
            .where(eq(projects.id, project.id))
        }

        if (close.close.result === 'meaningful_progress' || close.close.result === 'completed') {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'meaningful_focus',
            sourceType: 'focus_session',
            sourceId: session.id,
            occurredAt: closedAt,
          })
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'project_advancement',
            sourceType: 'focus_session',
            sourceId: session.id,
            occurredAt: closedAt,
          })
        }
      })

      return resumeState(project.id, ctx.auth.user.id)
    }),

  /** Resume content for one Project (M05 §4.8, RESUME-01/02). */
  getResumeState: protectedProcedure
    .input(z.object({ projectId: z.string() }))
    .query(async ({ ctx, input }): Promise<ResumeState | null> => {
      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.projectId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!project) return null
      return resumeState(project.id, ctx.auth.user.id)
    }),
})

async function resumeState(
  projectId: string,
  ownerId: string,
): Promise<ResumeState> {
  const project = await db.query.projects.findFirst({
    where: (row, { eq }) => eq(row.id, projectId),
  })
  if (!project) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Project could not be found.',
    })
  }

  const [nextAction, lastSession] = await Promise.all([
    currentNextAction(project.id),
    db.query.focusSessions.findFirst({
      where: (session, { eq, and: all, isNull }) =>
        all(
          eq(session.projectId, projectId),
          eq(session.ownerId, ownerId),
          eq(session.state, 'closed'),
          isNull(session.deletedAt),
        ),
      orderBy: (session, { desc }) => [desc(session.endedAt), desc(session.id)],
    }),
  ])

  let lastClose: ResumeState['lastClose'] = null
  if (lastSession) {
    const close = await db.query.sessionCloses.findFirst({
      where: (row, { eq }) => eq(row.focusSessionId, lastSession.id),
    })
    if (close) {
      lastClose = {
        result: close.result,
        progressSummary: close.progressSummary,
        remainingIssue: close.remainingIssue,
        nextAction: close.nextAction,
        restartSummary: close.restartSummary,
        closedAt: (lastSession.endedAt ?? lastSession.createdAt).toISOString(),
      }
    }
  }

  return {
    projectId: project.id,
    projectName: project.name,
    projectStatus: project.status,
    nextAction,
    lastClose,
  }
}
