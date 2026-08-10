import { TRPCError } from '@trpc/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  onboardingStates,
  plans,
  nextActions,
  projects,
  tasks,
} from '../../db/schema.ts'
import {
  buildManualPlanSchedule,
  type ManualPlanSnapshot,
} from '../../domain/calendar-plan.ts'
import {
  emptyOnboardingAnswers,
  nextOnboardingStep,
  ONBOARDING_STEPS,
  validateOnboardingAnswers,
  validateOnboardingStep,
} from '../../domain/onboarding.ts'
import type {
  Capacity,
  PlanStatus,
} from '../../domain/plan.ts'
import { explainFit } from '../../domain/plan.ts'
import {
  buildExplainablePlanRecommendation,
  fingerprintPlanProposalInputs,
} from '../../domain/plan-explainability.ts'
import type { ExplainablePlanRecommendation } from '../../domain/plan-explainability.ts'
import type { OnboardingAnswers, OnboardingStep } from '../../domain/onboarding.ts'
import { protectedProcedure, t } from '../procedures.ts'

const LOCAL_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a local date in YYYY-MM-DD format.')

const onboardingStep = z.enum(ONBOARDING_STEPS)

const answerInput = z.object({
  desiredResult: z.string().optional(),
  definitionOfDone: z.string().optional(),
  commitmentType: z.enum(['none', 'deadline', 'fixed_event']).optional(),
  commitmentText: z.string().optional(),
  fixedEventTitle: z.string().optional(),
  fixedEventStartMinute: z.number().int().min(0).max(1439).nullable().optional(),
  fixedEventEndMinute: z.number().int().min(1).max(1440).nullable().optional(),
  primaryDirection: z.string().optional(),
  bestWorkPeriod: z.enum(['morning', 'midday', 'afternoon', 'evening']).optional(),
  commonBlocker: z.enum(['unclear', 'too-large', 'missing-information', 'avoidance', 'other']).optional(),
  capacity: z.enum(['high', 'normal', 'reduced']).optional(),
  importChoice: z.enum(['skip', 'connected']).optional(),
})

type OnboardingStatus = 'not_started' | 'in_progress' | 'deferred' | 'complete'

export type OnboardingPlanView = {
  id: string
  date: string
  status: PlanStatus | string
  revision: number
  capacity: Capacity | string
  mainProjectId: string
  mainProjectName: string
  mainProjectPurpose: string
  currentTaskText: string
  reasoning: string
  schedule: ManualPlanSnapshot | null
  proposal: ExplainablePlanRecommendation | null
}

export type OnboardingStateView = {
  status: OnboardingStatus
  step: OnboardingStep
  revision: number
  answers: OnboardingAnswers
  projectId: string | null
  planId: string | null
  plan: OnboardingPlanView | null
}

function storedAnswers(value: unknown): OnboardingAnswers {
  const empty = emptyOnboardingAnswers()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return empty
  return {
    ...empty,
    ...(value as Partial<OnboardingAnswers>),
  }
}

async function loadState(ownerId: string) {
  return db.query.onboardingStates.findFirst({
    where: (row, { and: all, isNull: none }) =>
      all(eq(row.ownerId, ownerId), none(row.deletedAt)),
  })
}

async function planView(
  ownerId: string,
  planId: string | null,
): Promise<OnboardingPlanView | null> {
  if (!planId) return null
  const plan = await db.query.plans.findFirst({
    where: (row, { and: all, eq: equals, isNull: none }) =>
      all(
        equals(row.id, planId),
        equals(row.ownerId, ownerId),
        none(row.deletedAt),
      ),
  })
  if (!plan) return null
  const project = await db.query.projects.findFirst({
    where: (row, { and: all, eq: equals, isNull: none }) =>
      all(equals(row.id, plan.mainProjectId), equals(row.ownerId, ownerId), none(row.deletedAt)),
    columns: { name: true, purpose: true },
  })
  return {
    id: plan.id,
    date: plan.date,
    status: plan.status,
    revision: plan.revision,
    capacity: plan.capacity,
    mainProjectId: plan.mainProjectId,
    mainProjectName: project?.name ?? '',
    mainProjectPurpose: project?.purpose ?? '',
    currentTaskText: plan.currentTaskText,
    reasoning: plan.reasoning,
    schedule: plan.schedule ?? null,
    proposal: plan.proposal ?? null,
  }
}

async function stateView(
  ownerId: string,
  row: typeof onboardingStates.$inferSelect | null,
): Promise<OnboardingStateView> {
  if (!row) {
    return {
      status: 'not_started',
      step: 'result',
      revision: 0,
      answers: emptyOnboardingAnswers(),
      projectId: null,
      planId: null,
      plan: null,
    }
  }
  return {
    status: row.status,
    step: row.step,
    revision: row.revision,
    answers: storedAnswers(row.answers),
    projectId: row.projectId,
    planId: row.planId,
    plan: await planView(ownerId, row.planId),
  }
}

function firstError(errors: Record<string, string | undefined>): string {
  return Object.values(errors).find((message): message is string => Boolean(message)) ??
    'Complete this onboarding step before continuing.'
}

const periodWindows = {
  morning: [8 * 60, 12 * 60],
  midday: [9 * 60, 15 * 60],
  afternoon: [12 * 60, 18 * 60],
  evening: [16 * 60, 21 * 60],
} as const

function planWindow(
  period: keyof typeof periodWindows,
  startMinute: number | null,
  endMinute: number | null,
): { dayStartMinute: number; dayEndMinute: number } {
  const [defaultStart, defaultEnd] = periodWindows[period]
  if (startMinute === null || endMinute === null) {
    return { dayStartMinute: defaultStart, dayEndMinute: defaultEnd }
  }
  return {
    dayStartMinute: Math.max(0, Math.min(defaultStart, startMinute - 60)),
    dayEndMinute: Math.min(24 * 60, Math.max(defaultEnd, endMinute + 60)),
  }
}

function scheduleFor(
  answers: OnboardingAnswers,
  action: string,
  now: string,
): ManualPlanSnapshot {
  const window = planWindow(
    answers.bestWorkPeriod,
    answers.commitmentType === 'fixed_event' ? answers.fixedEventStartMinute : null,
    answers.commitmentType === 'fixed_event' ? answers.fixedEventEndMinute : null,
  )
  const fixedEvents =
    answers.commitmentType === 'fixed_event' &&
    answers.fixedEventStartMinute !== null &&
    answers.fixedEventEndMinute !== null
      ? [
          {
            title: answers.fixedEventTitle,
            startMinute: answers.fixedEventStartMinute,
            endMinute: answers.fixedEventEndMinute,
            source: 'Onboarding · user-entered commitment',
            syncState: 'manual' as const,
            lastSyncedAt: now,
          },
        ]
      : []

  const built = buildManualPlanSchedule({
    capacity: answers.capacity,
    dayStartMinute: window.dayStartMinute,
    dayEndMinute: window.dayEndMinute,
    bufferMinutes: 30,
    currentTask: {
      title: action,
      durationMinutes: 10,
      protected: true,
    },
    protectedWork: null,
    optionalWork: null,
    fixedEvents,
    routines: [],
    overcommitApproved: false,
  })
  if (!built.ok) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: built.message })
  }
  return {
    summary: built.summary,
    items: built.items,
    conflicts: built.conflicts,
    risks: built.risks,
  }
}

const router = t.router({
  getState: protectedProcedure.query(async ({ ctx }): Promise<OnboardingStateView> =>
    stateView(ctx.auth.user.id, (await loadState(ctx.auth.user.id)) ?? null),
  ),

  start: protectedProcedure
    .input(z.object({ expectedRevision: z.number().int().nonnegative() }))
    .mutation(async ({ ctx, input }): Promise<OnboardingStateView> => {
      const current = await loadState(ctx.auth.user.id)
      if (current && current.revision !== input.expectedRevision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'This onboarding changed in another window. Reload to continue.',
        })
      }
      if (current?.status === 'complete' || current?.status === 'in_progress') {
        return stateView(ctx.auth.user.id, current)
      }

      const row = current
        ? (
            await db
              .update(onboardingStates)
              .set({ status: 'in_progress', updatedAt: new Date(), revision: current.revision + 1 })
              .where(and(eq(onboardingStates.id, current.id), eq(onboardingStates.revision, current.revision)))
              .returning()
          )[0]
        : (
            await db
              .insert(onboardingStates)
              .values({ ownerId: ctx.auth.user.id, status: 'in_progress', step: 'result', answers: {} })
              .returning()
          )[0]
      if (!row) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Onboarding changed. Reload to continue.' })
      }
      return stateView(ctx.auth.user.id, row)
    }),

  defer: protectedProcedure
    .input(z.object({ expectedRevision: z.number().int().nonnegative() }))
    .mutation(async ({ ctx, input }): Promise<OnboardingStateView> => {
      const current = await loadState(ctx.auth.user.id)
      if (current && current.revision !== input.expectedRevision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'This onboarding changed in another window. Reload to continue.',
        })
      }
      if (current?.status === 'complete') return stateView(ctx.auth.user.id, current)

      const row = current
        ? (
            await db
              .update(onboardingStates)
              .set({ status: 'deferred', updatedAt: new Date(), revision: current.revision + 1 })
              .where(and(eq(onboardingStates.id, current.id), eq(onboardingStates.revision, current.revision)))
              .returning()
          )[0]
        : (
            await db
              .insert(onboardingStates)
              .values({ ownerId: ctx.auth.user.id, status: 'deferred', step: 'result', answers: {} })
              .returning()
          )[0]
      if (!row) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Onboarding changed. Reload to continue.' })
      }
      return stateView(ctx.auth.user.id, row)
    }),

  saveStep: protectedProcedure
    .input(
      z.object({
        step: onboardingStep,
        expectedRevision: z.number().int().positive(),
        answers: answerInput,
      }),
    )
    .mutation(async ({ ctx, input }): Promise<OnboardingStateView> => {
      const current = await loadState(ctx.auth.user.id)
      if (!current) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Start onboarding before saving answers.' })
      }
      if (current.revision !== input.expectedRevision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'This onboarding changed in another window. Your answers are still on this screen; reload to merge them.',
        })
      }
      const merged = {
        ...storedAnswers(current.answers),
        ...input.answers,
      }
      const validation = validateOnboardingStep(input.step, merged)
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: firstError(validation.errors) })
      }
      const nextStep = nextOnboardingStep(input.step)
      const [updated] = await db
        .update(onboardingStates)
        .set({
          status: 'in_progress',
          step: nextStep,
          answers: merged,
          revision: current.revision + 1,
          updatedAt: new Date(),
        })
        .where(and(eq(onboardingStates.id, current.id), eq(onboardingStates.revision, current.revision)))
        .returning()
      if (!updated) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Onboarding changed. Reload to continue.' })
      }
      return stateView(ctx.auth.user.id, updated)
    }),

  buildFirstPlan: protectedProcedure
    .input(
      z.object({
        date: LOCAL_DATE,
        expectedRevision: z.number().int().positive(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<OnboardingStateView> => {
      const current = await loadState(ctx.auth.user.id)
      if (!current) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Start onboarding before building a plan.' })
      }
      if (current.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This onboarding changed. Reload before building the plan.' })
      }
      if (current.planId) {
        return stateView(ctx.auth.user.id, current)
      }

      const validation = validateOnboardingAnswers(storedAnswers(current.answers))
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: firstError(validation.errors) })
      }
      const now = new Date()
      const schedule = scheduleFor(validation.answers, validation.project.nextAction, now.toISOString())
      const overrideSummary = {
        protectedWorkTitles: [validation.project.nextAction],
        reducedScope: null,
        excludedWorkTitles: [],
        replacementOutcomeName: null,
        orderedWorkTitles: [],
      } as const

      const result = await db.transaction(async (tx) => {
        const latest = await tx.query.onboardingStates.findFirst({
          where: (row, { and: all, eq: equals, isNull: none }) =>
            all(equals(row.id, current.id), equals(row.revision, current.revision), none(row.deletedAt)),
        })
        if (!latest) {
          throw new TRPCError({ code: 'CONFLICT', message: 'This onboarding changed. Reload before building the plan.' })
        }

        const [project] = await tx
          .insert(projects)
          .values({
            ownerId: ctx.auth.user.id,
            visibility: 'private',
            origin: 'user',
            name: validation.project.name,
            purpose: validation.project.purpose,
            desiredResult: validation.project.desiredResult,
            definitionOfDone: validation.project.definitionOfDone,
            status: 'active',
          })
          .returning()

        await tx.insert(tasks).values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          visibility: 'private',
          origin: 'user',
          action: validation.project.nextAction,
          definitionOfDone: validation.project.taskDefinitionOfDone,
          status: 'ready',
          position: 0,
        })

        await tx.insert(nextActions).values({
          projectId: project.id,
          action: validation.project.nextAction,
        })

        const projectHealth = 'active with 1 ready Task across 0 active workstreams'
        const fingerprint = fingerprintPlanProposalInputs({
          acceptedPlanId: null,
          acceptedPlanRevision: null,
          capacity: validation.answers.capacity,
          mainProjectId: project.id,
          currentTaskText: validation.project.nextAction,
          projectHealth,
          eligibleOutcomeIds: [project.id],
          readyActionKeys: [`${project.id}:${validation.project.nextAction}`],
          manualSchedule: schedule,
          scheduleSummary: {
            fixedMinutes: schedule.summary.fixedMinutes,
            bufferMinutes: schedule.summary.bufferMinutes,
            scheduledWorkMinutes: schedule.summary.scheduledWorkMinutes,
            riskCount: schedule.risks.length + schedule.conflicts.length,
          },
          overrideSummary,
        })
        const proposal = buildExplainablePlanRecommendation({
          capacity: validation.answers.capacity,
          mainOutcomeName: project.name,
          currentTaskText: validation.project.nextAction,
          fixedConstraintMinutes: schedule.summary.fixedMinutes,
          fixedConstraintCount: schedule.items.filter((item) => item.kind === 'fixed_event').length,
          nextActionCount: 1,
          durationMinutes: 10,
          energyDemand: validation.answers.capacity === 'reduced' ? 'medium' : 'high',
          bufferMinutes: schedule.summary.bufferMinutes,
          projectHealth,
          scheduleRiskCount: schedule.risks.length + schedule.conflicts.length,
          overrideSummary,
          basedOn: null,
          inputFingerprint: fingerprint,
        })

        const [plan] = await tx
          .insert(plans)
          .values({
            ownerId: ctx.auth.user.id,
            visibility: 'private',
            origin: 'user',
            date: input.date,
            capacity: validation.answers.capacity,
            status: 'proposed',
            mainProjectId: project.id,
            currentTaskText: validation.project.nextAction,
            reasoning: explainFit(validation.answers.capacity, project.name, []).join('\n'),
            schedule,
            proposal,
          })
          .returning()

        const [updatedState] = await tx
          .update(onboardingStates)
          .set({
            status: 'in_progress',
            step: 'plan',
            projectId: project.id,
            planId: plan.id,
            answers: validation.answers,
            revision: current.revision + 1,
            updatedAt: now,
          })
          .where(and(eq(onboardingStates.id, current.id), eq(onboardingStates.revision, current.revision)))
          .returning()
        if (!updatedState) {
          throw new TRPCError({ code: 'CONFLICT', message: 'This onboarding changed. Reload before building the plan.' })
        }
        return updatedState
      })

      return stateView(ctx.auth.user.id, result)
    }),

  complete: protectedProcedure
    .input(
      z.object({
        planId: z.string(),
        expectedPlanRevision: z.number().int().positive(),
        expectedRevision: z.number().int().positive(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<OnboardingStateView> => {
      const current = await loadState(ctx.auth.user.id)
      if (!current) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'There is no onboarding to complete.' })
      }
      if (current.status === 'complete') return stateView(ctx.auth.user.id, current)
      if (current.revision !== input.expectedRevision || current.planId !== input.planId) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Onboarding changed. Reload before continuing to Focus.' })
      }
      const plan = await db.query.plans.findFirst({
        where: (row, { and: all, eq: equals, isNull: none }) =>
          all(
            equals(row.id, input.planId),
            equals(row.ownerId, ctx.auth.user.id),
            equals(row.status, 'accepted'),
            none(row.deletedAt),
          ),
      })
      if (!plan || plan.revision !== input.expectedPlanRevision) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Accept the first plan before entering Focus.' })
      }
      const [updated] = await db
        .update(onboardingStates)
        .set({ status: 'complete', step: 'complete', revision: current.revision + 1, updatedAt: new Date() })
        .where(and(eq(onboardingStates.id, current.id), eq(onboardingStates.revision, current.revision)))
        .returning()
      if (!updated) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Onboarding changed. Reload before continuing to Focus.' })
      }
      return stateView(ctx.auth.user.id, updated)
    }),
})

export const onboardingRouter = router
