import { TRPCError } from '@trpc/server'
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  dependencies,
  dependencyAffectedTasks,
  dependencyUnblockProposals,
  projectActivity,
  tasks,
} from '../../db/schema.ts'
import {
  buildUnblockProposals,
  cancelDependencyRules,
  decideUnblockProposalRules,
  reopenDependencyRules,
  reopenReappliesStatusRules,
  resolveDependencyRules,
  validateDependencyDraft,
} from '../../domain/dependencies.ts'
import { protectedProcedure, t } from '../procedures.ts'
import {
  projectSharingFields,
  requireProjectAccess,
  sharedProjectIdFor,
} from '../shared-project-access.ts'

export type DependencyResult = { ok: true; dependencyId: string }

export type AffectedTaskView = {
  taskId: string
  action: string
  status: string
}

export type UnblockProposalView = {
  id: string
  taskId: string
  action: string
  fromStatus: string
  toStatus: string
  reason: string
  effect: string
  reversal: string
  status: string
}

export type DependencyView = {
  id: string
  projectId: string
  whatIsRequired: string
  ownerOrSource: string | null
  followUp: string | null
  alternativeWork: string | null
  affectedTaskStatus: string
  status: string
  createdAt: string
  affectedTasks: AffectedTaskView[]
  unblockProposals: UnblockProposalView[]
}

/** Loads the affected Task rows of one Dependency, newest first. */
async function loadAffectedTasks(dependencyId: string): Promise<AffectedTaskView[]> {
  const rows = await db
    .select({
      taskId: tasks.id,
      action: tasks.action,
      status: tasks.status,
    })
    .from(dependencyAffectedTasks)
    .innerJoin(tasks, eq(tasks.id, dependencyAffectedTasks.taskId))
    .where(eq(dependencyAffectedTasks.dependencyId, dependencyId))
    .orderBy(desc(dependencyAffectedTasks.createdAt), desc(dependencyAffectedTasks.id))

  return rows.map((row) => ({
    taskId: row.taskId,
    action: row.action,
    status: row.status,
  }))
}

/** Loads the still-visible unblock proposals of one Dependency. */
async function loadUnblockProposals(
  dependencyId: string,
): Promise<UnblockProposalView[]> {
  const rows = await db
    .select({
      id: dependencyUnblockProposals.id,
      taskId: dependencyUnblockProposals.taskId,
      action: tasks.action,
      fromStatus: dependencyUnblockProposals.fromStatus,
      toStatus: dependencyUnblockProposals.toStatus,
      reason: dependencyUnblockProposals.reason,
      effect: dependencyUnblockProposals.effect,
      reversal: dependencyUnblockProposals.reversal,
      status: dependencyUnblockProposals.status,
    })
    .from(dependencyUnblockProposals)
    .innerJoin(tasks, eq(tasks.id, dependencyUnblockProposals.taskId))
    .where(eq(dependencyUnblockProposals.dependencyId, dependencyId))
    .orderBy(desc(dependencyUnblockProposals.createdAt), desc(dependencyUnblockProposals.id))

  return rows.map((row) => ({
    id: row.id,
    taskId: row.taskId,
    action: row.action,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    reason: row.reason,
    effect: row.effect,
    reversal: row.reversal,
    status: row.status,
  }))
}

function toDependencyView(
  row: typeof dependencies.$inferSelect,
  affectedTasks: AffectedTaskView[],
  unblockProposals: UnblockProposalView[],
): DependencyView {
  return {
    id: row.id,
    projectId: row.projectId,
    whatIsRequired: row.whatIsRequired,
    ownerOrSource: row.ownerOrSource,
    followUp: row.followUp,
    alternativeWork: row.alternativeWork,
    affectedTaskStatus: row.affectedTaskStatus,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    affectedTasks,
    unblockProposals,
  }
}

/** Loads one Dependency in a Project the caller may use, or throws. */
async function loadAccessibleDependency(
  dependencyId: string,
  actorId: string,
): Promise<typeof dependencies.$inferSelect> {
  const dependency = await db.query.dependencies.findFirst({
    where: (row, { eq, and: all, isNull: none }) =>
      all(
        eq(row.id, dependencyId),
        none(row.deletedAt),
      ),
  })
  if (!dependency) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Dependency could not be found.',
    })
  }
  const access = await requireProjectAccess(dependency.projectId, actorId)
  if (
    access.role === 'member' &&
    (dependency.visibility !== 'shared' ||
      dependency.sharedProjectId !== sharedProjectIdFor(access.project))
  ) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Dependency is not part of the shared Project.',
    })
  }
  return dependency
}

export const dependenciesRouter = t.router({
  /**
   * Records an Open Dependency (M05 §4.17): the required item, the affected
   * Tasks, and — when present — owner or source, follow-up, and available
   * alternative work. Affected Tasks are honestly marked Blocked or Waiting
   * (never silently); executable alternatives stay visible (US-30).
   */
  createDependency: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        whatIsRequired: z.string(),
        ownerOrSource: z.string().optional(),
        followUp: z.string().optional(),
        alternativeWork: z.string().optional(),
        affectedTaskStatus: z.string(),
        affectedTaskIds: z.array(z.string()),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<DependencyResult> => {
      const validation = validateDependencyDraft({
        whatIsRequired: input.whatIsRequired,
        ownerOrSource: input.ownerOrSource,
        followUp: input.followUp,
        alternativeWork: input.alternativeWork,
        affectedTaskStatus: input.affectedTaskStatus,
        affectedTaskIds: input.affectedTaskIds,
      })
      if (!validation.ok) {
        const message =
          validation.errors.whatIsRequired ??
          validation.errors.affectedTaskStatus ??
          validation.errors.affectedTaskIds
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      // Affected Tasks must exist, be owned by the caller, and belong to the
      // same Project — the Dependency must never reach outside the slice.
      const affectedRows = await db
        .select()
        .from(tasks)
        .where(
          and(
            inArray(tasks.id, validation.draft.affectedTaskIds),
            eq(tasks.projectId, project.id),
            isNull(tasks.deletedAt),
            access.role === 'member'
              ? and(
                  eq(tasks.visibility, 'shared'),
                  eq(tasks.sharedProjectId, sharedProjectIdFor(project)),
                )
              : or(
                  eq(tasks.ownerId, ctx.auth.user.id),
                  and(
                    eq(tasks.visibility, 'shared'),
                    eq(tasks.sharedProjectId, sharedProjectIdFor(project)),
                  ),
                ),
          ),
        )
      if (affectedRows.length !== validation.draft.affectedTaskIds.length) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Every affected Task must belong to this Project.',
        })
      }

      const created = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(dependencies)
          .values({
            ownerId: ctx.auth.user.id,
            ...projectSharingFields(project),
            projectId: project.id,
            whatIsRequired: validation.draft.whatIsRequired,
            ownerOrSource: validation.draft.ownerOrSource,
            followUp: validation.draft.followUp,
            alternativeWork: validation.draft.alternativeWork,
            affectedTaskStatus: validation.draft.affectedTaskStatus,
            status: 'open',
          })
          .returning()

        await tx.insert(dependencyAffectedTasks).values(
          affectedRows.map((task) => ({
            dependencyId: inserted.id,
            taskId: task.id,
          })),
        )

        // Honest marking (M05 §4.17): the open Dependency makes the affected
        // Tasks Blocked or Waiting — explicitly, as the user just recorded it.
        await tx
          .update(tasks)
          .set({
            status: validation.draft.affectedTaskStatus,
            revision: sql`${tasks.revision} + 1`,
            updatedAt: new Date(),
          })
          .where(
            inArray(
              tasks.id,
              affectedRows.map((task) => task.id),
            ),
          )

        return inserted
      })

      await db.insert(projectActivity).values({
        ownerId: ctx.auth.user.id,
        projectId: project.id,
        type: 'status_change',
        description: `Dependency recorded: ${validation.draft.whatIsRequired}`,
      })

      return { ok: true, dependencyId: created.id }
    }),

  /** All Dependencies of one Project, newest first (M05 §4.17). */
  listProjectDependencies: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<DependencyView[]> => {
      const access = await requireProjectAccess(input, ctx.auth.user.id)
      const rows = await db
        .select()
        .from(dependencies)
        .where(
          and(
            eq(dependencies.projectId, input),
            isNull(dependencies.deletedAt),
            access.role === 'member'
              ? and(
                  eq(dependencies.visibility, 'shared'),
                  eq(dependencies.sharedProjectId, sharedProjectIdFor(access.project)),
                )
              : or(
                  eq(dependencies.ownerId, ctx.auth.user.id),
                  and(
                    eq(dependencies.visibility, 'shared'),
                    eq(dependencies.sharedProjectId, sharedProjectIdFor(access.project)),
                  ),
                ),
          ),
        )
        .orderBy(desc(dependencies.createdAt), desc(dependencies.id))

      return Promise.all(
        rows.map(async (row) => {
          const affectedTasks = await loadAffectedTasks(row.id)
          const unblockProposals = await loadUnblockProposals(row.id)
          return toDependencyView(row, affectedTasks, unblockProposals)
        }),
      )
    }),

  /**
   * Resolves an Open Dependency (PROJECT-10): the Dependency moves to
   * Resolved and affected Tasks are PROPOSED for unblocking — their status
   * is never changed silently. The user decides each proposal explicitly.
   */
  resolveDependency: protectedProcedure
    .input(z.object({ dependencyId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<DependencyResult> => {
      const dependency = await loadAccessibleDependency(input.dependencyId, ctx.auth.user.id)

      const check = resolveDependencyRules({ dependencyStatus: dependency.status })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const affectedTasks = await loadAffectedTasks(dependency.id)
      const proposals = buildUnblockProposals({
        whatIsRequired: dependency.whatIsRequired,
        affectedTasks,
      })

      await db.transaction(async (tx) => {
        await tx
          .update(dependencies)
          .set({
            status: 'resolved',
            revision: dependency.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(dependencies.id, dependency.id))

        if (proposals.length > 0) {
          await tx.insert(dependencyUnblockProposals).values(
            proposals.map((proposal) => ({
              dependencyId: dependency.id,
              taskId: proposal.taskId,
              fromStatus: proposal.fromStatus,
              toStatus: proposal.toStatus,
              reason: proposal.reason,
              effect: proposal.effect,
              reversal: proposal.reversal,
              status: 'proposed' as const,
            })),
          )
        }
      })

      await db.insert(projectActivity).values({
        ownerId: ctx.auth.user.id,
        projectId: dependency.projectId,
        type: 'status_change',
        description: `Dependency resolved: ${dependency.whatIsRequired}`,
      })

      return { ok: true, dependencyId: dependency.id }
    }),

  /**
   * Accepts or rejects one unblock proposal (PROJECT-10). Accepting moves the
   * Task to ready and records the decision; rejecting leaves the Task exactly
   * where it is. Both keep the proposal as durable history.
   */
  decideUnblockProposal: protectedProcedure
    .input(z.object({ proposalId: z.string(), accept: z.boolean() }))
    .mutation(
      async ({
        ctx,
        input,
      }): Promise<{ ok: true; taskId: string; taskStatus: string }> => {
        const [proposal] = await db
          .select({
            id: dependencyUnblockProposals.id,
            dependencyId: dependencyUnblockProposals.dependencyId,
            taskId: dependencyUnblockProposals.taskId,
            projectId: dependencies.projectId,
            fromStatus: dependencyUnblockProposals.fromStatus,
            toStatus: dependencyUnblockProposals.toStatus,
            status: dependencyUnblockProposals.status,
          })
          .from(dependencyUnblockProposals)
          .innerJoin(
            dependencies,
            eq(dependencies.id, dependencyUnblockProposals.dependencyId),
          )
          .where(
            and(
              eq(dependencyUnblockProposals.id, input.proposalId),
              isNull(dependencies.deletedAt),
            ),
          )
          .limit(1)
        if (!proposal) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'That proposal could not be found.',
          })
        }

        const access = await requireProjectAccess(proposal.projectId, ctx.auth.user.id)

        const check = decideUnblockProposalRules({ proposalStatus: proposal.status })
        if (!check.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
        }

        if (input.accept) {
          const task = await db.query.tasks.findFirst({
            where: (row, { eq, and: all, isNull: none }) =>
              all(
                eq(row.id, proposal.taskId),
                none(row.deletedAt),
                access.role === 'member'
                  ? and(
                      eq(row.visibility, 'shared'),
                      eq(row.sharedProjectId, sharedProjectIdFor(access.project)),
                    )
                  : or(
                      eq(row.ownerId, ctx.auth.user.id),
                      and(
                        eq(row.visibility, 'shared'),
                        eq(row.sharedProjectId, sharedProjectIdFor(access.project)),
                      ),
                    ),
              ),
          })
          if (!task) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: 'That Task could not be found.',
            })
          }

          await db.transaction(async (tx) => {
            await tx
              .update(dependencyUnblockProposals)
              .set({
                status: 'accepted',
                decidedAt: new Date(),
              })
              .where(eq(dependencyUnblockProposals.id, proposal.id))

            await tx
              .update(tasks)
              .set({
                status: proposal.toStatus,
                revision: task.revision + 1,
                updatedAt: new Date(),
              })
              .where(eq(tasks.id, task.id))
          })

          await db.insert(projectActivity).values({
            ownerId: ctx.auth.user.id,
            projectId: proposal.projectId,
            type: 'status_change',
            description: 'Unblock proposal accepted for shared Task.',
          })
          return { ok: true, taskId: task.id, taskStatus: proposal.toStatus }
        }

        await db
          .update(dependencyUnblockProposals)
          .set({
            status: 'rejected',
            decidedAt: new Date(),
          })
          .where(eq(dependencyUnblockProposals.id, proposal.id))

        const task = await db.query.tasks.findFirst({
          where: (row, { eq }) => eq(row.id, proposal.taskId),
        })
        await db.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: proposal.projectId,
          type: 'status_change',
          description: 'Unblock proposal rejected; Task status unchanged.',
        })
        return {
          ok: true,
          taskId: proposal.taskId,
          taskStatus: task?.status ?? '',
        }
      },
    ),

  /**
   * Cancels an Open Dependency. The record and its affected relationships
   * are preserved (M06 §5.2); affected Tasks keep their honest status until
   * the user decides differently.
   */
  cancelDependency: protectedProcedure
    .input(z.object({ dependencyId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<DependencyResult> => {
      const dependency = await loadAccessibleDependency(input.dependencyId, ctx.auth.user.id)

      const check = cancelDependencyRules({ dependencyStatus: dependency.status })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      await db
        .update(dependencies)
        .set({
          status: 'cancelled',
          revision: dependency.revision + 1,
          updatedAt: new Date(),
        })
        .where(eq(dependencies.id, dependency.id))

      await db.insert(projectActivity).values({
        ownerId: ctx.auth.user.id,
        projectId: dependency.projectId,
        type: 'status_change',
        description: `Dependency cancelled: ${dependency.whatIsRequired}`,
      })

      return { ok: true, dependencyId: dependency.id }
    }),

  /**
   * Reopens a Cancelled Dependency. The affected relationships are preserved;
   * executable affected Tasks are honestly re-marked Blocked or Waiting
   * (never completed or cancelled Tasks).
   */
  reopenDependency: protectedProcedure
    .input(z.object({ dependencyId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<DependencyResult> => {
      const dependency = await loadAccessibleDependency(input.dependencyId, ctx.auth.user.id)

      const check = reopenDependencyRules({ dependencyStatus: dependency.status })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const affectedTasks = await loadAffectedTasks(dependency.id)
      const reapply = reopenReappliesStatusRules({
        affectedTaskStatus: dependency.affectedTaskStatus,
        affectedTasks,
      })
      const access = await requireProjectAccess(dependency.projectId, ctx.auth.user.id)

      await db.transaction(async (tx) => {
        await tx
          .update(dependencies)
          .set({
            status: 'open',
            revision: dependency.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(dependencies.id, dependency.id))

        if (reapply.taskIds.length > 0) {
          const tasksToMark = await tx
            .select()
            .from(tasks)
            .where(
              and(
                inArray(tasks.id, reapply.taskIds),
                eq(tasks.projectId, dependency.projectId),
                isNull(tasks.deletedAt),
                access.role === 'member'
                  ? and(
                      eq(tasks.visibility, 'shared'),
                      eq(tasks.sharedProjectId, sharedProjectIdFor(access.project)),
                    )
                  : or(
                      eq(tasks.ownerId, ctx.auth.user.id),
                      and(
                        eq(tasks.visibility, 'shared'),
                        eq(tasks.sharedProjectId, sharedProjectIdFor(access.project)),
                      ),
                    ),
              ),
            )
          for (const task of tasksToMark) {
            await tx
              .update(tasks)
              .set({
                status: dependency.affectedTaskStatus,
                revision: task.revision + 1,
                updatedAt: new Date(),
              })
              .where(eq(tasks.id, task.id))
          }
        }
      })

      await db.insert(projectActivity).values({
        ownerId: ctx.auth.user.id,
        projectId: dependency.projectId,
        type: 'status_change',
        description: `Dependency reopened: ${dependency.whatIsRequired}`,
      })

      return { ok: true, dependencyId: dependency.id }
    }),
})
