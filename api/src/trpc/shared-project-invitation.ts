import { TRPCError } from '@trpc/server'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client.ts'
import { projectActivity, projectMemberships, projects } from '../db/schema.ts'
import { requireProjectOwner } from './shared-project-access.ts'
import { protectedProcedure } from './procedures.ts'
import { promoteProjectRecords } from './shared-project-records.ts'

export const sharedProjectInvitationProcedures = {
  inviteMember: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        memberEmail: z.string().email(),
        expectedProjectRevision: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const access = await requireProjectOwner(input.projectId, ctx.auth.user.id)
      const memberEmail = input.memberEmail.trim().toLowerCase()
      if (memberEmail === ctx.auth.user.email.toLowerCase()) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'You already own this Project.',
        })
      }

      const member = await db.query.user.findFirst({
        where: (row, { eq }) => eq(row.email, memberEmail),
      })
      if (!member) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Invite someone with an existing Trekie account.',
        })
      }

      const existing = await db.query.projectMemberships.findFirst({
        where: (row, { eq, and }) =>
          and(eq(row.projectId, access.project.id), eq(row.memberId, member.id)),
      })
      if (existing?.status === 'active' || existing?.status === 'invited') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That member already has an invitation for this Project.',
        })
      }

      const now = new Date()
      const result = await db.transaction(async (tx) => {
        const [updatedProject] = await tx
          .update(projects)
          .set({
            visibility: 'shared',
            sharedProjectId: access.project.id,
            revision: sql`${projects.revision} + 1`,
            updatedAt: now,
          })
          .where(
            and(
              eq(projects.id, access.project.id),
              eq(projects.ownerId, ctx.auth.user.id),
              isNull(projects.deletedAt),
              eq(
                projects.revision,
                input.expectedProjectRevision ?? access.project.revision,
              ),
            ),
          )
          .returning({ id: projects.id, revision: projects.revision })
        if (!updatedProject) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This Project changed. Reload before inviting a member.',
          })
        }

        const ownerMembership = await tx.query.projectMemberships.findFirst({
          where: (row, { eq, and }) =>
            and(
              eq(row.projectId, access.project.id),
              eq(row.memberId, ctx.auth.user.id),
            ),
        })
        if (!ownerMembership) {
          await tx.insert(projectMemberships).values({
            projectId: access.project.id,
            memberId: ctx.auth.user.id,
            role: 'owner',
            status: 'active',
            invitedBy: ctx.auth.user.id,
            invitationSource: 'owner_created',
            joinedAt: access.project.createdAt,
            invitedAt: access.project.createdAt,
          })
        }

        let membershipId: string
        if (existing) {
          const [updatedMembership] = await tx
            .update(projectMemberships)
            .set({
              role: 'member',
              status: 'invited',
              invitedBy: ctx.auth.user.id,
              invitationSource: 'project_owner',
              invitedAt: now,
              joinedAt: null,
              removedAt: null,
              revision: existing.revision + 1,
              updatedAt: now,
            })
            .where(
              and(
                eq(projectMemberships.id, existing.id),
                eq(projectMemberships.revision, existing.revision),
              ),
            )
            .returning({ id: projectMemberships.id })
          if (!updatedMembership) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: 'This membership changed. Reload before inviting again.',
            })
          }
          membershipId = updatedMembership.id
        } else {
          const [createdMembership] = await tx
            .insert(projectMemberships)
            .values({
              projectId: access.project.id,
              memberId: member.id,
              role: 'member',
              status: 'invited',
              invitedBy: ctx.auth.user.id,
              invitationSource: 'project_owner',
              invitedAt: now,
            })
            .returning({ id: projectMemberships.id })
          membershipId = createdMembership.id
        }

        await promoteProjectRecords(tx, access.project.id, access.project.id)
        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: access.project.id,
          type: 'membership_invited',
          description: `Invited ${member.email} to this shared Project.`,
          createdAt: now,
        })

        return { membershipId, projectRevision: updatedProject.revision }
      })

      return { ok: true, projectId: access.project.id, ...result }
    }),
}
