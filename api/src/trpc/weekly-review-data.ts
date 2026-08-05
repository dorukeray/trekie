import { db } from '../db/client.ts'

export type WeeklyProcessItemView = {
  readonly id: string
  readonly sourceId: string
  readonly sourceType: string
  readonly projectId: string | null
  readonly title: string
  readonly detail: string
  readonly decision: 'resolve' | 'defer' | null
  readonly note: string | null
}

export type WeeklyCommitmentView = {
  readonly id: string
  readonly projectId: string
  readonly projectRevision: number
  readonly projectName: string
  readonly currentStatus: string
  readonly nextAction: string | null
  readonly disposition:
    | 'active'
    | 'paused'
    | 'dropped'
    | 'waiting'
    | 'blocked'
    | 'at_risk'
    | null
  readonly reason: string | null
}

export type WeeklyReviewSnapshot = {
  readonly review: {
    readonly id: string
    readonly status: string
    readonly step: string
    readonly revision: number
    readonly plan: {
      readonly mainDirection: string
      readonly capacity: 'high' | 'normal' | 'reduced'
      readonly fixedConstraints: string
      readonly protectedCommitments: string
      readonly administration: string
      readonly nextWorkdayFirstTask: string
    } | null
    readonly experiment: {
      readonly title: string
      readonly hypothesis: string
      readonly measure: string
    } | null
  } | null
  readonly processItems: readonly WeeklyProcessItemView[]
  readonly commitments: readonly WeeklyCommitmentView[]
  readonly understand: {
    readonly plannedDays: number
    readonly focusSessions: number
    readonly projectMovements: number
    readonly decisions: number
    readonly artifacts: number
  }
}

type CurrentProcessItem = Omit<WeeklyProcessItemView, 'id' | 'decision' | 'note'>

function weekEnd(weekStart: string): string {
  const date = new Date(`${weekStart}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + 7)
  return date.toISOString().slice(0, 10)
}

async function currentProcessItems(ownerId: string): Promise<CurrentProcessItem[]> {
  const [inbox, ownerProjects] = await Promise.all([
    db.query.captures.findMany({
      where: (row, { and, eq, isNull }) =>
        and(eq(row.ownerId, ownerId), eq(row.status, 'inbox'), isNull(row.deletedAt)),
      orderBy: (row, { asc }) => [asc(row.receivedAt), asc(row.id)],
    }),
    db.query.projects.findMany({
      where: (row, { and, eq, isNull, notInArray }) =>
        and(
          eq(row.ownerId, ownerId),
          notInArray(row.status, ['completed', 'abandoned']),
          isNull(row.deletedAt),
        ),
      orderBy: (row, { asc }) => [asc(row.createdAt), asc(row.id)],
    }),
  ])
  const validNextActions = ownerProjects.length > 0
    ? await db.query.nextActions.findMany({
        where: (row, { and, eq, inArray }) =>
          and(
            eq(row.validity, 'valid'),
            inArray(row.projectId, ownerProjects.map((project) => project.id)),
          ),
      })
    : []

  const nextActionProjects = new Set(validNextActions.map((action) => action.projectId))
  const captureItems = inbox.map((capture) => ({
    sourceId: `capture:${capture.id}`,
    sourceType: 'inbox',
    projectId: null,
    title: 'Inbox item',
    detail: capture.content,
  }))
  const projectItems = ownerProjects
    .filter((project) => !nextActionProjects.has(project.id))
    .map((project) => ({
      sourceId: `project:${project.id}`,
      sourceType: 'project_without_next_action',
      projectId: project.id,
      title: 'Project needs a next action',
      detail: `${project.name}: ${project.desiredResult}`,
    }))

  return [...captureItems, ...projectItems]
}

export async function loadWeeklyReviewSnapshot(
  ownerId: string,
  weekStart: string,
): Promise<WeeklyReviewSnapshot> {
  const review = await db.query.weeklyReviews.findFirst({
    where: (row, { and, eq, isNull }) =>
      and(eq(row.ownerId, ownerId), eq(row.weekStart, weekStart), isNull(row.deletedAt)),
  })
  const [currentItems, currentProjects] = await Promise.all([
    currentProcessItems(ownerId),
    db.query.projects.findMany({
      where: (row, { and, eq, isNull, notInArray }) =>
        and(
          eq(row.ownerId, ownerId),
          notInArray(row.status, ['completed', 'abandoned']),
          isNull(row.deletedAt),
        ),
      orderBy: (row, { asc }) => [asc(row.createdAt), asc(row.id)],
    }),
  ])
  const [savedItems, savedCommitments, validNextActions] = review
    ? await Promise.all([
        db.query.weeklyReviewProcessItems.findMany({
          where: (row, { eq }) => eq(row.reviewId, review.id),
          orderBy: (row, { asc }) => [asc(row.createdAt), asc(row.id)],
        }),
        db.query.weeklyReviewCommitments.findMany({
          where: (row, { eq }) => eq(row.reviewId, review.id),
          orderBy: (row, { asc }) => [asc(row.createdAt), asc(row.id)],
        }),
        db.query.nextActions.findMany({
          where: (row, { and, eq, inArray }) =>
            and(eq(row.validity, 'valid'), inArray(row.projectId, currentProjects.map((project) => project.id))),
        }),
      ])
    : [[], [], []]

  const savedItemBySource = new Map(savedItems.map((item) => [item.sourceId, item]))
  const processItems: WeeklyProcessItemView[] = currentItems.map((item) => {
    const saved = savedItemBySource.get(item.sourceId)
    return {
      ...item,
      id: saved?.id ?? item.sourceId,
      decision: saved?.decision ?? null,
      note: saved?.note ?? null,
    }
  })
  const currentSourceIds = new Set(currentItems.map((item) => item.sourceId))
  for (const item of savedItems) {
    if (currentSourceIds.has(item.sourceId)) continue
    processItems.push({
      id: item.id,
      sourceId: item.sourceId,
      sourceType: item.sourceType,
      projectId: item.projectId,
      title: item.title,
      detail: item.detail,
      decision: item.decision,
      note: item.note,
    })
  }

  const nextActionByProject = new Map(validNextActions.map((action) => [action.projectId, action.action]))
  const savedCommitmentByProject = new Map(savedCommitments.map((item) => [item.projectId, item]))
  const commitments: WeeklyCommitmentView[] = currentProjects.map((project) => {
    const saved = savedCommitmentByProject.get(project.id)
    return {
      id: saved?.id ?? project.id,
      projectId: project.id,
      projectRevision: project.revision,
      projectName: project.name,
      currentStatus: project.status,
      nextAction: nextActionByProject.get(project.id) ?? null,
      disposition: saved?.disposition ?? null,
      reason: saved?.reason ?? null,
    }
  })

  const start = new Date(`${weekStart}T00:00:00.000Z`)
  const end = weekEnd(weekStart)
  const [weekPlans, sessions, movements, weekDecisions, weekArtifacts] = await Promise.all([
    db.query.plans.findMany({
      where: (row, { and, eq, gte, lt, isNull }) =>
        and(eq(row.ownerId, ownerId), gte(row.date, weekStart), lt(row.date, end), isNull(row.deletedAt)),
    }),
    db.query.focusSessions.findMany({
      where: (row, { and, eq, gte, lt, isNull }) =>
        and(eq(row.ownerId, ownerId), eq(row.state, 'closed'), gte(row.startedAt, start), lt(row.startedAt, new Date(`${end}T00:00:00.000Z`)), isNull(row.deletedAt)),
    }),
    db.query.projectActivity.findMany({
      where: (row, { and, eq, gte, lt }) =>
        and(eq(row.ownerId, ownerId), gte(row.createdAt, start), lt(row.createdAt, new Date(`${end}T00:00:00.000Z`))),
    }),
    db.query.decisions.findMany({
      where: (row, { and, eq, gte, lt, isNull }) =>
        and(eq(row.ownerId, ownerId), gte(row.createdAt, start), lt(row.createdAt, new Date(`${end}T00:00:00.000Z`)), isNull(row.deletedAt)),
    }),
    db.query.artifacts.findMany({
      where: (row, { and, eq, gte, lt, isNull }) =>
        and(eq(row.ownerId, ownerId), gte(row.completionDate, start), lt(row.completionDate, new Date(`${end}T00:00:00.000Z`)), isNull(row.deletedAt)),
    }),
  ])

  return {
    review: review
      ? {
          id: review.id,
          status: review.status,
          step: review.step,
          revision: review.revision,
          plan: review.plan ?? null,
          experiment: review.experiment ?? null,
        }
      : null,
    processItems,
    commitments,
    understand: {
      plannedDays: new Set(weekPlans.map((plan) => plan.date)).size,
      focusSessions: sessions.length,
      projectMovements: movements.length,
      decisions: weekDecisions.length,
      artifacts: weekArtifacts.length,
    },
  }
}
