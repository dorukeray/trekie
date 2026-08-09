import { TRPCError } from '@trpc/server'
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { notes, projectMemberships, projects } from '../db/schema.ts'
import {
  canReadSharedProject,
  projectVisibilityAfterInvitation,
} from '../domain/shared-project.ts'

export type ProjectAccessRole = 'owner' | 'member'

export type ProjectAccess = {
  project: typeof projects.$inferSelect
  role: ProjectAccessRole
  membership: typeof projectMemberships.$inferSelect | null
}

export type ProjectAccessState =
  | Readonly<{ state: 'not_found' }>
  | Readonly<{ state: 'owner'; projectName: string }>
  | Readonly<{ state: 'pending'; projectName: string }>
  | Readonly<{ state: 'active'; projectName: string }>
  | Readonly<{ state: 'revoked'; projectName: string }>

/**
 * Returns an accepted Project scope. Owners are always allowed to read their
 * Project; other accounts must have an active membership and a shared Project
 * marker. Invited and removed rows deliberately return null.
 */
export async function loadProjectAccess(
  projectId: string,
  actorId: string,
): Promise<ProjectAccess | null> {
  const project = await db.query.projects.findFirst({
    where: (row, { eq, and, isNull }) =>
      and(eq(row.id, projectId), isNull(row.deletedAt)),
  })
  if (!project) return null

  if (project.ownerId === actorId) {
    return { project, role: 'owner', membership: null }
  }

  const membership = await db.query.projectMemberships.findFirst({
    where: (row, { eq, and }) =>
      and(
        eq(row.projectId, project.id),
        eq(row.memberId, actorId),
        eq(row.status, 'active'),
      ),
  })
  if (
    !membership ||
    !canReadSharedProject({
      actorId,
      ownerId: project.ownerId,
      projectVisibility: project.visibility,
      membershipStatus: membership.status,
    })
  ) {
    return null
  }

  return { project, role: 'member', membership }
}

/**
 * Returns a non-content access state for a Project URL. This lets the UI
 * explain pending and revoked invitations without exposing Project details to
 * an account that cannot read them.
 */
export async function getProjectAccessState(
  projectId: string,
  actorId: string,
): Promise<ProjectAccessState> {
  const project = await db.query.projects.findFirst({
    where: (row, { eq, isNull }) =>
      and(eq(row.id, projectId), isNull(row.deletedAt)),
    columns: { id: true, ownerId: true, name: true },
  })
  if (!project) return { state: 'not_found' }
  if (project.ownerId === actorId) {
    return { state: 'owner', projectName: project.name }
  }

  const membership = await db.query.projectMemberships.findFirst({
    where: (row, { eq, and }) =>
      and(eq(row.projectId, project.id), eq(row.memberId, actorId)),
    orderBy: (row, { desc }) => [desc(row.updatedAt), desc(row.id)],
  })
  if (!membership) return { state: 'not_found' }
  if (membership.status === 'invited') {
    return { state: 'pending', projectName: project.name }
  }
  if (membership.status === 'removed') {
    return { state: 'revoked', projectName: project.name }
  }
  return { state: 'active', projectName: project.name }
}

export async function requireProjectAccess(
  projectId: string,
  actorId: string,
): Promise<ProjectAccess> {
  const access = await loadProjectAccess(projectId, actorId)
  if (!access) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Project is not available to this account.',
    })
  }
  return access
}

export async function requireProjectOwner(
  projectId: string,
  actorId: string,
): Promise<ProjectAccess> {
  const access = await requireProjectAccess(projectId, actorId)
  if (access.role !== 'owner') {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'Only the Project owner can do that.',
    })
  }
  return access
}

export function projectSharingFields(
  project: Pick<typeof projects.$inferSelect, 'id' | 'visibility' | 'sharedProjectId'>,
): Readonly<{
  visibility: 'private' | 'shared'
  sharedProjectId: string | null
}> {
  if (project.visibility === 'shared') {
    return projectVisibilityAfterInvitation(project.sharedProjectId ?? project.id)
  }
  return { visibility: 'private', sharedProjectId: null }
}

export function sharedProjectIdFor(
  project: Pick<typeof projects.$inferSelect, 'id' | 'sharedProjectId'>,
): string {
  return project.sharedProjectId ?? project.id
}

export async function loadReadableSourceNoteIds(
  sourceNoteIds: readonly string[],
  actorId: string,
  project: Pick<
    typeof projects.$inferSelect,
    'visibility' | 'sharedProjectId' | 'id'
  >,
): Promise<ReadonlySet<string>> {
  if (sourceNoteIds.length === 0) return new Set<string>()

  const rows = await db
    .select({ id: notes.id })
    .from(notes)
    .where(
      and(
        inArray(notes.id, sourceNoteIds),
        isNull(notes.deletedAt),
        project.visibility === 'shared'
          ? or(
              eq(notes.ownerId, actorId),
              and(
                eq(notes.visibility, 'shared'),
                eq(notes.sharedProjectId, sharedProjectIdFor(project)),
              ),
            )
          : eq(notes.ownerId, actorId),
      ),
    )

  return new Set(rows.map((row) => row.id))
}
