import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { plans, projects } from '../../db/schema.ts'
import {
  explainFit,
  explainReplan,
  planDiff,
  reduceScope,
  resolveAcceptTransition,
  validateProposalNextAction,
  validateReplanProposal,
  validateTodayProposal,
  CAPACITIES,
} from '../../domain/plan.ts'
import type { ReplanTrigger, Capacity } from '../../domain/plan.ts'
import {
  buildManualPlanSchedule,
  movePlanItem,
  SYNC_STATES,
} from '../../domain/calendar-plan.ts'
import type {
  ManualPlanScheduleInput,
  ManualPlanSnapshot,
  PlanConflict,
} from '../../domain/calendar-plan.ts'
import { protectedProcedure, t } from '../procedures.ts'

/**
 * Today plan views (M05 §4.2). A plan is never a plan until accepted: the
 * only mutation that changes the current plan is `acceptTodayPlan`, and it
 * supersedes — never destroys — any prior accepted plan (M06 §5.2).
 */
export type TodayPlanView = {
  id: string
  date: string
  capacity: string
  status: string
  mainProjectId: string
  mainProjectName: string
  mainProjectPurpose: string
  currentTaskText: string
  reasoning: string
  createdAt: string
  schedule: ManualPlanSnapshot | null
}

/** A Project the user could plan as today's Main outcome (M12 §11.3). */
export type EligibleOutcome = {
  id: string
  name: string
  nextAction: string
}

const LOCAL_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a local date in YYYY-MM-DD format.')

const MINUTES_IN_DAY = 24 * 60

const minuteOfDay = z.number().int().min(0).max(MINUTES_IN_DAY)
const syncState = z.enum(SYNC_STATES)

const extraWorkInput = z
  .object({
    title: z.string().trim().min(1),
    durationMinutes: z.number().int().min(0).max(MINUTES_IN_DAY),
  })
  .nullable()

const manualScheduleInput = z.object({
  dayStartMinute: minuteOfDay,
  dayEndMinute: minuteOfDay,
  bufferMinutes: z.number().int().min(0).max(MINUTES_IN_DAY),
  currentTaskDurationMinutes: z.number().int().min(1).max(MINUTES_IN_DAY),
  protectCurrentTask: z.boolean(),
  protectedWork: extraWorkInput,
  optionalWork: extraWorkInput,
  fixedEvents: z.array(
    z.object({
      title: z.string().trim().min(1),
      startMinute: minuteOfDay,
      endMinute: minuteOfDay,
      source: z.string().trim().min(1),
      syncState,
      lastSyncedAt: z.string().trim().min(1),
    }),
  ),
  routines: z.array(
    z.object({
      title: z.string().trim().min(1),
      recurrence: z.string().trim().min(1),
      desiredMinutes: z.number().int().min(0).max(MINUTES_IN_DAY),
      minimumMinutes: z.number().int().min(0).max(MINUTES_IN_DAY),
      minimumVersion: z.string().trim().min(1),
    }),
  ),
  overcommitApproved: z.boolean(),
})

const conflictResolutionChoice = z.enum([
  'Keep fixed event',
  'Move flexible work',
  'Reduce planned work',
])

/** The current next action for a Project, when one exists. */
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

/**
 * The user's planable Projects: owned, not soft-deleted, with a non-empty
 * trimmed next action. Ownership is always part of the predicate.
 */
async function listEligibleRows(ownerId: string) {
  const rows = await db
    .select({ id: projects.id, name: projects.name, createdAt: projects.createdAt })
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.createdAt), desc(projects.id))

  const outcomes: EligibleOutcome[] = []
  for (const row of rows) {
    const action = await currentNextAction(row.id)
    if (action && action.trim().length > 0) {
      outcomes.push({ id: row.id, name: row.name, nextAction: action })
    }
  }
  return outcomes
}

/** The Main outcome's name and purpose, for plan views. */
async function outcomeContext(
  projectId: string,
): Promise<{ name: string; purpose: string }> {
  const project = await db.query.projects.findFirst({
    where: (row, { eq }) => eq(row.id, projectId),
    columns: { name: true, purpose: true },
  })
  return { name: project?.name ?? '', purpose: project?.purpose ?? '' }
}

function planView(
  plan: {
    id: string
    date: string
    capacity: string
    status: string
    mainProjectId: string
    currentTaskText: string
    reasoning: string
    createdAt: Date
    schedule?: ManualPlanSnapshot | null
  },
  context: { name: string; purpose: string },
): TodayPlanView {
  return {
    id: plan.id,
    date: plan.date,
    capacity: plan.capacity,
    status: plan.status,
    mainProjectId: plan.mainProjectId,
    mainProjectName: context.name,
    mainProjectPurpose: context.purpose,
    currentTaskText: plan.currentTaskText,
    reasoning: plan.reasoning,
    createdAt: plan.createdAt.toISOString(),
    schedule: plan.schedule ?? null,
  }
}

function scheduleInput(
  input: z.infer<typeof manualScheduleInput>,
  currentTaskText: string,
  capacity: Capacity,
): ManualPlanScheduleInput {
  return {
    capacity,
    dayStartMinute: input.dayStartMinute,
    dayEndMinute: input.dayEndMinute,
    bufferMinutes: input.bufferMinutes,
    currentTask: {
      title: currentTaskText,
      durationMinutes: input.currentTaskDurationMinutes,
      protected: input.protectCurrentTask,
    },
    protectedWork: input.protectedWork,
    optionalWork: input.optionalWork,
    fixedEvents: input.fixedEvents,
    routines: input.routines,
    overcommitApproved: input.overcommitApproved,
  }
}

export const plansRouter = t.router({
  /**
   * Today's current plan: the latest accepted, else the latest proposal, else
   * null. The status lets the UI distinguish proposed from accepted.
   */
  getTodayPlan: protectedProcedure
    .input(z.object({ date: LOCAL_DATE }))
    .query(async ({ ctx, input }): Promise<TodayPlanView | null> => {
      for (const status of ['proposed', 'accepted'] as const) {
        const row = await db.query.plans.findFirst({
          where: (plan, { eq, and: all, isNull }) =>
            all(
              eq(plan.ownerId, ctx.auth.user.id),
              eq(plan.date, input.date),
              eq(plan.status, status),
              isNull(plan.deletedAt),
            ),
          orderBy: (plan, { desc }) => [desc(plan.createdAt), desc(plan.id)],
        })
        if (row) {
          return planView(row, await outcomeContext(row.mainProjectId))
        }
      }
      return null
    }),

  /** The Projects that can be today's Main outcome (M12 §11.3). */
  listEligibleOutcomes: protectedProcedure.query(
    async ({ ctx }): Promise<Array<EligibleOutcome>> =>
      listEligibleRows(ctx.auth.user.id),
  ),

  getAcceptedPlanForDate: protectedProcedure
    .input(z.object({ date: LOCAL_DATE }))
    .query(async ({ ctx, input }): Promise<TodayPlanView | null> => {
      const row = await db.query.plans.findFirst({
        where: (plan, { eq, and: all, isNull }) =>
          all(
            eq(plan.ownerId, ctx.auth.user.id),
            eq(plan.date, input.date),
            eq(plan.status, 'accepted'),
            isNull(plan.deletedAt),
          ),
        orderBy: (plan, { desc }) => [desc(plan.createdAt), desc(plan.id)],
      })
      if (!row) return null
      return planView(row, await outcomeContext(row.mainProjectId))
    }),

  /**
   * Creates (or replaces) today's proposal for owner+date. Proposals are
   * transient: an existing proposal is deleted first. An accepted plan is
   * never touched here — only acceptance changes the current plan (PLAN-03).
   */
  proposeTodayPlan: protectedProcedure
    .input(
      z.object({
        date: LOCAL_DATE,
        capacity: z.string(),
        mainProjectId: z.string(),
        manualSchedule: manualScheduleInput.optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      const proposal = validateTodayProposal({
        capacity: input.capacity,
        mainProjectId: input.mainProjectId,
      })
      if (!proposal.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: proposal.message })
      }

      // One message for missing and foreign Projects alike: the response must
      // never disclose whether another workspace holds this id (M09 §7.1).
      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.mainProjectId),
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

      const action = validateProposalNextAction(
        await currentNextAction(project.id),
      )
      if (!action.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: action.message })
      }

      const eligible = await listEligibleRows(ctx.auth.user.id)
      const displaced = eligible
        .filter((outcome) => outcome.id !== project.id)
        .map((outcome) => outcome.name)
      const schedule = input.manualSchedule
        ? buildManualPlanSchedule(
            scheduleInput(input.manualSchedule, action.action, proposal.capacity),
          )
        : null

      if (schedule && !schedule.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: schedule.message })
      }

      const created = await db.transaction(async (tx) => {
        // Proposals are transient: the newest one wins, never the accepted plan.
        await tx
          .delete(plans)
          .where(
            and(
              eq(plans.ownerId, ctx.auth.user.id),
              eq(plans.date, input.date),
              eq(plans.status, 'proposed'),
            ),
          )

        const [row] = await tx
          .insert(plans)
          .values({
            ownerId: ctx.auth.user.id,
            date: input.date,
            capacity: proposal.capacity,
            status: 'proposed',
            mainProjectId: project.id,
            currentTaskText: action.action,
            reasoning: explainFit(
              proposal.capacity,
              project.name,
              displaced,
            ).join('\n'),
            schedule: schedule
              ? {
                  summary: schedule.summary,
                  items: schedule.items,
                  conflicts: schedule.conflicts,
                  risks: schedule.risks,
                }
              : null,
            visibility: 'private',
            origin: 'user',
          })
          .returning()

        return row
      })

      return planView(created, {
        name: project.name,
        purpose: project.purpose,
      })
    }),

  /**
   * Accepts a proposal, making it today's plan. Any prior accepted plan for
   * owner+date becomes superseded — never destroyed (M06 §5.2).
   */
  acceptTodayPlan: protectedProcedure
    .input(z.object({ planId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      const plan = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.planId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!plan) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That plan could not be found.',
        })
      }

      const prior = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.date, plan.date),
            eq(row.status, 'accepted'),
            isNull(row.deletedAt),
          ),
        columns: { id: true },
      })

      const transition = resolveAcceptTransition({
        planStatus: plan.status,
        hasPriorAccepted: prior !== undefined,
      })
      if (!transition.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: transition.message })
      }

      const accepted = await db.transaction(async (tx) => {
        if (transition.supersedePrior) {
          await tx
            .update(plans)
            .set({ status: 'superseded', updatedAt: new Date() })
            .where(
              and(
                eq(plans.ownerId, ctx.auth.user.id),
                eq(plans.date, plan.date),
                eq(plans.status, 'accepted'),
              ),
            )
        }
        const [row] = await tx
          .update(plans)
          .set({ status: 'accepted', updatedAt: new Date() })
          .where(eq(plans.id, plan.id))
          .returning()
        return row
      })

      return planView(
        accepted,
        await outcomeContext(accepted.mainProjectId),
      )
    }),

  /**
   * Discards a transient proposal. Accepted plans can never be discarded —
   * only superseded by a newer acceptance.
   */
  discardTodayProposal: protectedProcedure
    .input(z.object({ planId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<{ ok: true }> => {
      const plan = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.planId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!plan) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That plan could not be found.',
        })
      }
      if (plan.status !== 'proposed') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That plan cannot be discarded.',
        })
      }

      await db.delete(plans).where(eq(plans.id, plan.id))
      return { ok: true }
    }),

  movePlanItem: protectedProcedure
    .input(
      z.object({
        planId: z.string(),
        itemId: z.string(),
        newStartMinute: minuteOfDay,
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      const plan = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.planId),
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.status, 'accepted'),
            isNull(row.deletedAt),
          ),
      })
      if (!plan?.schedule) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That accepted plan has no movable schedule.',
        })
      }

      const moved = movePlanItem(plan.schedule.items, {
        itemId: input.itemId,
        newStartMinute: input.newStartMinute,
      })
      if (!moved.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: moved.message })
      }

      const schedule: ManualPlanSnapshot = {
        ...plan.schedule,
        items: moved.items,
      }
      const [updated] = await db
        .update(plans)
        .set({ schedule, updatedAt: new Date() })
        .where(eq(plans.id, plan.id))
        .returning()

      return planView(updated, await outcomeContext(updated.mainProjectId))
    }),

  resolvePlanConflict: protectedProcedure
    .input(
      z.object({
        planId: z.string(),
        itemId: z.string(),
        choice: conflictResolutionChoice,
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      const plan = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.planId),
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.status, 'accepted'),
            isNull(row.deletedAt),
          ),
      })
      if (!plan?.schedule) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That accepted plan has no conflict to resolve.',
        })
      }

      const hasConflict = plan.schedule.conflicts.some(
        (conflict) => conflict.itemId === input.itemId,
      )
      if (!hasConflict) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That conflict could not be found.',
        })
      }

      const resolvedConflicts: PlanConflict[] =
        plan.schedule.conflicts.map((conflict) =>
          conflict.itemId === input.itemId
            ? { ...conflict, resolution: input.choice }
            : conflict,
        )
      const schedule: ManualPlanSnapshot = {
        ...plan.schedule,
        conflicts: resolvedConflicts,
      }
      const [updated] = await db
        .update(plans)
        .set({ schedule, updatedAt: new Date() })
        .where(eq(plans.id, plan.id))
        .returning()

      return planView(updated, await outcomeContext(updated.mainProjectId))
    }),

  /**
   * Ticket 07 — Rebuild: proposes a replanned version of today's accepted
   * plan. The user declares a trigger and applies manual overrides. The
   * accepted plan stays unchanged until the user accepts the proposal
   * (PLAN-03: no silent mutation).
   */
  proposeReplan: protectedProcedure
    .input(
      z.object({
        date: LOCAL_DATE,
        acceptedPlanId: z.string(),
        trigger: z.string(),
        triggerReason: z.string(),
        overrides: z.object({
          keepMainOutcome: z.boolean().optional(),
          newMainProjectId: z.string().optional(),
          reducedTaskText: z.string().optional(),
          newCapacity: z.string().optional(),
        }),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      const validation = validateReplanProposal({
        trigger: input.trigger,
        acceptedPlanId: input.acceptedPlanId,
        overrides: input.overrides,
      })
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      // Find the accepted plan being replanned.
      const acceptedPlan = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.acceptedPlanId),
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.status, 'accepted'),
            isNull(row.deletedAt),
          ),
      })
      if (!acceptedPlan) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That plan could not be found.',
        })
      }

      // Resolve the new capacity: override or keep the accepted plan's.
      const newCapacity = input.overrides.newCapacity?.trim() || acceptedPlan.capacity
      if (!CAPACITIES.includes(newCapacity as Capacity)) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Choose a capacity for today.' })
      }

      // Resolve the main outcome: replace or keep.
      let mainProjectId = acceptedPlan.mainProjectId
      if (input.overrides.newMainProjectId?.trim()) {
        mainProjectId = input.overrides.newMainProjectId.trim()
      }

      // Verify the resolved project exists and is owned.
      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, mainProjectId),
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

      // Resolve the current task: reduced scope or the project's next action.
      let currentTaskText = acceptedPlan.currentTaskText
      if (input.overrides.reducedTaskText?.trim()) {
        currentTaskText = reduceScope(input.overrides.reducedTaskText).currentTaskText
      } else {
        // Snapshot the project's current next action.
        const action = await currentNextAction(project.id)
        if (action && action.trim().length > 0) {
          currentTaskText = action.trim()
        }
      }

      // Get the prior accepted plan's context for the diff.
      const priorContext = await outcomeContext(acceptedPlan.mainProjectId)
      const priorCapacityLabel = acceptedPlan.capacity

      // Get the new plan's context for the diff.
      const newContext = await outcomeContext(project.id)

      // Compute the before/after diff and explanation.
      const diff = planDiff(
        {
          capacity: priorCapacityLabel,
          mainProjectName: priorContext.name,
          currentTaskText: acceptedPlan.currentTaskText,
        },
        {
          capacity: newCapacity,
          mainProjectName: newContext.name,
          currentTaskText,
        },
        input.trigger as ReplanTrigger,
        input.triggerReason,
      )
      const explanation = explainReplan(diff)

      // Create (or replace) the proposal. Proposals are transient: the newest
      // one wins, never the accepted plan.
      const created = await db.transaction(async (tx) => {
        await tx
          .delete(plans)
          .where(
            and(
              eq(plans.ownerId, ctx.auth.user.id),
              eq(plans.date, input.date),
              eq(plans.status, 'proposed'),
            ),
          )

        const [row] = await tx
          .insert(plans)
          .values({
            ownerId: ctx.auth.user.id,
            date: input.date,
            capacity: newCapacity as Capacity,
            status: 'proposed',
            mainProjectId: project.id,
            currentTaskText,
            reasoning: explanation.join('\n'),
            schedule: acceptedPlan.schedule ?? null,
            visibility: 'private',
            origin: 'user',
          })
          .returning()

        return row
      })

      return planView(created, {
        name: project.name,
        purpose: project.purpose,
      })
    }),

  /**
   * Ticket 07 — History: returns superseded plans for the same owner+date,
   * so the user can see prior accepted revisions (PLAN-06 recovery window).
   */
  getPlanHistory: protectedProcedure
    .input(z.object({ date: LOCAL_DATE }))
    .query(async ({ ctx, input }): Promise<Array<TodayPlanView>> => {
      const rows = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.date, input.date),
            eq(row.status, 'superseded'),
            isNull(row.deletedAt),
          ),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      })

      if (!rows) return []

      const allSuperseded = await db.query.plans
        .findMany({
          where: (row, { eq, and: all, isNull }) =>
            all(
              eq(row.ownerId, ctx.auth.user.id),
              eq(row.date, input.date),
              eq(row.status, 'superseded'),
              isNull(row.deletedAt),
            ),
          orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        })

      return Promise.all(
        allSuperseded.map(async (row) =>
          planView(row, await outcomeContext(row.mainProjectId)),
        ),
      )
    }),

  /**
   * Ticket 07 — Replan diff preview: computes the before/after diff between
   * the accepted plan and a proposed replan, without creating the proposal.
   * The UI uses this to show what would change before the user commits.
   */
  previewReplanDiff: protectedProcedure
    .input(z.object({ date: LOCAL_DATE }))
    .query(
      async ({
        ctx,
        input,
      }): Promise<{
        accepted: TodayPlanView | null
        proposed: TodayPlanView | null
      } | null> => {
        const accepted = await db.query.plans.findFirst({
          where: (row, { eq, and: all, isNull }) =>
            all(
              eq(row.ownerId, ctx.auth.user.id),
              eq(row.date, input.date),
              eq(row.status, 'accepted'),
              isNull(row.deletedAt),
            ),
          orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        })

        const proposed = await db.query.plans.findFirst({
          where: (row, { eq, and: all, isNull }) =>
            all(
              eq(row.ownerId, ctx.auth.user.id),
              eq(row.date, input.date),
              eq(row.status, 'proposed'),
              isNull(row.deletedAt),
            ),
          orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        })

        if (!accepted && !proposed) return null

        return {
          accepted: accepted
            ? planView(accepted, await outcomeContext(accepted.mainProjectId))
            : null,
          proposed: proposed
            ? planView(proposed, await outcomeContext(proposed.mainProjectId))
            : null,
        }
      },
    ),
})
