import { db } from '../db/client.ts'
import {
  projectReviews,
  projects,
} from '../db/schema.ts'

export type ProjectReviewContext = {
  readonly project: {
    readonly id: string
    readonly revision: number
    readonly name: string
    readonly status: string
    readonly statusReason: string | null
    readonly purpose: string
    readonly desiredResult: string
    readonly definitionOfDone: string
    readonly nextAction: string | null
    readonly hasValidNextAction: boolean
    readonly progress: {
      readonly taskCount: number
      readonly completedTaskCount: number
      readonly lastProgress: string | null
    }
  }
  readonly questions: readonly {
    readonly id: string
    readonly text: string
    readonly whyItMatters: string
    readonly status: string
  }[]
  readonly decisions: readonly {
    readonly id: string
    readonly statement: string
    readonly context: string
    readonly status: string
    readonly createdAt: string
  }[]
  readonly dependencies: readonly {
    readonly id: string
    readonly whatIsRequired: string
    readonly ownerOrSource: string | null
    readonly followUp: string | null
    readonly alternativeWork: string | null
    readonly affectedTaskStatus: string
    readonly status: string
  }[]
  readonly review: {
    readonly id: string
    readonly revision: number
    readonly projectRevision: number
    readonly trigger: string
    readonly status: string
    readonly decision: string | null
    readonly revisedResult: string
    readonly centralBlocker: string
    readonly removedScope: string
    readonly nextAction: string
    readonly restartCondition: string
    readonly reviewDate: string
    readonly endOutcome: string | null
  } | null
}

type OwnedProject = typeof projects.$inferSelect

function reviewView(row: typeof projectReviews.$inferSelect): NonNullable<ProjectReviewContext['review']> {
  return {
    id: row.id,
    revision: row.revision,
    projectRevision: row.projectRevision,
    trigger: row.trigger,
    status: row.status,
    decision: row.decision,
    revisedResult: row.revisedResult ?? '',
    centralBlocker: row.centralBlocker ?? '',
    removedScope: row.removedScope ?? '',
    nextAction: row.nextAction ?? '',
    restartCondition: row.restartCondition ?? '',
    reviewDate: row.reviewDate ?? '',
    endOutcome: row.endOutcome,
  }
}

export async function loadOwnedProject(
  ownerId: string,
  projectId: string,
): Promise<OwnedProject | null> {
  return (await db.query.projects.findFirst({
    where: (row, { and, eq, isNull }) =>
      and(eq(row.id, projectId), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
  })) ?? null
}

export async function loadProjectReviewContext(
  ownerId: string,
  projectId: string,
): Promise<ProjectReviewContext | null> {
  const project = await loadOwnedProject(ownerId, projectId)
  if (!project) return null

  const [nextAction, taskRows, activityRows, questionRows, decisionRows, dependencyRows, review] =
    await Promise.all([
      db.query.nextActions.findFirst({
        where: (row, { and, eq }) => and(eq(row.projectId, project.id), eq(row.validity, 'valid')),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      }),
      db.query.tasks.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.projectId, project.id), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        columns: { status: true },
      }),
      db.query.projectActivity.findMany({
        where: (row, { and, eq }) => and(eq(row.projectId, project.id), eq(row.ownerId, ownerId)),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        limit: 5,
        columns: { description: true },
      }),
      db.query.questions.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.projectId, project.id), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        limit: 10,
      }),
      db.query.decisions.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.projectId, project.id), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        limit: 10,
      }),
      db.query.dependencies.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.projectId, project.id), eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        limit: 10,
      }),
      db.query.projectReviews.findFirst({
        where: (row, { and, eq }) =>
          and(eq(row.projectId, project.id), eq(row.ownerId, ownerId), eq(row.status, 'in_progress')),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      }),
    ])

  return {
    project: {
      id: project.id,
      revision: project.revision,
      name: project.name,
      status: project.status,
      statusReason: project.statusReason,
      purpose: project.purpose,
      desiredResult: project.desiredResult,
      definitionOfDone: project.definitionOfDone,
      nextAction: nextAction?.action ?? null,
      hasValidNextAction: nextAction !== undefined,
      progress: {
        taskCount: taskRows.length,
        completedTaskCount: taskRows.filter((task) => task.status === 'completed').length,
        lastProgress: activityRows[0]?.description ?? null,
      },
    },
    questions: questionRows.map((question) => ({
      id: question.id,
      text: question.text,
      whyItMatters: question.whyItMatters,
      status: question.status,
    })),
    decisions: decisionRows.map((decision) => ({
      id: decision.id,
      statement: decision.statement,
      context: decision.context,
      status: decision.status,
      createdAt: decision.createdAt.toISOString(),
    })),
    dependencies: dependencyRows.map((dependency) => ({
      id: dependency.id,
      whatIsRequired: dependency.whatIsRequired,
      ownerOrSource: dependency.ownerOrSource,
      followUp: dependency.followUp,
      alternativeWork: dependency.alternativeWork,
      affectedTaskStatus: dependency.affectedTaskStatus,
      status: dependency.status,
    })),
    review: review ? reviewView(review) : null,
  }
}

export async function loadValidNextAction(projectId: string) {
  return db.query.nextActions.findFirst({
    where: (row, { and, eq }) => and(eq(row.projectId, projectId), eq(row.validity, 'valid')),
    orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
  })
}
