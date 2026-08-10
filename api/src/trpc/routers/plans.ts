import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  nextActions,
  aiProposals,
  plans,
  projectActivity,
  projects,
} from '../../db/schema.ts'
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
  PlanScheduleItem,
  PlanConflict,
} from '../../domain/calendar-plan.ts'
import {
  buildExplainablePlanRecommendation,
  fingerprintPlanProposalInputs,
  manualPlanFallbackRecommendation,
  proposalIsStale,
} from '../../domain/plan-explainability.ts'
import type {
  ExplainableOverrideSummary,
  ExplainablePlanRecommendation,
  PlanProposalFingerprintInput,
  ProposalBasedOn,
} from '../../domain/plan-explainability.ts'
import {
  chooseSmallProject,
  hasElapsedAbsence,
  recoveryCopy,
  recoveryRecommendation,
  validateRecoveryDecision,
} from '../../domain/recovery.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { recordProgressEvent } from '../progress-store.ts'
import { insertAiAuditEvent, insertAiProposal, isAiScopeEnabled } from '../ai-activity-store.ts'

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
  revision: number
  createdAt: string
  schedule: ManualPlanSnapshot | null
  proposal: ExplainablePlanRecommendation | null
  stale: boolean
}

/** A Project the user could plan as today's Main outcome (M12 §11.3). */
export type EligibleOutcome = {
  id: string
  name: string
  nextAction: string
}

export type RecoveryProgress = {
  readonly result: string
  readonly progressSummary: string
  readonly remainingIssue: string | null
  readonly nextAction: string | null
  readonly restartSummary: string | null
  readonly closedAt: string
}

export type RecoveryProjectView = {
  readonly id: string
  readonly name: string
  readonly status: string
  readonly statusReason: string | null
  readonly lastTouchedAt: string
  readonly nextAction: string | null
  readonly hasValidNextAction: boolean
  readonly recommendation: 'continue' | 'reduce' | 'decide'
  readonly lastProgress: RecoveryProgress | null
  readonly openDecisions: ReadonlyArray<{
    readonly id: string
    readonly text: string
    readonly whyItMatters: string
  }>
}

export type RecoveryTodayView = {
  readonly date: string
  readonly isRecovery: boolean
  readonly title: string
  readonly description: string
  readonly planDescription: string
  readonly lastMeaningfulProgress: (RecoveryProgress & {
    readonly projectId: string
    readonly projectName: string
  }) | null
  readonly changedConstraints: readonly string[]
  readonly decisionProjects: ReadonlyArray<{
    readonly projectId: string
    readonly projectName: string
    readonly questionId: string
    readonly text: string
    readonly whyItMatters: string
  }>
  readonly projects: ReadonlyArray<RecoveryProjectView>
  readonly recommendedProject: RecoveryProjectView | null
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
      departureMinute: minuteOfDay.optional(),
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

const proposalMode = z.enum(['explainable', 'manual_fallback'])

const conflictResolutionChoice = z.enum([
  'Keep fixed event',
  'Move flexible work',
  'Reduce planned work',
])

const recoveryAction = z.enum(['continue', 'pause', 'reduce', 'end'])

const RECOVERY_PROJECT_STATUSES = [
  'planned',
  'active',
  'waiting',
  'blocked',
  'paused',
] as const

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

async function recoveryProjectRows(ownerId: string): Promise<RecoveryProjectView[]> {
  const rows = await db.query.projects.findMany({
    where: (project, { and, eq, inArray, isNull }) =>
      and(
        eq(project.ownerId, ownerId),
        inArray(project.status, RECOVERY_PROJECT_STATUSES),
        isNull(project.deletedAt),
      ),
    orderBy: (project, { asc, desc }) => [asc(project.updatedAt), desc(project.id)],
  })

  return Promise.all(
    rows.map(async (project): Promise<RecoveryProjectView> => {
      const [nextAction, lastSession, openDecisions] = await Promise.all([
        db.query.nextActions.findFirst({
          where: (row, { and, eq }) =>
            and(eq(row.projectId, project.id), eq(row.validity, 'valid')),
          orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        }),
        db.query.focusSessions.findFirst({
          where: (row, { and, eq, isNull }) =>
            and(
              eq(row.projectId, project.id),
              eq(row.ownerId, ownerId),
              eq(row.state, 'closed'),
              isNull(row.deletedAt),
            ),
          orderBy: (row, { desc }) => [desc(row.endedAt), desc(row.id)],
        }),
        db.query.questions.findMany({
          where: (row, { and, eq, inArray, isNull }) =>
            and(
              eq(row.projectId, project.id),
              eq(row.ownerId, ownerId),
              inArray(row.status, ['open', 'researching']),
              isNull(row.deletedAt),
            ),
          orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
          columns: { id: true, text: true, whyItMatters: true },
        }),
      ])

      let lastProgress: RecoveryProgress | null = null
      if (lastSession) {
        const close = await db.query.sessionCloses.findFirst({
          where: (row, { eq }) => eq(row.focusSessionId, lastSession.id),
        })
        if (close) {
          lastProgress = {
            result: close.result,
            progressSummary: close.progressSummary,
            remainingIssue: close.remainingIssue,
            nextAction: close.nextAction,
            restartSummary: close.restartSummary,
            closedAt: (lastSession.endedAt ?? lastSession.createdAt).toISOString(),
          }
        }
      }

      const hasValidNextAction = Boolean(nextAction?.action.trim())
      return {
        id: project.id,
        name: project.name,
        status: project.status,
        statusReason: project.statusReason,
        lastTouchedAt: project.updatedAt.toISOString(),
        nextAction: nextAction?.action ?? null,
        hasValidNextAction,
        recommendation: recoveryRecommendation({
          status: project.status,
          hasValidNextAction,
          hasOpenDecision: openDecisions.length > 0,
        }),
        lastProgress,
        openDecisions,
      }
    }),
  )
}

async function recoveryToday(
  ownerId: string,
  date: string,
): Promise<RecoveryTodayView> {
  const [projectRows, acceptedPlan] = await Promise.all([
    recoveryProjectRows(ownerId),
    db.query.plans.findFirst({
      where: (plan, { and, eq, isNull }) =>
        and(
          eq(plan.ownerId, ownerId),
          eq(plan.date, date),
          eq(plan.status, 'accepted'),
          isNull(plan.deletedAt),
        ),
      columns: { id: true, createdAt: true },
    }),
  ])

  const copy = recoveryCopy()
  const progress = projectRows
    .filter((project) => project.lastProgress !== null)
    .sort((left, right) =>
      right.lastProgress!.closedAt.localeCompare(left.lastProgress!.closedAt),
    )
  const lastMeaningfulProgress = progress[0]?.lastProgress
    ? {
        ...progress[0].lastProgress,
        projectId: progress[0].id,
        projectName: progress[0].name,
      }
    : null

  const decisionProjects = projectRows.flatMap((project) =>
    project.openDecisions.map((question) => ({
      projectId: project.id,
      projectName: project.name,
      questionId: question.id,
      text: question.text,
      whyItMatters: question.whyItMatters,
    })),
  )

  const changedConstraints = projectRows.flatMap((project) => {
    const constraints: string[] = []
    if (project.statusReason) {
      constraints.push(`${project.name}: ${project.statusReason}`)
    }
    if (project.lastProgress?.remainingIssue) {
      constraints.push(`${project.name}: ${project.lastProgress.remainingIssue}`)
    }
    return constraints
  })

  const hasReturnSignal =
    lastMeaningfulProgress !== null ||
    projectRows.some(
      (project) => project.status !== 'active' || project.openDecisions.length > 0,
    )
  const acceptedPlanIsStale =
    acceptedPlan !== undefined &&
    lastMeaningfulProgress !== null &&
    new Date(lastMeaningfulProgress.closedAt) > acceptedPlan.createdAt
  const elapsedAbsence = projectRows.some((project) =>
    hasElapsedAbsence({
      today: date,
      lastTouchedAt: project.lastTouchedAt,
      lastProgressAt: project.lastProgress?.closedAt ?? null,
    }),
  )
  const recoverySignal =
    projectRows.length > 0 &&
    hasReturnSignal &&
    elapsedAbsence &&
    (!acceptedPlan || acceptedPlanIsStale)

  const recommendedProject = chooseSmallProject(projectRows)
  return {
    date,
    isRecovery: recoverySignal,
    title: copy.title,
    description: copy.description,
    planDescription: copy.planDescription,
    lastMeaningfulProgress,
    changedConstraints,
    decisionProjects,
    projects: projectRows,
    recommendedProject,
  }
}

function scheduleDuration(schedule: ManualPlanSnapshot | null | undefined): number {
  return schedule?.items
    .filter((item) => item.kind !== 'fixed_event' && item.kind !== 'buffer')
    .reduce((total, item) => total + item.durationMinutes, 0) ?? 0
}

function scheduleRiskCount(schedule: ManualPlanSnapshot | null | undefined): number {
  return (schedule?.risks.length ?? 0) + (schedule?.conflicts.length ?? 0)
}

const EMPTY_OVERRIDE_SUMMARY: ExplainableOverrideSummary = {
  protectedWorkTitles: [],
  reducedScope: null,
  excludedWorkTitles: [],
  replacementOutcomeName: null,
  orderedWorkTitles: [],
}

function scheduleFingerprintSummary(schedule: ManualPlanSnapshot | null): {
  readonly fixedMinutes: number
  readonly bufferMinutes: number
  readonly scheduledWorkMinutes: number
  readonly riskCount: number
} {
  return {
    fixedMinutes: schedule?.summary.fixedMinutes ?? 0,
    bufferMinutes: schedule?.summary.bufferMinutes ?? 0,
    scheduledWorkMinutes: scheduleDuration(schedule),
    riskCount: scheduleRiskCount(schedule),
  }
}

function scheduleFingerprintValue(schedule: ManualPlanSnapshot | null) {
  if (!schedule) return null
  return {
    summary: schedule.summary,
    items: schedule.items.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      startMinute: item.startMinute,
      durationMinutes: item.durationMinutes,
      departureMinute: item.departureMinute ?? null,
      status: item.status,
      movable: item.movable,
      source: {
        source: item.source.source,
        syncState: item.source.syncState,
        lastSyncedAt: item.source.lastSyncedAt,
      },
      recurrence: item.recurrence ?? null,
      minimumVersion: item.minimumVersion ?? null,
      movedByUser: item.movedByUser ?? false,
    })),
    conflicts: schedule.conflicts.map((conflict) => ({
      itemId: conflict.itemId,
      source: conflict.source,
      lastSyncedAt: conflict.lastSyncedAt,
      syncState: conflict.syncState,
      resolution: conflict.resolution ?? null,
    })),
    risks: schedule.risks,
  }
}

function applyScheduleOverrides(
  schedule: ManualPlanSnapshot | null,
  input: {
    readonly excludeScheduleItemIds?: readonly string[]
    readonly protectedScheduleItemIds?: readonly string[]
    readonly orderedScheduleItemIds?: readonly string[]
  },
): ManualPlanSnapshot | null {
  if (!schedule) return null
  const excludedIds = new Set(input.excludeScheduleItemIds ?? [])
  const protectedIds = new Set(input.protectedScheduleItemIds ?? [])
  const orderedIds = input.orderedScheduleItemIds ?? []
  const order = new Map(orderedIds.map((id, index) => [id, index]))

  const items = schedule.items
    .map((item): PlanScheduleItem => {
      if (excludedIds.has(item.id) && item.kind !== 'fixed_event') {
        return {
          ...item,
          startMinute: 0,
          durationMinutes: 0,
          status: 'dropped',
          movable: false,
        }
      }
      if (protectedIds.has(item.id) && item.movable) {
        return {
          ...item,
          kind: 'protected_work',
          movable: false,
        }
      }
      return item
    })
    .sort((left, right) => {
      const leftOrder = order.get(left.id)
      const rightOrder = order.get(right.id)
      if (leftOrder !== undefined && rightOrder !== undefined) {
        return leftOrder - rightOrder
      }
      if (leftOrder !== undefined) return -1
      if (rightOrder !== undefined) return 1
      return left.startMinute - right.startMinute
    })

  return {
    ...schedule,
    items,
    summary: {
      ...schedule.summary,
      scheduledWorkMinutes: items
        .filter(
          (item) =>
            item.kind !== 'fixed_event' &&
            item.kind !== 'buffer' &&
            item.status !== 'dropped',
        )
        .reduce((total, item) => total + item.durationMinutes, 0),
    },
  }
}

function overrideSummary(input: {
  readonly acceptedSchedule: ManualPlanSnapshot | null
  readonly proposalSchedule: ManualPlanSnapshot | null
  readonly reducedTaskText?: string
  readonly replacementOutcomeName: string | null
  readonly protectedScheduleItemIds?: readonly string[]
  readonly excludeScheduleItemIds?: readonly string[]
  readonly orderedScheduleItemIds?: readonly string[]
}): ExplainableOverrideSummary {
  const acceptedItems = input.acceptedSchedule?.items ?? []
  const proposalItems = input.proposalSchedule?.items ?? []
  const titleFor = (id: string) =>
    acceptedItems.find((item) => item.id === id)?.title ??
    proposalItems.find((item) => item.id === id)?.title ??
    id

  return {
    protectedWorkTitles: (input.protectedScheduleItemIds ?? []).map(titleFor),
    reducedScope: input.reducedTaskText?.trim() || null,
    excludedWorkTitles: (input.excludeScheduleItemIds ?? []).map(titleFor),
    replacementOutcomeName: input.replacementOutcomeName,
    orderedWorkTitles: (input.orderedScheduleItemIds ?? []).map(titleFor),
  }
}

async function projectHealth(projectId: string, ownerId: string): Promise<string> {
  const [project, projectTasks, projectWorkstreams] = await Promise.all([
    db.query.projects.findFirst({
      where: (row, { eq, and: all, isNull }) =>
        all(eq(row.id, projectId), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      columns: { status: true },
    }),
    db.query.tasks.findMany({
      where: (row, { eq, and: all, isNull }) =>
        all(eq(row.projectId, projectId), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      columns: { id: true, status: true },
    }),
    db.query.workstreams.findMany({
      where: (row, { eq, and: all, isNull }) =>
        all(eq(row.projectId, projectId), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      columns: { id: true, status: true },
    }),
  ])
  const plannedTasks = projectTasks.filter((task) => task.status === 'planned').length
  const activeWorkstreams = projectWorkstreams.filter(
    (workstream) => workstream.status === 'active',
  ).length

  return `${project?.status ?? 'unknown'} with ${plannedTasks} planned tasks across ${activeWorkstreams} active workstreams`
}

async function proposalMetadata(input: {
  readonly ownerId: string
  readonly capacity: Capacity
  readonly projectId: string
  readonly projectName: string
  readonly currentTaskText: string
  readonly eligibleOutcomes: readonly EligibleOutcome[]
  readonly schedule: ManualPlanSnapshot | null
  readonly manualSchedule?: z.infer<typeof manualScheduleInput>
  readonly overrideSummary: ExplainableOverrideSummary
  readonly basedOn: ProposalBasedOn | null
  readonly projectHealth: string
  readonly mode: z.infer<typeof proposalMode>
  readonly inputFingerprint: string
}): Promise<ExplainablePlanRecommendation> {
  const scheduledDuration = scheduleDuration(input.schedule)
  const fallbackDuration =
    input.manualSchedule?.currentTaskDurationMinutes ??
    (scheduledDuration > 0 ? scheduledDuration : 60)
  const recommendationInput = {
    capacity: input.capacity,
    mainOutcomeName: input.projectName,
    currentTaskText: input.currentTaskText,
    fixedConstraintMinutes: input.schedule?.summary.fixedMinutes ?? 0,
    fixedConstraintCount:
      input.schedule?.items.filter((item) => item.kind === 'fixed_event').length ?? 0,
    nextActionCount: input.eligibleOutcomes.length,
    durationMinutes: fallbackDuration,
    energyDemand: input.capacity === 'reduced' ? 'medium' : 'high',
    bufferMinutes: input.schedule?.summary.bufferMinutes ?? 0,
    projectHealth: input.projectHealth,
    scheduleRiskCount: scheduleRiskCount(input.schedule),
    overrideSummary: input.overrideSummary,
    basedOn: input.basedOn,
    inputFingerprint: input.inputFingerprint,
  } as const

  if (input.mode === 'manual_fallback') {
    return manualPlanFallbackRecommendation(recommendationInput)
  }

  try {
    return buildExplainablePlanRecommendation(recommendationInput)
  } catch (caught) {
    if (caught instanceof Error) {
      return manualPlanFallbackRecommendation(recommendationInput)
    }
    throw caught
  }
}

async function planProposalFingerprint(input: {
  readonly ownerId: string
  readonly acceptedPlan: { readonly id: string; readonly revision: number } | null
  readonly capacity: Capacity | string
  readonly mainProjectId: string
  readonly currentTaskText: string
  readonly schedule: ManualPlanSnapshot | null
  readonly overrideSummary: ExplainableOverrideSummary
}): Promise<{
  readonly fingerprint: string
  readonly projectHealth: string
  readonly eligibleOutcomes: readonly EligibleOutcome[]
}> {
  const [eligibleOutcomes, health] = await Promise.all([
    listEligibleRows(input.ownerId),
    projectHealth(input.mainProjectId, input.ownerId),
  ])
  const fingerprintInput: PlanProposalFingerprintInput = {
    acceptedPlanId: input.acceptedPlan?.id ?? null,
    acceptedPlanRevision: input.acceptedPlan?.revision ?? null,
    capacity: input.capacity,
    mainProjectId: input.mainProjectId,
    currentTaskText: input.currentTaskText,
    projectHealth: health,
    eligibleOutcomeIds: eligibleOutcomes.map((outcome) => outcome.id),
    readyActionKeys: eligibleOutcomes.map(
      (outcome) => `${outcome.id}:${outcome.nextAction.trim()}`,
    ),
    manualSchedule: scheduleFingerprintValue(input.schedule),
    scheduleSummary: scheduleFingerprintSummary(input.schedule),
    overrideSummary: input.overrideSummary,
  }

  return {
    fingerprint: fingerprintPlanProposalInputs(fingerprintInput),
    projectHealth: health,
    eligibleOutcomes,
  }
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
    revision: number
    createdAt: Date
    schedule?: ManualPlanSnapshot | null
    proposal?: ExplainablePlanRecommendation | null
  },
  context: { name: string; purpose: string },
  stale = false,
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
    revision: plan.revision,
    createdAt: plan.createdAt.toISOString(),
    schedule: plan.schedule ?? null,
    proposal: plan.proposal ?? null,
    stale,
  }
}

async function proposalStaleForView(input: {
  readonly ownerId: string
  readonly plan: {
    readonly date: string
    readonly capacity: string
    readonly mainProjectId: string
    readonly currentTaskText: string
    readonly schedule?: ManualPlanSnapshot | null
    readonly proposal?: ExplainablePlanRecommendation | null
  }
}): Promise<boolean> {
  const acceptedBasis = input.plan.proposal?.basedOn ?? null
  if (!acceptedBasis) return false
  const currentAccepted = await db.query.plans.findFirst({
    where: (row, { eq, and: all, isNull }) =>
      all(
        eq(row.ownerId, input.ownerId),
        eq(row.date, input.plan.date),
        eq(row.status, 'accepted'),
        isNull(row.deletedAt),
      ),
    columns: { id: true, revision: true },
  })
  const currentFingerprint = currentAccepted
    ? (
        await planProposalFingerprint({
          ownerId: input.ownerId,
          acceptedPlan: currentAccepted,
          capacity: input.plan.capacity,
          mainProjectId: input.plan.mainProjectId,
          currentTaskText: input.plan.currentTaskText,
          schedule: input.plan.schedule ?? null,
          overrideSummary:
            input.plan.proposal?.overrideSummary ?? EMPTY_OVERRIDE_SUMMARY,
        })
      ).fingerprint
    : ''

  return proposalIsStale({
    proposalBasedOn: acceptedBasis,
    acceptedPlan: currentAccepted
      ? {
          id: currentAccepted.id,
          revision: currentAccepted.revision,
          inputFingerprint: currentFingerprint,
        }
      : null,
  })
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
          return planView(
            row,
            await outcomeContext(row.mainProjectId),
            status === 'proposed'
              ? await proposalStaleForView({
                  ownerId: ctx.auth.user.id,
                  plan: row,
                })
              : false,
          )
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
   * M05 §4.8 / M12 §11.2: a compact current-state view for returning users.
   * It is informational until the user chooses a Project decision or accepts
   * the small plan below.
   */
  getRecoveryToday: protectedProcedure
    .input(z.object({ date: LOCAL_DATE }))
    .query(({ ctx, input }): Promise<RecoveryTodayView> =>
      recoveryToday(ctx.auth.user.id, input.date),
    ),

  /** Apply one explicit Recovery decision while preserving Project history. */
  applyRecoveryDecision: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        action: recoveryAction,
        nextAction: z.string().optional(),
        reason: z.string().optional(),
        summary: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const project = await db.query.projects.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(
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

      const current = await db.query.nextActions.findFirst({
        where: (row, { and, eq }) =>
          and(eq(row.projectId, project.id), eq(row.validity, 'valid')),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      })
      const validation = validateRecoveryDecision({
        action: input.action,
        currentNextAction: current?.action ?? null,
        nextAction: input.nextAction,
        reason: input.reason,
        summary: input.summary,
      })
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      const changedAt = new Date()
      const finalNextAction = validation.nextAction
      const replacesNextAction =
        (validation.action === 'reduce' ||
          (validation.action === 'continue' && input.nextAction?.trim())) &&
        finalNextAction !== current?.action

      await db.transaction(async (tx) => {
        if (validation.action === 'end') {
          await tx
            .update(projects)
            .set({
              status: 'abandoned',
              statusReason: null,
              completionCheck: 'partially',
              completionResult: 'Ended from Recovery Today',
              finalSummary: validation.summary,
              completedAt: changedAt,
              revision: project.revision + 1,
              updatedAt: changedAt,
            })
            .where(eq(projects.id, project.id))

          await tx
            .update(nextActions)
            .set({ validity: 'invalidated', updatedAt: changedAt })
            .where(
              and(
                eq(nextActions.projectId, project.id),
                eq(nextActions.validity, 'valid'),
              ),
            )
          await tx.insert(projectActivity).values({
            ownerId: ctx.auth.user.id,
            projectId: project.id,
            type: 'project_completed',
            description: `Project ended from Recovery Today: ${validation.summary}`,
          })
          return
        }

        const nextStatus = validation.action === 'pause' ? 'paused' : 'active'
        await tx
          .update(projects)
          .set({
            status: nextStatus,
            statusReason: validation.action === 'pause' ? validation.reason : null,
            revision: project.revision + 1,
            updatedAt: changedAt,
          })
          .where(eq(projects.id, project.id))

        if (replacesNextAction && finalNextAction) {
          await tx
            .update(nextActions)
            .set({ validity: 'invalidated', updatedAt: changedAt })
            .where(
              and(
                eq(nextActions.projectId, project.id),
                eq(nextActions.validity, 'valid'),
              ),
            )
          await tx.insert(nextActions).values({
            projectId: project.id,
            action: finalNextAction,
          })
          await tx.insert(projectActivity).values({
            ownerId: ctx.auth.user.id,
            projectId: project.id,
            type: 'next_action_changed',
            description: `Next action changed to: ${finalNextAction}`,
          })
        }

        if (project.status !== nextStatus) {
          await tx.insert(projectActivity).values({
            ownerId: ctx.auth.user.id,
            projectId: project.id,
            type: 'status_change',
            description: `Status changed to ${nextStatus} from Recovery Today`,
          })
        }

        if (validation.action === 'continue' || validation.action === 'reduce') {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'recovery_progress',
            sourceType: 'recovery_project',
            sourceId: project.id,
            occurredAt: changedAt,
          })
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'return_after_disruption',
            sourceType: 'recovery_project',
            sourceId: project.id,
            occurredAt: changedAt,
          })
        }
      })

      return {
        ok: true,
        projectId: project.id,
        status: validation.action === 'pause' ? 'paused' : validation.action === 'end' ? 'abandoned' : 'active',
        nextAction: validation.action === 'end' ? null : finalNextAction,
      }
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
        proposalMode: proposalMode.optional().default('explainable'),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      if (
        input.proposalMode === 'explainable' &&
        !(await isAiScopeEnabled(ctx.auth.user.id, 'planning'))
      ) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message:
            'Planning suggestions are disabled. Use the manual fallback to prepare Today without an automated suggestion.',
        })
      }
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
      const scheduleSnapshot = schedule
        ? {
            summary: schedule.summary,
            items: schedule.items,
            conflicts: schedule.conflicts,
            risks: schedule.risks,
          }
        : null
      const override = {
        protectedWorkTitles: input.manualSchedule?.protectCurrentTask
          ? [action.action]
          : [],
        reducedScope: null,
        excludedWorkTitles: [],
        replacementOutcomeName: null,
        orderedWorkTitles: [],
      }
      const fingerprint = await planProposalFingerprint({
        ownerId: ctx.auth.user.id,
        acceptedPlan: null,
        capacity: proposal.capacity,
        mainProjectId: project.id,
        currentTaskText: action.action,
        schedule: scheduleSnapshot,
        overrideSummary: override,
      })
      const metadata = await proposalMetadata({
        ownerId: ctx.auth.user.id,
        capacity: proposal.capacity,
        projectId: project.id,
        projectName: project.name,
        currentTaskText: action.action,
        eligibleOutcomes: fingerprint.eligibleOutcomes,
        schedule: scheduleSnapshot,
        manualSchedule: input.manualSchedule,
        overrideSummary: override,
        basedOn: null,
        projectHealth: fingerprint.projectHealth,
        mode: input.proposalMode,
        inputFingerprint: fingerprint.fingerprint,
      })

      const created = await db.transaction(async (tx) => {
        // Proposals are transient: the newest one wins, never the accepted plan.
        const previousProposedPlans = await tx.query.plans.findMany({
          where: (row, { and, eq }) =>
            and(eq(row.ownerId, ctx.auth.user.id), eq(row.date, input.date), eq(row.status, 'proposed')),
          columns: { id: true },
        })
        for (const previousPlan of previousProposedPlans) {
          const previousProposal = await tx.query.aiProposals.findFirst({
            where: (row, { and, eq }) =>
              and(
                eq(row.ownerId, ctx.auth.user.id),
                eq(row.targetType, 'plan'),
                eq(row.targetId, previousPlan.id),
                eq(row.status, 'presented'),
              ),
          })
          if (previousProposal) {
            await tx
              .update(aiProposals)
              .set({ status: 'expired', revision: previousProposal.revision + 1, decidedAt: new Date(), updatedAt: new Date() })
              .where(eq(aiProposals.id, previousProposal.id))
            await insertAiAuditEvent(tx, {
              ownerId: ctx.auth.user.id,
              eventType: 'proposal_expired',
              scope: previousProposal.scope,
              proposalId: previousProposal.id,
              targetType: previousProposal.targetType,
              targetId: previousProposal.targetId,
              summary: 'An older planning suggestion expired when a newer suggestion was prepared.',
            })
          }
        }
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
            schedule: scheduleSnapshot,
            proposal: metadata,
            visibility: 'private',
            origin: 'user',
          })
          .returning()

        if (input.proposalMode === 'explainable') {
          const aiProposal = await insertAiProposal(tx, {
            ownerId: ctx.auth.user.id,
            scope: 'planning',
            actionType: 'prepare_today_plan',
            targetType: 'plan',
            targetId: row.id,
            targetRevision: row.revision,
            targetLabel: project.name,
            affectedObjects: [
              { type: 'plan', id: row.id, label: `Today plan for ${input.date}` },
              { type: 'project', id: project.id, label: project.name },
            ],
            recommendation: metadata.recommendation,
            reason: metadata.reason,
            evidence: metadata.evidence.map((item) => `${item.label}: ${item.value} — ${item.detail}`).join('\n'),
            effect: metadata.effect,
            reversal: metadata.reversalPath,
            diff: { overrideSummary: metadata.overrideSummary },
            inputFingerprint: metadata.inputFingerprint,
          })
          await insertAiAuditEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'automated_use',
            scope: 'planning',
            proposalId: aiProposal.id,
            targetType: 'plan',
            targetId: row.id,
            summary: `Prepared a planning suggestion for ${project.name}.`,
          })
          await insertAiAuditEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'proposal_presented',
            scope: 'planning',
            proposalId: aiProposal.id,
            targetType: 'plan',
            targetId: row.id,
            summary: `Presented a planning suggestion for ${project.name}.`,
          })
        }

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
    .input(z.object({ planId: z.string(), expectedRevision: z.number().int().positive() }))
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
      if (plan.revision !== input.expectedRevision) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'The proposal changed. Recalculate before accepting.',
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
      const acceptedBasis = plan.proposal?.basedOn ?? null
      if (acceptedBasis) {
        const currentAccepted = await db.query.plans.findFirst({
          where: (row, { eq, and: all, isNull }) =>
            all(
              eq(row.ownerId, ctx.auth.user.id),
              eq(row.date, plan.date),
              eq(row.status, 'accepted'),
              isNull(row.deletedAt),
            ),
          columns: { id: true, revision: true },
        })
        const currentFingerprint = currentAccepted
          ? (
              await planProposalFingerprint({
                ownerId: ctx.auth.user.id,
                acceptedPlan: currentAccepted,
                capacity: plan.capacity,
                mainProjectId: plan.mainProjectId,
                currentTaskText: plan.currentTaskText,
                schedule: plan.schedule ?? null,
                overrideSummary:
                  plan.proposal?.overrideSummary ?? EMPTY_OVERRIDE_SUMMARY,
              })
            ).fingerprint
          : null
        if (
          proposalIsStale({
            proposalBasedOn: acceptedBasis,
            acceptedPlan:
              currentAccepted && currentFingerprint
                ? {
                    id: currentAccepted.id,
                    revision: currentAccepted.revision,
                    inputFingerprint: currentFingerprint,
                  }
                : null,
          })
        ) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Inputs changed. Recalculate this proposal before accepting.',
          })
        }
      }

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
          .set({
            status: 'accepted',
            revision: plan.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(plans.id, plan.id))
          .returning()
        const aiProposal = await tx.query.aiProposals.findFirst({
          where: (proposalRow, { and, eq }) =>
            and(
              eq(proposalRow.ownerId, ctx.auth.user.id),
              eq(proposalRow.targetType, 'plan'),
              eq(proposalRow.targetId, plan.id),
              eq(proposalRow.status, 'presented'),
            ),
        })
        if (aiProposal) {
          const [updatedProposal] = await tx
            .update(aiProposals)
            .set({ status: 'accepted', revision: aiProposal.revision + 1, targetRevision: row.revision, decidedAt: new Date(), updatedAt: new Date() })
            .where(eq(aiProposals.id, aiProposal.id))
            .returning()
          if (updatedProposal) {
            await insertAiAuditEvent(tx, {
              ownerId: ctx.auth.user.id,
              eventType: 'proposal_accepted',
              scope: aiProposal.scope,
              proposalId: aiProposal.id,
              targetType: aiProposal.targetType,
              targetId: aiProposal.targetId,
              summary: `Accepted the planning suggestion for ${aiProposal.targetLabel}.`,
            })
          }
        }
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

      await db.transaction(async (tx) => {
        const aiProposal = await tx.query.aiProposals.findFirst({
          where: (proposalRow, { and, eq }) =>
            and(
              eq(proposalRow.ownerId, ctx.auth.user.id),
              eq(proposalRow.targetType, 'plan'),
              eq(proposalRow.targetId, plan.id),
              eq(proposalRow.status, 'presented'),
            ),
        })
        if (aiProposal) {
          await tx
            .update(aiProposals)
            .set({ status: 'rejected', revision: aiProposal.revision + 1, decidedAt: new Date(), updatedAt: new Date() })
            .where(eq(aiProposals.id, aiProposal.id))
          await insertAiAuditEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'proposal_rejected',
            scope: aiProposal.scope,
            proposalId: aiProposal.id,
            targetType: aiProposal.targetType,
            targetId: aiProposal.targetId,
            summary: `Rejected the planning suggestion for ${aiProposal.targetLabel}. No plan was changed.`,
          })
        }
        await tx.delete(plans).where(eq(plans.id, plan.id))
      })
      return { ok: true }
    }),

  undoLastAcceptedPlan: protectedProcedure
    .input(
      z.object({
        date: LOCAL_DATE,
        acceptedPlanId: z.string(),
        expectedRevision: z.number().int().positive(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      const current = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.acceptedPlanId),
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.date, input.date),
            eq(row.status, 'accepted'),
            isNull(row.deletedAt),
          ),
      })
      if (!current) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That accepted plan could not be found.',
        })
      }
      if (current.revision !== input.expectedRevision) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'The accepted plan changed. Reload before undoing.',
        })
      }

      const previous = await db.query.plans.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.ownerId, ctx.auth.user.id),
            eq(row.date, input.date),
            eq(row.status, 'superseded'),
            isNull(row.deletedAt),
          ),
        orderBy: (row, { desc }) => [desc(row.updatedAt), desc(row.createdAt), desc(row.id)],
      })
      if (!previous) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'There is no accepted change to undo.',
        })
      }

      const restored = await db.transaction(async (tx) => {
        await tx
          .update(plans)
          .set({ status: 'superseded', updatedAt: new Date() })
          .where(eq(plans.id, current.id))
        const [row] = await tx
          .update(plans)
          .set({
            status: 'accepted',
            revision: previous.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(plans.id, previous.id))
          .returning()
        const aiProposal = await tx.query.aiProposals.findFirst({
          where: (proposalRow, { and, eq }) =>
            and(
              eq(proposalRow.ownerId, ctx.auth.user.id),
              eq(proposalRow.targetType, 'plan'),
              eq(proposalRow.targetId, current.id),
              eq(proposalRow.status, 'accepted'),
            ),
        })
        if (aiProposal) {
          await tx
            .update(aiProposals)
            .set({ status: 'reversed', revision: aiProposal.revision + 1, reversedAt: new Date(), updatedAt: new Date() })
            .where(eq(aiProposals.id, aiProposal.id))
          await insertAiAuditEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'proposal_reversed',
            scope: aiProposal.scope,
            proposalId: aiProposal.id,
            targetType: aiProposal.targetType,
            targetId: aiProposal.targetId,
            summary: `Reversed accepted planning change for ${current.date}. The prior plan was restored.`,
          })
        }
        return row
      })

      return planView(restored, await outcomeContext(restored.mainProjectId))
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
        .set({ schedule, revision: plan.revision + 1, updatedAt: new Date() })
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
        .set({ schedule, revision: plan.revision + 1, updatedAt: new Date() })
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
          excludeScheduleItemIds: z.array(z.string()).optional(),
          protectedScheduleItemIds: z.array(z.string()).optional(),
          orderedScheduleItemIds: z.array(z.string()).optional(),
        }),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<TodayPlanView> => {
      if (!(await isAiScopeEnabled(ctx.auth.user.id, 'planning'))) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message:
            'Planning suggestions are disabled. Re-enable this scope before asking Trekie to prepare a revised plan.',
        })
      }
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
      const proposalSchedule = applyScheduleOverrides(acceptedPlan.schedule ?? null, {
        excludeScheduleItemIds: input.overrides.excludeScheduleItemIds,
        protectedScheduleItemIds: input.overrides.protectedScheduleItemIds,
        orderedScheduleItemIds: input.overrides.orderedScheduleItemIds,
      })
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
      const summary = overrideSummary({
        acceptedSchedule: acceptedPlan.schedule ?? null,
        proposalSchedule,
        reducedTaskText: input.overrides.reducedTaskText,
        replacementOutcomeName:
          project.id === acceptedPlan.mainProjectId ? null : project.name,
        protectedScheduleItemIds: input.overrides.protectedScheduleItemIds,
        excludeScheduleItemIds: input.overrides.excludeScheduleItemIds,
        orderedScheduleItemIds: input.overrides.orderedScheduleItemIds,
      })
      const fingerprint = await planProposalFingerprint({
        ownerId: ctx.auth.user.id,
        acceptedPlan: {
          id: acceptedPlan.id,
          revision: acceptedPlan.revision,
        },
        capacity: newCapacity,
        mainProjectId: project.id,
        currentTaskText,
        schedule: proposalSchedule,
        overrideSummary: summary,
      })
      const metadata = await proposalMetadata({
        ownerId: ctx.auth.user.id,
        capacity: newCapacity as Capacity,
        projectId: project.id,
        projectName: project.name,
        currentTaskText,
        eligibleOutcomes: fingerprint.eligibleOutcomes,
        schedule: proposalSchedule,
        overrideSummary: summary,
        basedOn: {
          acceptedPlanId: acceptedPlan.id,
          acceptedPlanRevision: acceptedPlan.revision,
          inputFingerprint: fingerprint.fingerprint,
        },
        projectHealth: fingerprint.projectHealth,
        mode: 'explainable',
        inputFingerprint: fingerprint.fingerprint,
      })

      // Create (or replace) the proposal. Proposals are transient: the newest
      // one wins, never the accepted plan.
      const created = await db.transaction(async (tx) => {
        const previousProposedPlans = await tx.query.plans.findMany({
          where: (row, { and, eq }) =>
            and(eq(row.ownerId, ctx.auth.user.id), eq(row.date, input.date), eq(row.status, 'proposed')),
          columns: { id: true },
        })
        for (const previousPlan of previousProposedPlans) {
          const previousProposal = await tx.query.aiProposals.findFirst({
            where: (row, { and, eq }) =>
              and(
                eq(row.ownerId, ctx.auth.user.id),
                eq(row.targetType, 'plan'),
                eq(row.targetId, previousPlan.id),
                eq(row.status, 'presented'),
              ),
          })
          if (previousProposal) {
            await tx
              .update(aiProposals)
              .set({ status: 'expired', revision: previousProposal.revision + 1, decidedAt: new Date(), updatedAt: new Date() })
              .where(eq(aiProposals.id, previousProposal.id))
            await insertAiAuditEvent(tx, {
              ownerId: ctx.auth.user.id,
              eventType: 'proposal_expired',
              scope: previousProposal.scope,
              proposalId: previousProposal.id,
              targetType: previousProposal.targetType,
              targetId: previousProposal.targetId,
              summary: 'An older planning suggestion expired when a newer suggestion was prepared.',
            })
          }
        }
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
            schedule: proposalSchedule,
            proposal: metadata,
            visibility: 'private',
            origin: 'ai_draft',
          })
          .returning()

        const aiProposal = await insertAiProposal(tx, {
          ownerId: ctx.auth.user.id,
          scope: 'planning',
          actionType: 'revise_today_plan',
          targetType: 'plan',
          targetId: row.id,
          targetRevision: row.revision,
          targetLabel: project.name,
          affectedObjects: [
            { type: 'plan', id: row.id, label: `Revised Today plan for ${input.date}` },
            { type: 'plan', id: acceptedPlan.id, label: 'Previously accepted Today plan' },
            { type: 'project', id: project.id, label: project.name },
          ],
          recommendation: metadata.recommendation,
          reason: metadata.reason,
          evidence: metadata.evidence.map((item) => `${item.label}: ${item.value} — ${item.detail}`).join('\n'),
          effect: metadata.effect,
          reversal: metadata.reversalPath,
          diff: { overrideSummary: metadata.overrideSummary, trigger: input.trigger },
          inputFingerprint: metadata.inputFingerprint,
        })
        await insertAiAuditEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'automated_use',
          scope: 'planning',
          proposalId: aiProposal.id,
          targetType: 'plan',
          targetId: row.id,
          summary: `Prepared a revised planning suggestion for ${project.name}.`,
        })
        await insertAiAuditEvent(tx, {
          ownerId: ctx.auth.user.id,
          eventType: 'proposal_presented',
          scope: 'planning',
          proposalId: aiProposal.id,
          targetType: 'plan',
          targetId: row.id,
          summary: `Presented a revised planning suggestion for ${project.name}.`,
        })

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
            ? planView(
                proposed,
                await outcomeContext(proposed.mainProjectId),
                await proposalStaleForView({
                  ownerId: ctx.auth.user.id,
                  plan: proposed,
                }),
              )
            : null,
        }
      },
    ),
})
