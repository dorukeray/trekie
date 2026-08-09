import { TRPCError } from '@trpc/server'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client.ts'
import { projectActivity, projectMemberships, projects } from '../db/schema.ts'
import { transitionMembership } from '../domain/shared-project.ts'
import { requireProjectOwner } from './shared-project-access.ts'
import { protectedProcedure } from './procedures.ts'

export const sharedProjectMembershipProcedures = {
  acceptInvitation: protectedProcedure
    .input(
      z.object({
        membershipId: z.string(),
        expectedMembershipRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await db.query.projectMemberships.findFirst({
        where: (row, { eq, and }) =>
          and(
            eq(row.id, input.membershipId),
            eq(row.memberId, ctx.auth.user.id),
          ),
      })
      if (!membership) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That invitation is not available to this account.',
        })
      }
      const transition = transitionMembership(membership.status, 'accept')
      if (!transition.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: transition.message })
      }

      const now = new Date()
      const result = await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(projectMemberships)
          .set({
            status: 'active',
            joinedAt: now,
            removedAt: null,
            revision: membership.revision + 1,
            updatedAt: now,
          })
          .where(
            and(
              eq(projectMemberships.id, membership.id),
              eq(projectMemberships.memberId, ctx.auth.user.id),
              eq(projectMemberships.status, 'invited'),
              eq(
                projectMemberships.revision,
                input.expectedMembershipRevision ?? membership.revision,
              ),
            ),
          )
          .returning({ id: projectMemberships.id, projectId: projectMemberships.projectId })
        if (!updated) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This invitation changed. Reload before accepting it.',
          })
        }

        await tx
          .update(projects)
          .set({
            revision: sql`${projects.revision} + 1`,
            updatedAt: now,
          })
          .where(eq(projects.id, membership.projectId))
        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: membership.projectId,
          type: 'membership_accepted',
          description: 'A Project member accepted the invitation.',
          createdAt: now,
        })
        return updated
      })

      return { ok: true, projectId: result.projectId, membershipId: result.id }
    }),

  removeMember: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        memberId: z.string(),
        expectedMembershipRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const access = await requireProjectOwner(input.projectId, ctx.auth.user.id)
      const membership = await db.query.projectMemberships.findFirst({
        where: (row, { eq, and }) =>
          and(
            eq(row.projectId, access.project.id),
            eq(row.memberId, input.memberId),
            eq(row.role, 'member'),
          ),
      })
      if (!membership) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That member could not be found on this Project.',
        })
      }
      const transition = transitionMembership(membership.status, 'remove')
      if (!transition.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: transition.message })
      }

      const now = new Date()
      const removed = await db.transaction(async (tx) => {
        const [updatedMembership] = await tx
          .update(projectMemberships)
          .set({
            status: 'removed',
            removedAt: now,
            revision: membership.revision + 1,
            updatedAt: now,
          })
          .where(
            and(
              eq(projectMemberships.id, membership.id),
              eq(projectMemberships.status, 'active'),
              eq(
                projectMemberships.revision,
                input.expectedMembershipRevision ?? membership.revision,
              ),
            ),
          )
          .returning({ id: projectMemberships.id })
        if (!updatedMembership) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This membership changed. Reload before removing it.',
          })
        }

        await tx
          .update(projects)
          .set({
            revision: sql`${projects.revision} + 1`,
            updatedAt: now,
          })
          .where(eq(projects.id, access.project.id))
        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: access.project.id,
          type: 'membership_removed',
          description: 'A Project member was removed; historical activity remains.',
          createdAt: now,
        })
        return updatedMembership
      })

      return { ok: true, projectId: access.project.id, membershipId: removed.id }
    }),
}
