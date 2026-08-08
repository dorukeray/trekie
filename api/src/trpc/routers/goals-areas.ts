import { TRPCError } from '@trpc/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { areas, goals, projects } from '../../db/schema.ts'
import {
  AREA_STATUSES,
  GOAL_STATUSES,
  validateAreaDraft,
  validateGoalDraft,
} from '../../domain/goals-areas.ts'
import { loadHierarchyContext } from '../goals-areas-data.ts'
import { protectedProcedure, t } from '../procedures.ts'

const createAreaInput = z.object({ name: z.string(), description: z.string().optional() })
const createGoalInput = z.object({
  desiredResult: z.string(),
  reason: z.string(),
  timeHorizon: z.string(),
  successCriteria: z.string(),
  status: z.enum(GOAL_STATUSES),
  areaId: z.string().nullable().optional(),
})
const areaStatusInput = z.object({
  areaId: z.string(),
  status: z.enum(AREA_STATUSES),
  expectedAreaRevision: z.number().int().positive(),
})
const goalStatusInput = z.object({
  goalId: z.string(),
  status: z.enum(GOAL_STATUSES),
  expectedGoalRevision: z.number().int().positive(),
})
const projectHierarchyInput = z.object({
  projectId: z.string(),
  goalId: z.string().nullable(),
  areaId: z.string().nullable(),
  expectedProjectRevision: z.number().int().positive(),
})

function firstError(errors: Record<string, string | undefined>, fallback: string): string {
  return Object.values(errors).find((message) => message !== undefined) ?? fallback
}

export const goalsAreasRouter = t.router({
  listAreas: protectedProcedure.query(async ({ ctx }) => (await loadHierarchyContext(ctx.auth.user.id)).areas),

  listGoals: protectedProcedure.query(async ({ ctx }) => (await loadHierarchyContext(ctx.auth.user.id)).goals),

  getArea: protectedProcedure.input(z.string()).query(async ({ ctx, input }) => {
    const context = await loadHierarchyContext(ctx.auth.user.id)
    return context.areas.find((area) => area.id === input) ?? null
  }),

  getGoal: protectedProcedure.input(z.string()).query(async ({ ctx, input }) => {
    const context = await loadHierarchyContext(ctx.auth.user.id)
    return context.goals.find((goal) => goal.id === input) ?? null
  }),

  createArea: protectedProcedure.input(createAreaInput).mutation(async ({ ctx, input }) => {
    const validation = validateAreaDraft({ name: input.name, description: input.description ?? '' })
    if (!validation.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: firstError(validation.errors, 'Complete the Area before saving it.') })
    const [created] = await db.insert(areas).values({ ownerId: ctx.auth.user.id, name: validation.draft.name, description: validation.draft.description || null }).returning({ id: areas.id })
    if (!created) throw new TRPCError({ code: 'CONFLICT', message: 'The Area could not be saved. Try again.' })
    return { ok: true, areaId: created.id }
  }),

  createGoal: protectedProcedure.input(createGoalInput).mutation(async ({ ctx, input }) => {
    const validation = validateGoalDraft(input)
    if (!validation.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: firstError(validation.errors, 'Complete the Goal before saving it.') })
    const areaId = input.areaId ?? null
    if (areaId) {
      const area = await db.query.areas.findFirst({ where: (row, { and: all, eq, isNull }) => all(eq(row.id, areaId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) })
      if (!area) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Area is unavailable. Reload before linking it.' })
    }
    const [created] = await db.insert(goals).values({ ownerId: ctx.auth.user.id, desiredResult: validation.draft.desiredResult, reason: validation.draft.reason, timeHorizon: validation.draft.timeHorizon, successCriteria: validation.draft.successCriteria, status: validation.draft.status, areaId }).returning({ id: goals.id })
    if (!created) throw new TRPCError({ code: 'CONFLICT', message: 'The Goal could not be saved. Try again.' })
    return { ok: true, goalId: created.id }
  }),

  setAreaStatus: protectedProcedure.input(areaStatusInput).mutation(async ({ ctx, input }) => {
    const area = await db.query.areas.findFirst({ where: (row, { and: all, eq, isNull }) => all(eq(row.id, input.areaId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) })
    if (!area) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Area could not be found.' })
    if (area.revision !== input.expectedAreaRevision) throw new TRPCError({ code: 'CONFLICT', message: 'This Area changed. Reload before updating it.' })
    const now = new Date()
    const [updated] = await db.update(areas).set({ status: input.status, archivedAt: input.status === 'archived' ? now : null, revision: area.revision + 1, updatedAt: now }).where(and(eq(areas.id, area.id), eq(areas.revision, input.expectedAreaRevision))).returning({ revision: areas.revision })
    if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'This Area changed. Reload before updating it.' })
    return { ok: true, revision: updated.revision }
  }),

  setGoalStatus: protectedProcedure.input(goalStatusInput).mutation(async ({ ctx, input }) => {
    const goal = await db.query.goals.findFirst({ where: (row, { and: all, eq, isNull }) => all(eq(row.id, input.goalId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) })
    if (!goal) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Goal could not be found.' })
    if (goal.revision !== input.expectedGoalRevision) throw new TRPCError({ code: 'CONFLICT', message: 'This Goal changed. Reload before updating it.' })
    const now = new Date()
    const [updated] = await db.update(goals).set({ status: input.status, revision: goal.revision + 1, updatedAt: now }).where(and(eq(goals.id, goal.id), eq(goals.revision, input.expectedGoalRevision))).returning({ revision: goals.revision })
    if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'This Goal changed. Reload before updating it.' })
    return { ok: true, revision: updated.revision }
  }),

  setProjectHierarchy: protectedProcedure.input(projectHierarchyInput).mutation(async ({ ctx, input }) => {
    const project = await db.query.projects.findFirst({ where: (row, { and: all, eq, isNull }) => all(eq(row.id, input.projectId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) })
    if (!project) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Project could not be found.' })
    if (project.revision !== input.expectedProjectRevision) throw new TRPCError({ code: 'CONFLICT', message: 'This Project changed. Reload before linking it.' })
    const goalId = input.goalId
    const areaId = input.areaId
    const [goal, area] = await Promise.all([
      goalId ? db.query.goals.findFirst({ where: (row, { and: all, eq, isNull }) => all(eq(row.id, goalId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) }) : Promise.resolve(null),
      areaId ? db.query.areas.findFirst({ where: (row, { and: all, eq, isNull }) => all(eq(row.id, areaId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) }) : Promise.resolve(null),
    ])
    if (goalId && !goal) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Goal is unavailable. Reload before linking it.' })
    if (areaId && !area) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Area is unavailable. Reload before linking it.' })
    const now = new Date()
    const [updated] = await db.update(projects).set({ goalId, areaId, revision: project.revision + 1, updatedAt: now }).where(and(eq(projects.id, project.id), eq(projects.revision, input.expectedProjectRevision))).returning({ revision: projects.revision })
    if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'This Project changed. Reload before linking it.' })
    return { ok: true, revision: updated.revision }
  }),
})
