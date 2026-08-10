import { db } from '../db/client.ts'
import type { DailyReviewTomorrowProposal } from '../db/schema.ts'
import { buildDailyReviewOpenLoops, type DailyReviewSource } from './review-loops.ts'

export type DailyReviewSnapshot = {
  readonly review: {
    readonly id: string
    readonly status: string
    readonly step: string
    readonly mainOutcomeDisposition: string | null
    readonly tomorrowProposal: DailyReviewTomorrowProposal | null
  } | null
  readonly mainOutcome: {
    readonly projectId: string
    readonly projectName: string
    readonly outcome: string
    readonly currentTask: string
  } | null
  readonly sessions: ReadonlyArray<{
    readonly id: string
    readonly projectName: string
    readonly result: string
    readonly progressSummary: string
    readonly closedAt: string
  }>
  readonly projectMovement: ReadonlyArray<{
    readonly id: string
    readonly projectName: string
    readonly type: string
    readonly description: string
    readonly createdAt: string
  }>
  readonly decisions: ReadonlyArray<{
    readonly id: string
    readonly projectName: string
    readonly statement: string
    readonly createdAt: string
  }>
  readonly captures: ReadonlyArray<{
    readonly id: string
    readonly content: string
    readonly source: string
    readonly receivedAt: string
  }>
  readonly openLoops: ReadonlyArray<DailyReviewSource>
}

function isoDate(value: Date | null): string | null {
  return value?.toLocaleDateString('en-CA') ?? null
}

export async function loadDailyReviewSnapshot(
  ownerId: string,
  date: string,
): Promise<DailyReviewSnapshot> {
  const [review, plan, projectsRows, sessions, activity, decisionsRows, capturesRows, questionsRows] =
    await Promise.all([
      db.query.dailyReviews.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.ownerId, ownerId), eq(row.date, date), isNull(row.deletedAt)),
      }),
      db.query.plans.findFirst({
        where: (row, { and, eq, isNull }) =>
          and(
            eq(row.ownerId, ownerId),
            eq(row.date, date),
            eq(row.status, 'accepted'),
            isNull(row.deletedAt),
          ),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      }),
      db.query.projects.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        columns: { id: true, name: true },
      }),
      db.query.focusSessions.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.ownerId, ownerId), eq(row.state, 'closed'), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.endedAt), desc(row.id)],
      }),
      db.query.projectActivity.findMany({
        where: (row, { and, eq }) => and(eq(row.ownerId, ownerId)),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        limit: 200,
      }),
      db.query.decisions.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
        limit: 200,
      }),
      db.query.captures.findMany({
        where: (row, { and, eq, isNull }) =>
          and(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
        orderBy: (row, { desc }) => [desc(row.receivedAt), desc(row.id)],
        limit: 200,
      }),
      db.query.questions.findMany({
        where: (row, { and, eq, inArray, isNull }) =>
          and(
            eq(row.ownerId, ownerId),
            inArray(row.status, ['open', 'researching']),
            isNull(row.deletedAt),
          ),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      }),
    ])

  const projectNames = new Map(projectsRows.map((project) => [project.id, project.name]))
  const closedSessions = sessions.filter((session) => isoDate(session.endedAt) === date)
  const closes = await Promise.all(
    closedSessions.map(async (session) => ({
      session,
      close: await db.query.sessionCloses.findFirst({
        where: (row, { eq }) => eq(row.focusSessionId, session.id),
      }) ?? null,
    })),
  )

  const openLoops = await buildDailyReviewOpenLoops({
    projectNames,
    reviewId: review?.id ?? null,
    sessionCloses: closes,
    questions: questionsRows,
  })

  const mainProject = plan ? projectNames.get(plan.mainProjectId) : undefined
  const mainOutcome = plan && mainProject
    ? {
        projectId: plan.mainProjectId,
        projectName: mainProject,
        outcome: mainProject,
        currentTask: plan.currentTaskText,
      }
    : null

  return {
    review: review
      ? {
          id: review.id,
          status: review.status,
          step: review.step,
          mainOutcomeDisposition: review.mainOutcomeDisposition,
          tomorrowProposal: review.tomorrowProposal ?? null,
        }
      : null,
    mainOutcome,
    sessions: closes.flatMap(({ session, close }) =>
      close
        ? [{
            id: session.id,
            projectName: projectNames.get(session.projectId) ?? 'Project',
            result: close.result,
            progressSummary: close.progressSummary,
            closedAt: (session.endedAt ?? session.createdAt).toISOString(),
          }]
        : [],
    ),
    projectMovement: activity
      .filter((entry) => isoDate(entry.createdAt) === date)
      .map((entry) => ({
        id: entry.id,
        projectName: projectNames.get(entry.projectId) ?? 'Project',
        type: entry.type,
        description: entry.description,
        createdAt: entry.createdAt.toISOString(),
      })),
    decisions: decisionsRows
      .filter((decision) => isoDate(decision.createdAt) === date)
      .map((decision) => ({
        id: decision.id,
        projectName: projectNames.get(decision.projectId) ?? 'Project',
        statement: decision.statement,
        createdAt: decision.createdAt.toISOString(),
      })),
    captures: capturesRows
      .filter((capture) => isoDate(capture.receivedAt) === date)
      .map((capture) => ({
        id: capture.id,
        content: capture.content,
        source: capture.source,
        receivedAt: capture.receivedAt.toISOString(),
      })),
    openLoops,
  }
}
