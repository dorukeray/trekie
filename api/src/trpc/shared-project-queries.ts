import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client.ts'
import { projectMemberships, projects, user } from '../db/schema.ts'
import { getProjectAccessState } from './shared-project-access.ts'
import { protectedProcedure } from './procedures.ts'
import { listProjectMembers } from './shared-project-records.ts'

export type PendingProjectInvitationView = {
  id: string
  projectId: string
  projectName: string
  invitedByName: string
  invitedByEmail: string
  invitedAt: string
  revision: number
}

export const sharedProjectQueryProcedures = {
  listPendingInvitations: protectedProcedure.query(
    async ({ ctx }): Promise<Array<PendingProjectInvitationView>> => {
      const rows = await db
        .select({
          id: projectMemberships.id,
          projectId: projects.id,
          projectName: projects.name,
          invitedByName: user.name,
          invitedByEmail: user.email,
          invitedAt: projectMemberships.invitedAt,
          revision: projectMemberships.revision,
        })
        .from(projectMemberships)
        .innerJoin(projects, eq(projects.id, projectMemberships.projectId))
        .innerJoin(user, eq(user.id, projectMemberships.invitedBy))
        .where(
          and(
            eq(projectMemberships.memberId, ctx.auth.user.id),
            eq(projectMemberships.status, 'invited'),
            eq(projects.visibility, 'shared'),
            isNull(projects.deletedAt),
          ),
        )
        .orderBy(desc(projectMemberships.invitedAt), desc(projectMemberships.id))

      return rows.map((row) => ({
        ...row,
        invitedAt: row.invitedAt.toISOString(),
      }))
    },
  ),

  getProjectAccessState: protectedProcedure
    .input(z.string())
    .query(({ ctx, input }) => getProjectAccessState(input, ctx.auth.user.id)),

  getProjectSharing: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }) => {
      const state = await getProjectAccessState(input, ctx.auth.user.id)
      if (state.state === 'not_found') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project could not be found.',
        })
      }

      if (state.state === 'pending' || state.state === 'revoked') {
        return {
          state: state.state,
          projectName: state.projectName,
          role: 'member' as const,
          members: [],
        }
      }

      const members = await listProjectMembers(input)
      return {
        state: state.state,
        projectName: state.projectName,
        role: state.state === 'owner' ? ('owner' as const) : ('member' as const),
        members,
      }
    }),
}
