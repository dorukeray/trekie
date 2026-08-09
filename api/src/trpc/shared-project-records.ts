import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  artifacts,
  decisions,
  dependencies,
  fileReferences,
  notes,
  projectFiles,
  projectMemberships,
  projectNotes,
  questions,
  sourceRecords,
  tasks,
  user,
  workstreams,
} from '../db/schema.ts'

export type MembershipState = 'invited' | 'active' | 'removed'

export type ProjectMemberView = {
  id: string
  memberId: string
  name: string
  email: string
  role: string
  status: MembershipState
  revision: number
  invitedAt: string
  joinedAt: string | null
  removedAt: string | null
}

function toMemberView(row: {
  membership: typeof projectMemberships.$inferSelect
  name: string
  email: string
}): ProjectMemberView {
  return {
    id: row.membership.id,
    memberId: row.membership.memberId,
    name: row.name,
    email: row.email,
    role: row.membership.role,
    status: row.membership.status,
    revision: row.membership.revision,
    invitedAt: row.membership.invitedAt.toISOString(),
    joinedAt: row.membership.joinedAt?.toISOString() ?? null,
    removedAt: row.membership.removedAt?.toISOString() ?? null,
  }
}

export async function listProjectMembers(
  projectId: string,
): Promise<Array<ProjectMemberView>> {
  const rows = await db
    .select({
      membership: projectMemberships,
      name: user.name,
      email: user.email,
    })
    .from(projectMemberships)
    .innerJoin(user, eq(user.id, projectMemberships.memberId))
    .where(eq(projectMemberships.projectId, projectId))
    .orderBy(desc(projectMemberships.createdAt), desc(projectMemberships.id))

  return rows.map(toMemberView)
}

export async function promoteProjectRecords(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
  sharedProjectId: string,
): Promise<void> {
  const sharedFields = {
    visibility: 'shared' as const,
    sharedProjectId,
    updatedAt: new Date(),
  }

  await tx
    .update(tasks)
    .set({ ...sharedFields, revision: sql`${tasks.revision} + 1` })
    .where(
      and(
        eq(tasks.projectId, projectId),
        eq(tasks.visibility, 'private'),
        isNull(tasks.deletedAt),
      ),
    )
  await tx
    .update(workstreams)
    .set({ ...sharedFields, revision: sql`${workstreams.revision} + 1` })
    .where(
      and(
        eq(workstreams.projectId, projectId),
        eq(workstreams.visibility, 'private'),
        isNull(workstreams.deletedAt),
      ),
    )
  await tx
    .update(questions)
    .set({ ...sharedFields, revision: sql`${questions.revision} + 1` })
    .where(
      and(
        eq(questions.projectId, projectId),
        eq(questions.visibility, 'private'),
        isNull(questions.deletedAt),
      ),
    )
  await tx
    .update(decisions)
    .set({ ...sharedFields, revision: sql`${decisions.revision} + 1` })
    .where(
      and(
        eq(decisions.projectId, projectId),
        eq(decisions.visibility, 'private'),
        isNull(decisions.deletedAt),
      ),
    )
  await tx
    .update(dependencies)
    .set({ ...sharedFields, revision: sql`${dependencies.revision} + 1` })
    .where(
      and(
        eq(dependencies.projectId, projectId),
        eq(dependencies.visibility, 'private'),
        isNull(dependencies.deletedAt),
      ),
    )
  await tx
    .update(artifacts)
    .set({ ...sharedFields, revision: sql`${artifacts.revision} + 1` })
    .where(
      and(
        eq(artifacts.projectId, projectId),
        eq(artifacts.visibility, 'private'),
        isNull(artifacts.deletedAt),
      ),
    )

  const linkedNoteIds = tx
    .select({ noteId: projectNotes.noteId })
    .from(projectNotes)
    .where(eq(projectNotes.projectId, projectId))
  await tx
    .update(notes)
    .set({ ...sharedFields, revision: sql`${notes.revision} + 1` })
    .where(
      and(
        inArray(notes.id, linkedNoteIds),
        eq(notes.visibility, 'private'),
        isNull(notes.deletedAt),
      ),
    )

  const linkedFileIds = tx
    .select({ fileId: projectFiles.fileId })
    .from(projectFiles)
    .where(eq(projectFiles.projectId, projectId))
  await tx
    .update(fileReferences)
    .set({ ...sharedFields, revision: sql`${fileReferences.revision} + 1` })
    .where(
      and(
        inArray(fileReferences.id, linkedFileIds),
        eq(fileReferences.visibility, 'private'),
        isNull(fileReferences.deletedAt),
      ),
    )

  const sharedNoteIds = tx
    .select({ id: notes.id })
    .from(notes)
    .where(
      and(
        eq(notes.sharedProjectId, sharedProjectId),
        eq(notes.visibility, 'shared'),
      ),
    )
  await tx
    .update(sourceRecords)
    .set({ ...sharedFields, revision: sql`${sourceRecords.revision} + 1` })
    .where(
      and(
        inArray(sourceRecords.noteId, sharedNoteIds),
        eq(sourceRecords.visibility, 'private'),
        isNull(sourceRecords.deletedAt),
      ),
    )
}
