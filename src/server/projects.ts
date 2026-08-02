import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { captures, nextActions, projects } from '../db/schema.ts'
import {
  resolveCreationStatus,
  resolveStatusReason,
  validateNextAction,
  validateProjectDraft,
} from '../domain/project.ts'
import { requireUser } from './auth.ts'

export type ProjectResult =
  | { ok: true; projectId: string }
  | { ok: false; message: string }

export type ProjectListItem = {
  id: string
  name: string
  status: string
  statusReason: string | null
  desiredResult: string
  nextAction: string | null
  createdAt: string
}

export type ProjectDetail = {
  id: string
  name: string
  status: string
  statusReason: string | null
  purpose: string
  desiredResult: string
  definitionOfDone: string
  nextAction: string | null
  /** The unchanged original Capture, when the Project came from one. */
  originCapture: { content: string; receivedAt: string } | null
}

/**
 * Promotes one Inbox Capture into a Project (M04 §3.2/§3.3).
 *
 * The Capture is never rewritten: it is routed with a back-link, which is the
 * provenance NOTE-04 requires. Ownership always comes from the session.
 */
export const createProjectFromCapture = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      captureId: string
      name: string
      purpose: string
      desiredResult: string
      definitionOfDone: string
      nextAction: string
      requestedStatus: string
      hasUnresolved: boolean
      statusReason: string
    }) => data,
  )
  .handler(async ({ data }): Promise<ProjectResult> => {
    const user = await requireUser()

    const draft = validateProjectDraft({
      name: data.name,
      purpose: data.purpose,
      desiredResult: data.desiredResult,
      definitionOfDone: data.definitionOfDone,
    })
    if (!draft.ok) {
      const message =
        draft.errors.purpose ??
        draft.errors.desiredResult ??
        draft.errors.definitionOfDone ??
        'Complete the project definition first.'
      return { ok: false, message }
    }

    // A concrete next action is required only before activation (M06 §5.4);
    // Planned, Blocked, Waiting, and Paused may start without one.
    const nextAction = data.nextAction.trim()
      ? validateNextAction(data.nextAction)
      : null
    if (nextAction && !nextAction.ok) {
      return { ok: false, message: nextAction.message }
    }
    const status = resolveCreationStatus({
      requestedStatus: data.requestedStatus,
      nextAction: data.nextAction,
      hasUnresolved: data.hasUnresolved,
    })
    if (!status.ok) return { ok: false, message: status.message }

    // One message for missing and foreign captures alike: the response must
    // never disclose whether another workspace holds this id (M09 §7.1).
    const capture = await db.query.captures.findFirst({
      where: (row, { eq, and: all, isNull }) =>
        all(eq(row.id, data.captureId), eq(row.ownerId, user.id), isNull(row.deletedAt)),
    })
    if (!capture) {
      return { ok: false, message: 'That capture could not be found.' }
    }
    if (capture.status !== 'inbox') {
      return { ok: false, message: 'That capture has already been routed.' }
    }

    const project = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(projects)
        .values({
          ownerId: user.id,
          name: draft.draft.name,
          purpose: draft.draft.purpose,
          desiredResult: draft.draft.desiredResult,
          definitionOfDone: draft.draft.definitionOfDone,
          status: status.status,
          statusReason: resolveStatusReason(status.status, data.statusReason),
          captureId: capture.id,
        })
        .returning({ id: projects.id })

      // Stored only when provided; an Active Project is guaranteed one by
      // resolveCreationStatus. At most one is created here, so the "one
      // current next action" rule holds at creation.
      if (nextAction) {
        await tx.insert(nextActions).values({
          projectId: created.id,
          action: nextAction.action,
        })
      }

      await tx
        .update(captures)
        .set({
          status: 'routed',
          routedToProjectId: created.id,
          revision: capture.revision + 1,
          updatedAt: new Date(),
        })
        .where(eq(captures.id, capture.id))

      return created
    })

    return { ok: true, projectId: project.id }
  })

/** The current next action for a Project, when one exists. */
async function currentNextAction(projectId: string) {
  const row = await db.query.nextActions.findFirst({
    where: (nextAction, { eq }) => eq(nextAction.projectId, projectId),
    orderBy: (nextAction, { desc }) => [desc(nextAction.createdAt), desc(nextAction.id)],
  })
  return row?.action ?? null
}

/** The signed-in user's Projects, newest first (M05 §4.11 minimal list). */
export const listProjects = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<ProjectListItem>> => {
    const user = await requireUser()

    const rows = await db
      .select({
        id: projects.id,
        name: projects.name,
        status: projects.status,
        statusReason: projects.statusReason,
        desiredResult: projects.desiredResult,
        createdAt: projects.createdAt,
      })
      .from(projects)
      .where(
        and(eq(projects.ownerId, user.id), isNull(projects.deletedAt)),
      )
      .orderBy(desc(projects.createdAt), desc(projects.id))

    return Promise.all(
      rows.map(async (row) => ({
        ...row,
        nextAction: await currentNextAction(row.id),
        createdAt: row.createdAt.toISOString(),
      })),
    )
  },
)

/** One Project's current-state view with its provenance (M05 §4.12). */
export const getProject = createServerFn({ method: 'GET' })
  .validator((projectId: string) => projectId)
  .handler(async ({ data: projectId }): Promise<ProjectDetail | null> => {
    const user = await requireUser()

    const project = await db.query.projects.findFirst({
      where: (row, { eq, and: all, isNull }) =>
        all(eq(row.id, projectId), eq(row.ownerId, user.id), isNull(row.deletedAt)),
    })
    if (!project) return null

    const [nextAction, origin] = await Promise.all([
      currentNextAction(project.id),
      project.captureId
        ? db.query.captures.findFirst({
            where: (row, { eq }) => eq(row.id, project.captureId!),
            columns: { content: true, receivedAt: true },
          })
        : Promise.resolve(null),
    ])

    return {
      id: project.id,
      name: project.name,
      status: project.status,
      statusReason: project.statusReason,
      purpose: project.purpose,
      desiredResult: project.desiredResult,
      definitionOfDone: project.definitionOfDone,
      nextAction,
      originCapture: origin
        ? { content: origin.content, receivedAt: origin.receivedAt.toISOString() }
        : null,
    }
  })
