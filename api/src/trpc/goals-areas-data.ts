import { db } from '../db/client.ts'
import { areas, goals } from '../db/schema.ts'
import {
  deriveHierarchyProgress,
  resolveAreaRelation,
  type AreaRelation,
  type AreaStatus,
  type GoalStatus,
  type HierarchyProgress,
  type HierarchyProjectEvidence,
  type ProjectEvidenceStatus,
} from '../domain/goals-areas.ts'

export type ProjectHierarchyView = Readonly<{
  id: string
  revision: number
  name: string
  desiredResult: string
  status: ProjectEvidenceStatus
  goalId: string | null
  goalName: string | null
  goalAreaId: string | null
  directAreaId: string | null
  directAreaName: string | null
  effectiveAreaId: string | null
  effectiveAreaName: string | null
  areaRelation: AreaRelation
  nextAction: string | null
  hasValidNextAction: boolean
  hasArtifact: boolean
  completedAt: string | null
}>

export type GoalView = Readonly<{
  id: string
  revision: number
  desiredResult: string
  reason: string
  timeHorizon: string
  successCriteria: string
  status: GoalStatus
  areaId: string | null
  areaName: string | null
  areaStatus: AreaStatus | null
  progress: HierarchyProgress
  projects: readonly ProjectHierarchyView[]
  createdAt: string
  updatedAt: string
}>

export type AreaView = Readonly<{
  id: string
  revision: number
  name: string
  description: string | null
  status: AreaStatus
  progress: HierarchyProgress
  goals: readonly GoalView[]
  projects: readonly ProjectHierarchyView[]
  createdAt: string
  updatedAt: string
}>

export type HierarchyContext = Readonly<{
  areas: readonly AreaView[]
  goals: readonly GoalView[]
  projects: readonly ProjectHierarchyView[]
}>

type ProjectRow = Readonly<{
  id: string
  revision: number
  name: string
  desiredResult: string
  status: ProjectEvidenceStatus
  goalId: string | null
  areaId: string | null
  completedAt: Date | null
}>

function evidenceFor(project: ProjectHierarchyView): HierarchyProjectEvidence {
  return {
    id: project.id,
    name: project.name,
    status: project.status,
    hasValidNextAction: project.hasValidNextAction,
    hasArtifact: project.hasArtifact,
  }
}

function progressFor(projectRows: readonly ProjectHierarchyView[]): HierarchyProgress {
  return deriveHierarchyProgress(projectRows.map(evidenceFor))
}

function buildProjectView(
  project: ProjectRow,
  goalById: ReadonlyMap<string, typeof goals.$inferSelect>,
  areaById: ReadonlyMap<string, typeof areas.$inferSelect>,
  nextActionByProjectId: ReadonlyMap<string, string>,
  artifactProjectIds: ReadonlySet<string>,
): ProjectHierarchyView {
  const goal = project.goalId ? goalById.get(project.goalId) : undefined
  const directArea = project.areaId ? areaById.get(project.areaId) : undefined
  const inheritedArea = !directArea && goal?.areaId ? areaById.get(goal.areaId) : undefined
  const effectiveArea = directArea ?? inheritedArea
  const nextAction = nextActionByProjectId.get(project.id) ?? null

  return {
    id: project.id,
    revision: project.revision,
    name: project.name,
    desiredResult: project.desiredResult,
    status: project.status,
    goalId: project.goalId,
    goalName: goal?.desiredResult ?? null,
    goalAreaId: goal?.areaId ?? null,
    directAreaId: project.areaId,
    directAreaName: directArea?.name ?? null,
    effectiveAreaId: effectiveArea?.id ?? null,
    effectiveAreaName: effectiveArea?.name ?? null,
    areaRelation: effectiveArea
      ? resolveAreaRelation(project.areaId, goal?.areaId ?? null, effectiveArea.id)
      : 'none',
    nextAction,
    hasValidNextAction: nextAction !== null,
    hasArtifact: artifactProjectIds.has(project.id),
    completedAt: project.completedAt?.toISOString() ?? null,
  }
}

export async function loadHierarchyContext(ownerId: string): Promise<HierarchyContext> {
  const [areaRows, goalRows, projectRows, artifactRows] = await Promise.all([
    db.query.areas.findMany({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      orderBy: (row, { asc }) => [asc(row.name), asc(row.id)],
    }),
    db.query.goals.findMany({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      orderBy: (row, { desc }) => [desc(row.updatedAt), desc(row.id)],
    }),
    db.query.projects.findMany({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      columns: { id: true, revision: true, name: true, desiredResult: true, status: true, goalId: true, areaId: true, completedAt: true },
      orderBy: (row, { desc }) => [desc(row.updatedAt), desc(row.id)],
    }),
    db.query.artifacts.findMany({
      where: (row, { and: all, eq, inArray, isNull }) => all(eq(row.ownerId, ownerId), inArray(row.status, ['complete', 'published']), isNull(row.deletedAt)),
      columns: { projectId: true },
    }),
  ])

  const projectIds = projectRows.map((project) => project.id)
  const actionRows = projectIds.length === 0
    ? []
    : await db.query.nextActions.findMany({
        where: (row, { and: all, eq, inArray }) => all(inArray(row.projectId, projectIds), eq(row.validity, 'valid')),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      })
  const nextActionByProjectId = new Map<string, string>()
  for (const action of actionRows) {
    if (!nextActionByProjectId.has(action.projectId)) nextActionByProjectId.set(action.projectId, action.action)
  }

  const areaById = new Map(areaRows.map((area) => [area.id, area]))
  const goalById = new Map(goalRows.map((goal) => [goal.id, goal]))
  const artifactProjectIds = new Set(artifactRows.map((artifact) => artifact.projectId))
  const projectViews = projectRows.map((project) => buildProjectView(project, goalById, areaById, nextActionByProjectId, artifactProjectIds))

  const goalViews = goalRows.map((goal) => {
    const linkedProjects = projectViews.filter((project) => project.goalId === goal.id)
    const area = goal.areaId ? areaById.get(goal.areaId) : undefined
    return {
      id: goal.id,
      revision: goal.revision,
      desiredResult: goal.desiredResult,
      reason: goal.reason,
      timeHorizon: goal.timeHorizon,
      successCriteria: goal.successCriteria,
      status: goal.status,
      areaId: goal.areaId,
      areaName: area?.name ?? null,
      areaStatus: area?.status ?? null,
      progress: progressFor(linkedProjects),
      projects: linkedProjects,
      createdAt: goal.createdAt.toISOString(),
      updatedAt: goal.updatedAt.toISOString(),
    }
  })
  const goalViewsById = new Map(goalViews.map((goal) => [goal.id, goal]))
  const areaViews = areaRows.map((area) => {
    const linkedProjects = projectViews.filter((project) => project.effectiveAreaId === area.id)
    const linkedGoals: GoalView[] = []
    for (const goal of goalRows) {
      if (goal.areaId !== area.id) continue
      const goalView = goalViewsById.get(goal.id)
      if (goalView) linkedGoals.push(goalView)
    }
    return {
      id: area.id,
      revision: area.revision,
      name: area.name,
      description: area.description,
      status: area.status,
      progress: progressFor(linkedProjects),
      goals: linkedGoals,
      projects: linkedProjects,
      createdAt: area.createdAt.toISOString(),
      updatedAt: area.updatedAt.toISOString(),
    }
  })

  return { areas: areaViews, goals: goalViews, projects: projectViews }
}
