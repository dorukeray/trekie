import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  artifacts,
  captures,
  nextActions,
  projectReviews,
  projectTaskDispositions,
  projects,
  tasks,
  workstreams,
  projectActivity,
} from '../../db/schema.ts'
import type { CaptureAttachmentMetadata } from '../../db/schema.ts'
import {
  resolveCreationStatus,
  resolveStatusReason,
  validateNextAction,
  validateProjectDraft,
} from '../../domain/project.ts'
import {
  completeTaskRules,
  validateNextActionReplacement,
  validateTaskDraft,
  validateWorkstreamDraft,
} from '../../domain/tasks.ts'
import { validateProjectCompletion } from '../../domain/completion.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { recordProgressEvent } from '../progress-store.ts'

export type ProjectResult = { ok: true; projectId: string }

export type ProjectListItem = {
  id: string
  name: string
  status: string
  statusReason: string | null
  desiredResult: string
  nextAction: string | null
  createdAt: string
}

export type LastSessionClose = {
  result: string
  progressSummary: string
  remainingIssue: string | null
  nextAction: string | null
  restartSummary: string | null
  closedAt: string
}

export type TaskView = {
  id: string
  action: string
  definitionOfDone: string
  status: string
  workstreamId: string | null
  position: number
  sourceNoteId: string | null
  createdAt: string
}

export type WorkstreamView = {
  id: string
  name: string
  status: string
  position: number
}

export type ActivityView = {
  id: string
  type: string
  description: string
  sourceSessionId: string | null
  createdAt: string
}

export type CompletionView = {
  outcome: string
  definitionCheck: string | null
  result: string | null
  finalSummary: string | null
  lessons: string | null
  completedAt: string
}

export type ArtifactView = {
  id: string
  title: string
  type: string
  completionDate: string
  description: string | null
  version: string | null
  link: string | null
  file: string | null
  lessons: string | null
  status: string
}

export type TaskDispositionView = {
  id: string
  taskId: string
  disposition: string
  followOnWork: string | null
  createdAt: string
}

export type ProjectDetail = {
  id: string
  revision: number
  goalId: string | null
  areaId: string | null
  name: string
  status: string
  statusReason: string | null
  purpose: string
  desiredResult: string
  definitionOfDone: string
  nextAction: string | null
  hasValidNextAction: boolean
  sourceNoteId: string | null
  originCapture: {
    content: string
    receivedAt: string
    captureType: string
    source: string
    extractionStatus: string
    attachment: CaptureAttachmentMetadata | null
  } | null
  lastSessionClose: LastSessionClose | null
  completion: CompletionView | null
  artifact: ArtifactView | null
  taskDispositions: Array<TaskDispositionView>
  tasks: Array<TaskView>
  workstreams: Array<WorkstreamView>
  activity: Array<ActivityView>
}

const createProjectFromCaptureInput = z.object({
  captureId: z.string(),
  name: z.string(),
  purpose: z.string(),
  desiredResult: z.string(),
  definitionOfDone: z.string(),
  nextAction: z.string(),
  requestedStatus: z.string(),
  hasUnresolved: z.boolean(),
  statusReason: z.string(),
})

const completeProjectInput = z.object({
  projectId: z.string(),
  outcome: z.enum(['completed', 'abandoned']),
  definitionCheck: z.enum(['yes', 'partially']),
  result: z.string(),
  finalSummary: z.string(),
  lessons: z.string(),
  artifact: z
    .object({
      title: z.string(),
      type: z.string(),
      description: z.string().optional(),
      version: z.string().optional(),
      link: z.string().optional(),
      file: z.string().optional(),
      lessons: z.string().optional(),
    })
    .nullable(),
  taskDispositions: z.array(
    z.object({
      taskId: z.string(),
      disposition: z.enum(['moved', 'cancelled', 'follow_on']),
      followOnWork: z.string().optional(),
    }),
  ),
  projectReviewId: z.string().optional(),
  projectReviewRevision: z.number().int().positive().optional(),
  expectedProjectRevision: z.number().int().positive().optional(),
})

async function currentNextAction(projectId: string) {
  const row = await db.query.nextActions.findFirst({
    where: (nextAction, { eq }) => eq(nextAction.projectId, projectId),
    orderBy: (nextAction, { desc }) => [
      desc(nextAction.createdAt),
      desc(nextAction.id),
    ],
  })
  return { action: row?.action ?? null, validity: row?.validity ?? null }
}

export const projectsRouter = t.router({
  createProjectFromCapture: protectedProcedure
    .input(createProjectFromCaptureInput)
    .mutation(async ({ ctx, input }): Promise<ProjectResult> => {
      const draft = validateProjectDraft({
        name: input.name,
        purpose: input.purpose,
        desiredResult: input.desiredResult,
        definitionOfDone: input.definitionOfDone,
      })
      if (!draft.ok) {
        const message =
          draft.errors.purpose ??
          draft.errors.desiredResult ??
          draft.errors.definitionOfDone ??
          'Complete the project definition first.'
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const nextAction = input.nextAction.trim()
        ? validateNextAction(input.nextAction)
        : null
      if (nextAction && !nextAction.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: nextAction.message })
      }
      const status = resolveCreationStatus({
        requestedStatus: input.requestedStatus,
        nextAction: input.nextAction,
        hasUnresolved: input.hasUnresolved,
      })
      if (!status.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: status.message })
      }

      const capture = await db.query.captures.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.captureId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!capture) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That capture could not be found.',
        })
      }
      if (capture.status !== 'inbox') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That capture has already been routed.',
        })
      }

      const project = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(projects)
          .values({
            ownerId: ctx.auth.user.id,
            name: draft.draft.name,
            purpose: draft.draft.purpose,
            desiredResult: draft.draft.desiredResult,
            definitionOfDone: draft.draft.definitionOfDone,
            status: status.status,
            statusReason: resolveStatusReason(status.status, input.statusReason),
            captureId: capture.id,
          })
          .returning({ id: projects.id })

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
    }),

  listProjects: protectedProcedure.query(
    async ({ ctx }): Promise<Array<ProjectListItem>> => {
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
        .where(and(eq(projects.ownerId, ctx.auth.user.id), isNull(projects.deletedAt)))
        .orderBy(desc(projects.createdAt), desc(projects.id))

      return Promise.all(
        rows.map(async (row) => {
          const na = await currentNextAction(row.id)
          return {
            ...row,
            nextAction: na.action,
            createdAt: row.createdAt.toISOString(),
          }
        }),
      )
    },
  ),

  getProject: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<ProjectDetail | null> => {
      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!project) return null

      const [
        na,
        origin,
        lastSession,
        projectTasks,
        projectWorkstreams,
        activity,
        artifact,
        taskDispositions,
      ] = await Promise.all([
          currentNextAction(project.id),
          project.captureId
            ? db.query.captures.findFirst({
                where: (row, { eq }) => eq(row.id, project.captureId!),
                columns: {
                  content: true,
                  receivedAt: true,
                  captureType: true,
                  source: true,
                  extractionStatus: true,
                  attachment: true,
                },
              })
            : Promise.resolve(null),
          db.query.focusSessions.findFirst({
            where: (row, { eq, and: all, isNull }) =>
              all(
                eq(row.projectId, project.id),
                eq(row.state, 'closed'),
                isNull(row.deletedAt),
              ),
            orderBy: (row, { desc }) => [desc(row.endedAt), desc(row.id)],
          }),
          db.query.tasks.findMany({
            where: (row, { eq, and: all, isNull }) =>
              all(
                eq(row.projectId, project.id),
                eq(row.ownerId, ctx.auth.user.id),
                isNull(row.deletedAt),
              ),
            orderBy: (row, { asc }) => [asc(row.position), asc(row.createdAt)],
          }),
          db.query.workstreams.findMany({
            where: (row, { eq, and: all, isNull }) =>
              all(
                eq(row.projectId, project.id),
                eq(row.ownerId, ctx.auth.user.id),
                isNull(row.deletedAt),
              ),
            orderBy: (row, { asc }) => [asc(row.position), asc(row.createdAt)],
          }),
          db.query.projectActivity.findMany({
            where: (row, { eq, and: all }) =>
              all(eq(row.projectId, project.id), eq(row.ownerId, ctx.auth.user.id)),
            orderBy: (row, { desc }) => [
              desc(row.createdAt),
              desc(row.id),
            ],
            limit: 50,
          }),
          db.query.artifacts.findFirst({
            where: (row, { eq, and, isNull }) =>
              and(
                eq(row.projectId, project.id),
                eq(row.ownerId, ctx.auth.user.id),
                isNull(row.deletedAt),
              ),
          }),
          db.query.projectTaskDispositions.findMany({
            where: (row, { eq }) => eq(row.projectId, project.id),
            orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
          }),
        ])

      let lastSessionClose: LastSessionClose | null = null
      if (lastSession) {
        const close = await db.query.sessionCloses.findFirst({
          where: (row, { eq }) => eq(row.focusSessionId, lastSession.id),
        })
        if (close) {
          lastSessionClose = {
            result: close.result,
            progressSummary: close.progressSummary,
            remainingIssue: close.remainingIssue,
            nextAction: close.nextAction,
            restartSummary: close.restartSummary,
            closedAt: (lastSession.endedAt ?? lastSession.createdAt).toISOString(),
          }
        }
      }

      return {
        id: project.id,
        revision: project.revision,
        goalId: project.goalId,
        areaId: project.areaId,
        name: project.name,
        status: project.status,
        statusReason: project.statusReason,
        purpose: project.purpose,
        desiredResult: project.desiredResult,
        definitionOfDone: project.definitionOfDone,
        nextAction: na.action,
        hasValidNextAction: na.validity === 'valid',
        sourceNoteId: project.sourceNoteId,
        originCapture: origin
          ? {
              content: origin.content,
              receivedAt: origin.receivedAt.toISOString(),
              captureType: origin.captureType,
              source: origin.source,
              extractionStatus: origin.extractionStatus,
              attachment: origin.attachment,
            }
          : null,
        lastSessionClose,
        completion: project.completedAt
          ? {
              outcome: project.status,
              definitionCheck: project.completionCheck,
              result: project.completionResult,
              finalSummary: project.finalSummary,
              lessons: project.lessons,
              completedAt: project.completedAt.toISOString(),
            }
          : null,
        artifact: artifact
          ? {
              id: artifact.id,
              title: artifact.title,
              type: artifact.type,
              completionDate: artifact.completionDate.toISOString(),
              description: artifact.description,
              version: artifact.version,
              link: artifact.link,
              file: artifact.file,
              lessons: artifact.lessons,
              status: artifact.status,
            }
          : null,
        taskDispositions: taskDispositions.map((disposition) => ({
          id: disposition.id,
          taskId: disposition.taskId,
          disposition: disposition.disposition,
          followOnWork: disposition.followOnWork,
          createdAt: disposition.createdAt.toISOString(),
        })),
        tasks: projectTasks.map((t) => ({
          id: t.id,
          action: t.action,
          definitionOfDone: t.definitionOfDone,
          status: t.status,
          workstreamId: t.workstreamId,
          position: t.position,
          sourceNoteId: t.sourceNoteId,
          createdAt: t.createdAt.toISOString(),
        })),
        workstreams: projectWorkstreams.map((w) => ({
          id: w.id,
          name: w.name,
          status: w.status,
          position: w.position,
        })),
        activity: activity.map((a) => ({
          id: a.id,
          type: a.type,
          description: a.description,
          sourceSessionId: a.sourceSessionId,
          createdAt: a.createdAt.toISOString(),
        })),
      }
    }),

  completeProject: protectedProcedure
    .input(completeProjectInput)
    .mutation(async ({ ctx, input }) => {
      const project = await db.query.projects.findFirst({
        where: (row, { eq, and, isNull }) =>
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

      const projectReviewId = input.projectReviewId
      const projectReview = projectReviewId
        ? await db.query.projectReviews.findFirst({
            where: (row, { and, eq }) =>
              and(
                eq(row.id, projectReviewId),
                eq(row.projectId, project.id),
                eq(row.ownerId, ctx.auth.user.id),
                eq(row.status, 'in_progress'),
              ),
          })
        : null
      if (projectReviewId && !projectReview) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project Review is no longer available.',
        })
      }
      if (
        projectReview &&
        (input.projectReviewRevision !== projectReview.revision ||
          input.expectedProjectRevision !== project.revision ||
          projectReview.projectRevision !== project.revision ||
          projectReview.decision !== 'end' ||
          projectReview.endOutcome !== input.outcome)
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'This Project Review changed. Reload before ending the Project.',
        })
      }

      const projectTasks = await db.query.tasks.findMany({
        where: (row, { eq, and, isNull }) =>
          and(
            eq(row.projectId, project.id),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
        columns: { id: true, status: true },
      })
      const incompleteTasks = projectTasks.filter(
        (task) => task.status !== 'completed' && task.status !== 'cancelled',
      )

      const validation = validateProjectCompletion({
        projectStatus: project.status,
        outcome: input.outcome,
        definitionCheck: input.definitionCheck,
        result: input.result,
        finalSummary: input.finalSummary,
        lessons: input.lessons,
        artifact: input.artifact,
        incompleteTasks,
        taskDispositions: input.taskDispositions,
      })
      if (!validation.ok) {
        const message =
          Object.values(validation.errors)[0] ??
          'Complete the Project record before closing this Project.'
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const completedAt = new Date()
      const trimmedArtifact = input.artifact
        ? {
            ...input.artifact,
            title: input.artifact.title.trim(),
            type: input.artifact.type.trim(),
            description: input.artifact.description?.trim() || null,
            version: input.artifact.version?.trim() || null,
            link: input.artifact.link?.trim() || null,
            file: input.artifact.file?.trim() || null,
            lessons: input.artifact.lessons?.trim() || null,
          }
        : null
      let createdArtifactId: string | null = null

      await db.transaction(async (tx) => {
        const projectWhere = projectReview && input.expectedProjectRevision !== undefined
          ? and(eq(projects.id, project.id), eq(projects.revision, input.expectedProjectRevision))
          : eq(projects.id, project.id)
        const [updatedProject] = await tx
          .update(projects)
          .set({
            status: input.outcome,
            statusReason: null,
            completionCheck: input.definitionCheck,
            completionResult: input.result.trim(),
            finalSummary: input.finalSummary.trim(),
            lessons: input.lessons.trim(),
            completedAt,
            revision: project.revision + 1,
            updatedAt: completedAt,
          })
          .where(projectWhere)
          .returning({ id: projects.id })
        if (!updatedProject) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This Project changed. Reload before ending the Project.',
          })
        }

        await tx
          .update(nextActions)
          .set({ validity: 'invalidated', updatedAt: completedAt })
          .where(
            and(
              eq(nextActions.projectId, project.id),
              eq(nextActions.validity, 'valid'),
            ),
          )

        if (trimmedArtifact) {
          const [createdArtifact] = await tx.insert(artifacts).values({
            ownerId: ctx.auth.user.id,
            projectId: project.id,
            title: trimmedArtifact.title,
            type: trimmedArtifact.type,
            completionDate: completedAt,
            description: trimmedArtifact.description,
            version: trimmedArtifact.version,
            link: trimmedArtifact.link,
            file: trimmedArtifact.file,
            lessons: trimmedArtifact.lessons,
            status: 'complete',
          }).returning({ id: artifacts.id })
          createdArtifactId = createdArtifact?.id ?? null
        }

        for (const disposition of input.taskDispositions) {
          await tx
            .update(tasks)
            .set({
              status: disposition.disposition === 'cancelled' ? 'cancelled' : 'planned',
              revision: project.revision + 1,
              updatedAt: completedAt,
            })
            .where(
              and(
                eq(tasks.id, disposition.taskId),
                eq(tasks.projectId, project.id),
                eq(tasks.ownerId, ctx.auth.user.id),
              ),
            )
          await tx.insert(projectTaskDispositions).values({
            projectId: project.id,
            taskId: disposition.taskId,
            disposition: disposition.disposition,
            followOnWork: disposition.followOnWork?.trim() || null,
            createdAt: completedAt,
          })
        }

        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          type: 'project_completed',
          description:
            input.outcome === 'completed'
              ? 'Project completed with a final record.'
              : 'Project abandoned with a final record.',
          createdAt: completedAt,
        })

        if (input.outcome === 'completed') {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'project_completion',
            sourceType: 'project',
            sourceId: project.id,
            occurredAt: completedAt,
          })
        }
        if (createdArtifactId) {
          await recordProgressEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'artifact',
            sourceType: 'artifact',
            sourceId: createdArtifactId,
            occurredAt: completedAt,
          })
        }

        if (projectReview) {
          const [updatedReview] = await tx
            .update(projectReviews)
            .set({
              status: 'completed',
              revision: projectReview.revision + 1,
              completedAt,
              updatedAt: completedAt,
            })
            .where(
              and(
                eq(projectReviews.id, projectReview.id),
                eq(projectReviews.revision, projectReview.revision),
              ),
            )
            .returning({ id: projectReviews.id })
          if (!updatedReview) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: 'This Project Review changed. Reload before ending the Project.',
            })
          }
        }
      })

      return {
        ok: true,
        projectId: project.id,
        artifactId: createdArtifactId,
      }
    }),

  createWorkstream: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        name: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const validation = validateWorkstreamDraft({ name: input.name })
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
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

      const existing = await db.query.workstreams.findMany({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.projectId, project.id),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
        columns: { position: true },
      })
      const maxPos = existing.reduce(
        (max, w) => Math.max(max, w.position),
        -1,
      )

      const [created] = await db
        .insert(workstreams)
        .values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          name: validation.draft.name,
          position: maxPos + 1,
        })
        .returning()

      return {
        id: created.id,
        name: created.name,
        status: created.status,
        position: created.position,
      }
    }),

  createTask: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        workstreamId: z.string().optional(),
        action: z.string(),
        definitionOfDone: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const validation = validateTaskDraft({
        action: input.action,
        definitionOfDone: input.definitionOfDone,
      })
      if (!validation.ok) {
        const message =
          validation.errors.action ??
          validation.errors.definitionOfDone ??
          'Complete the task definition.'
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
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

      if (input.workstreamId) {
        const wsId = input.workstreamId
        const ws = await db.query.workstreams.findFirst({
          where: (row, { eq, and: all, isNull }) =>
            all(
              eq(row.id, wsId),
              eq(row.projectId, project.id),
              isNull(row.deletedAt),
            ),
        })
        if (!ws) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'That Workstream could not be found.',
          })
        }
      }

      const existingTasks = input.workstreamId
        ? await db.query.tasks.findMany({
            where: (row, { eq, and: all, isNull }) => {
              const wsId = input.workstreamId!
              return all(
                eq(row.projectId, project.id),
                eq(row.workstreamId, wsId),
                eq(row.ownerId, ctx.auth.user.id),
                isNull(row.deletedAt),
              )
            },
            columns: { position: true },
          })
        : await db.query.tasks.findMany({
            where: (row, { eq, and: all, isNull }) =>
              all(
                eq(row.projectId, project.id),
                isNull(row.workstreamId),
                eq(row.ownerId, ctx.auth.user.id),
                isNull(row.deletedAt),
              ),
            columns: { position: true },
          })
      const maxPos = existingTasks.reduce(
        (max, t) => Math.max(max, t.position),
        -1,
      )

      const [created] = await db
        .insert(tasks)
        .values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          workstreamId: input.workstreamId ?? null,
          action: validation.draft.action,
          definitionOfDone: validation.draft.definitionOfDone,
          position: maxPos + 1,
        })
        .returning()

      return {
        id: created.id,
        action: created.action,
        definitionOfDone: created.definitionOfDone,
        status: created.status,
        workstreamId: created.workstreamId,
        position: created.position,
        createdAt: created.createdAt.toISOString(),
      }
    }),

  updateTask: protectedProcedure
    .input(
      z.object({
        taskId: z.string(),
        action: z.string().optional(),
        definitionOfDone: z.string().optional(),
        status: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const task = await db.query.tasks.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.taskId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!task) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Task could not be found.',
        })
      }

      const updateData: Record<string, unknown> = { updatedAt: new Date() }

      if (input.action !== undefined) {
        const trimmed = input.action.trim()
        if (trimmed.length === 0) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'A task needs a concrete action.',
          })
        }
        if (trimmed.length > 2000) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Keep the action under 2,000 characters.',
          })
        }
        updateData.action = trimmed
      }

      if (input.definitionOfDone !== undefined) {
        const trimmed = input.definitionOfDone.trim()
        if (trimmed.length === 0) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'What does done mean for this task?',
          })
        }
        updateData.definitionOfDone = trimmed
      }

      if (input.status !== undefined) {
        updateData.status = input.status
      }

      const [updated] = await db
        .update(tasks)
        .set(updateData)
        .where(eq(tasks.id, task.id))
        .returning()

      return {
        id: updated.id,
        action: updated.action,
        definitionOfDone: updated.definitionOfDone,
        status: updated.status,
        workstreamId: updated.workstreamId,
        position: updated.position,
        createdAt: updated.createdAt.toISOString(),
      }
    }),

  completeTask: protectedProcedure
    .input(
      z.object({
        taskId: z.string(),
        newNextAction: z.string().optional(),
        newProjectStatus: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const task = await db.query.tasks.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, input.taskId),
            eq(row.ownerId, ctx.auth.user.id),
            isNull(row.deletedAt),
          ),
      })
      if (!task) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Task could not be found.',
        })
      }

      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
            eq(row.id, task.projectId),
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
      if (project.status === 'completed' || project.status === 'abandoned') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'A completed Project cannot return to active work.',
        })
      }

      const na = await currentNextAction(project.id)

      const result = completeTaskRules({
        taskStatus: task.status,
        currentNextAction: na.action,
        taskAction: task.action,
      })
      if (!result.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: result.message })
      }

      if (result.invalidatesNextAction) {
        const replacement = validateNextActionReplacement({
          projectStatus: input.newProjectStatus ?? project.status,
          hasValidNextAction: false,
          proposedAction: input.newNextAction,
        })
        if (!replacement.ok) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: replacement.message,
          })
        }
      }

      await db.transaction(async (tx) => {
        await tx
          .update(tasks)
          .set({ status: 'completed', updatedAt: new Date() })
          .where(eq(tasks.id, task.id))

        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: project.id,
          type: 'task_completed',
          description: `Completed: ${task.action}`,
        })

        if (result.invalidatesNextAction) {
          await tx
            .update(nextActions)
            .set({ validity: 'completed', updatedAt: new Date() })
            .where(
              and(
                eq(nextActions.projectId, project.id),
                eq(nextActions.validity, 'valid'),
              ),
            )

          if (input.newNextAction && input.newNextAction.trim()) {
            await tx.insert(nextActions).values({
              projectId: project.id,
              action: input.newNextAction.trim(),
            })
            await tx.insert(projectActivity).values({
              ownerId: ctx.auth.user.id,
              projectId: project.id,
              type: 'next_action_changed',
              description: `Next action changed to: ${input.newNextAction.trim()}`,
            })
          }

          if (
            input.newProjectStatus &&
            input.newProjectStatus !== project.status
          ) {
            await tx
              .update(projects)
              .set({
                status: input.newProjectStatus as typeof project.status,
                updatedAt: new Date(),
              })
              .where(eq(projects.id, project.id))
            await tx.insert(projectActivity).values({
              ownerId: ctx.auth.user.id,
              projectId: project.id,
              type: 'status_change',
              description: `Status changed to ${input.newProjectStatus}`,
            })
          }
        }
      })

      return { ok: true, invalidatesNextAction: result.invalidatesNextAction }
    }),

  reorderTasks: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        orderedTaskIds: z.array(z.string()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const project = await db.query.projects.findFirst({
        where: (row, { eq, and: all, isNull }) =>
          all(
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

      await db.transaction(async (tx) => {
        for (let i = 0; i < input.orderedTaskIds.length; i++) {
          await tx
            .update(tasks)
            .set({ position: i, updatedAt: new Date() })
            .where(
              and(
                eq(tasks.id, input.orderedTaskIds[i]),
                eq(tasks.projectId, project.id),
                eq(tasks.ownerId, ctx.auth.user.id),
              ),
            )
        }
      })

      return { ok: true }
    }),
})
