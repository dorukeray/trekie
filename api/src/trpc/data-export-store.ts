import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import type { AnyPgColumn, AnyPgTable } from 'drizzle-orm/pg-core'
import type { SQL } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentAuditEvents,
  agentAutomationSettings,
  agentFutureItems,
  agentReportCorrelations,
  agentReportDrafts,
  agentReportEvidenceLinks,
  agentReportInterpretations,
  agentWorkReports,
  aiAuditEvents,
  aiPermissionScopes,
  aiProposals,
  areas,
  artifacts,
  blockers,
  captures,
  captureSuggestions,
  checkoutSessions,
  commercialEntitlements,
  contextSuggestionDismissals,
  dataDeletionAuditEvents,
  dataDeletionRequests,
  dataExports,
  dailyReviewOpenLoops,
  dailyReviews,
  decisions,
  dependencies,
  dependencyAffectedTasks,
  dependencyUnblockProposals,
  fileReferences,
  focusSessions,
  goals,
  importRunItems,
  importRuns,
  nextActions,
  notes,
  notificationEvents,
  notifications,
  onboardingStates,
  plans,
  projectActivity,
  projectFiles,
  projectMemberships,
  projectNotes,
  projectReviews,
  projectTaskDispositions,
  projects,
  progressEvents,
  progressProfiles,
  questions,
  sessionCloses,
  skillEvidence,
  skills,
  sourceRecords,
  tasks,
  topics,
  user,
  weeklyReviewCommitments,
  weeklyReviewProcessItems,
  weeklyReviews,
  workstreams,
} from '../db/schema.ts'
import { buildExportPlan, EXPORT_FORMAT, type ExportPlan } from '../domain/data-management.ts'

export type JsonRow = Readonly<Record<string, unknown>>

export type ExportSnapshot = Readonly<{
  format: typeof EXPORT_FORMAT
  formatVersion: 1
  exportId: string
  exportedAt: string
  manifest: ExportPlan
  attribution: Readonly<{
    ownerId: string
    ownerIncluded: boolean
    sharedProjectIds: readonly string[]
    relationshipCollectionsIncluded: readonly string[]
    provenanceCollectionsIncluded: readonly string[]
  }>
  records: Readonly<Record<string, readonly JsonRow[]>>
}>

type ExportRows = Readonly<Record<string, readonly JsonRow[]>>

const RELATIONSHIP_COLLECTIONS = [
  'projectMemberships',
  'nextActions',
  'projectTaskDispositions',
  'projectNotes',
  'projectFiles',
  'dependencyAffectedTasks',
  'dependencyUnblockProposals',
] as const

const PROVENANCE_COLLECTIONS = [
  'captures',
  'importRuns',
  'importRunItems',
  'sourceRecords',
  'captureSuggestions',
  'aiProposals',
  'notes',
  'decisions',
  'projectActivity',
  'agentWorkReports',
  'agentReportCorrelations',
  'agentReportInterpretations',
  'agentReportEvidenceLinks',
  'agentReportDrafts',
  'agentFutureItems',
  'notifications',
  'notificationEvents',
  'agentAuditEvents',
] as const

function ownerOrShared(
  ownerColumn: AnyPgColumn,
  visibilityColumn: AnyPgColumn,
  sharedProjectColumn: AnyPgColumn,
  ownerId: string,
  sharedProjectIds: readonly string[],
): SQL<unknown> {
  const owned = eq(ownerColumn, ownerId)
  if (sharedProjectIds.length === 0) return owned
  return or(
    owned,
    and(
      eq(visibilityColumn, 'shared'),
      inArray(sharedProjectColumn, sharedProjectIds),
    ),
  ) ?? owned
}

async function jsonRows(
  table: AnyPgTable,
  condition: SQL<unknown>,
): Promise<readonly JsonRow[]> {
  const result = await db.execute<{ rows: readonly JsonRow[] | null }>(sql`
    select coalesce(jsonb_agg(to_jsonb(${table})), '[]'::jsonb) as rows
    from ${table}
    where ${condition}
  `)
  return result[0]?.rows ?? []
}

function countRows(rows: ExportRows): Readonly<Record<string, number>> {
  return Object.fromEntries(
    Object.entries(rows).map(([key, value]) => [key, value.length]),
  )
}

async function accessibleProjectScope(ownerId: string): Promise<Readonly<{
  projectIds: readonly string[]
  sharedProjectIds: readonly string[]
}>> {
  const ownedProjects = await db
    .select({ id: projects.id, visibility: projects.visibility })
    .from(projects)
    .where(eq(projects.ownerId, ownerId))
  const memberProjects = await db
    .select({ id: projects.id })
    .from(projectMemberships)
    .innerJoin(projects, eq(projects.id, projectMemberships.projectId))
    .where(
      and(
        eq(projectMemberships.memberId, ownerId),
        eq(projectMemberships.status, 'active'),
        eq(projects.visibility, 'shared'),
        isNull(projects.deletedAt),
      ),
    )
  const projectIds = [...new Set([
    ...ownedProjects.map((project) => project.id),
    ...memberProjects.map((project) => project.id),
  ])]
  const sharedProjectIds = [...new Set([
    ...ownedProjects
      .filter((project) => project.visibility === 'shared')
      .map((project) => project.id),
    ...memberProjects.map((project) => project.id),
  ])]
  return { projectIds, sharedProjectIds }
}

async function loadRows(ownerId: string, projectScope: Awaited<ReturnType<typeof accessibleProjectScope>>): Promise<ExportRows> {
  const { projectIds, sharedProjectIds } = projectScope
  const projectMembershipRows = projectIds.length === 0
    ? []
    : await jsonRows(projectMemberships, inArray(projectMemberships.projectId, projectIds))
  const membershipSource = projectIds.length === 0
    ? []
    : await db
        .select({ memberId: projectMemberships.memberId, invitedBy: projectMemberships.invitedBy, projectOwnerId: projects.ownerId })
        .from(projectMemberships)
        .innerJoin(projects, eq(projects.id, projectMemberships.projectId))
        .where(inArray(projectMemberships.projectId, projectIds))
  const peopleIds = [...new Set([
    ownerId,
    ...membershipSource.flatMap((row) => [row.memberId, row.invitedBy, row.projectOwnerId]),
  ])]
  const taskIds = projectIds.length === 0
    ? []
    : (await db
        .select({ id: tasks.id })
        .from(tasks)
        .where(inArray(tasks.projectId, projectIds)))
        .map((task) => task.id)

  const rows: ExportRows = {
    users: await jsonRows(user, inArray(user.id, peopleIds)),
    captures: await jsonRows(captures, ownerOrShared(captures.ownerId, captures.visibility, captures.sharedProjectId, ownerId, sharedProjectIds)),
    importRuns: await jsonRows(importRuns, ownerOrShared(importRuns.ownerId, importRuns.visibility, importRuns.sharedProjectId, ownerId, sharedProjectIds)),
    importRunItems: await jsonRows(importRunItems, eq(importRunItems.ownerId, ownerId)),
    captureSuggestions: await jsonRows(captureSuggestions, ownerOrShared(captureSuggestions.ownerId, captureSuggestions.visibility, captureSuggestions.sharedProjectId, ownerId, sharedProjectIds)),
    aiProposals: await jsonRows(aiProposals, ownerOrShared(aiProposals.ownerId, aiProposals.visibility, aiProposals.sharedProjectId, ownerId, sharedProjectIds)),
    aiPermissionScopes: await jsonRows(aiPermissionScopes, eq(aiPermissionScopes.ownerId, ownerId)),
    aiAuditEvents: await jsonRows(aiAuditEvents, eq(aiAuditEvents.ownerId, ownerId)),
    agentWorkReports: await jsonRows(agentWorkReports, eq(agentWorkReports.ownerId, ownerId)),
    agentAuditEvents: await jsonRows(agentAuditEvents, eq(agentAuditEvents.ownerId, ownerId)),
    agentAutomationSettings: await jsonRows(agentAutomationSettings, eq(agentAutomationSettings.ownerId, ownerId)),
    agentReportCorrelations: await jsonRows(agentReportCorrelations, eq(agentReportCorrelations.ownerId, ownerId)),
    agentReportInterpretations: await jsonRows(agentReportInterpretations, eq(agentReportInterpretations.ownerId, ownerId)),
    agentReportEvidenceLinks: await jsonRows(agentReportEvidenceLinks, eq(agentReportEvidenceLinks.ownerId, ownerId)),
    agentReportDrafts: await jsonRows(agentReportDrafts, eq(agentReportDrafts.ownerId, ownerId)),
    agentFutureItems: await jsonRows(agentFutureItems, eq(agentFutureItems.ownerId, ownerId)),
    notifications: await jsonRows(notifications, eq(notifications.ownerId, ownerId)),
    notificationEvents: await jsonRows(notificationEvents, eq(notificationEvents.ownerId, ownerId)),
    sourceRecords: await jsonRows(sourceRecords, ownerOrShared(sourceRecords.ownerId, sourceRecords.visibility, sourceRecords.sharedProjectId, ownerId, sharedProjectIds)),
    areas: await jsonRows(areas, ownerOrShared(areas.ownerId, areas.visibility, areas.sharedProjectId, ownerId, sharedProjectIds)),
    goals: await jsonRows(goals, ownerOrShared(goals.ownerId, goals.visibility, goals.sharedProjectId, ownerId, sharedProjectIds)),
    projects: projectIds.length === 0
      ? []
      : await jsonRows(projects, or(eq(projects.ownerId, ownerId), and(eq(projects.visibility, 'shared'), inArray(projects.id, projectIds))) ?? eq(projects.ownerId, ownerId)),
    projectMemberships: projectMembershipRows,
    artifacts: await jsonRows(artifacts, ownerOrShared(artifacts.ownerId, artifacts.visibility, artifacts.sharedProjectId, ownerId, sharedProjectIds)),
    nextActions: projectIds.length === 0 ? [] : await jsonRows(nextActions, inArray(nextActions.projectId, projectIds)),
    plans: await jsonRows(plans, ownerOrShared(plans.ownerId, plans.visibility, plans.sharedProjectId, ownerId, sharedProjectIds)),
    onboardingStates: await jsonRows(onboardingStates, ownerOrShared(onboardingStates.ownerId, onboardingStates.visibility, onboardingStates.sharedProjectId, ownerId, sharedProjectIds)),
    focusSessions: await jsonRows(focusSessions, ownerOrShared(focusSessions.ownerId, focusSessions.visibility, focusSessions.sharedProjectId, ownerId, sharedProjectIds)),
    sessionCloses: await jsonRows(sessionCloses, ownerOrShared(sessionCloses.ownerId, sessionCloses.visibility, sessionCloses.sharedProjectId, ownerId, sharedProjectIds)),
    dailyReviews: await jsonRows(dailyReviews, ownerOrShared(dailyReviews.ownerId, dailyReviews.visibility, dailyReviews.sharedProjectId, ownerId, sharedProjectIds)),
    dailyReviewOpenLoops: await jsonRows(dailyReviewOpenLoops, eq(dailyReviewOpenLoops.ownerId, ownerId)),
    weeklyReviews: await jsonRows(weeklyReviews, ownerOrShared(weeklyReviews.ownerId, weeklyReviews.visibility, weeklyReviews.sharedProjectId, ownerId, sharedProjectIds)),
    weeklyReviewProcessItems: await jsonRows(weeklyReviewProcessItems, eq(weeklyReviewProcessItems.ownerId, ownerId)),
    weeklyReviewCommitments: await jsonRows(weeklyReviewCommitments, eq(weeklyReviewCommitments.ownerId, ownerId)),
    projectReviews: await jsonRows(projectReviews, ownerOrShared(projectReviews.ownerId, projectReviews.visibility, projectReviews.sharedProjectId, ownerId, sharedProjectIds)),
    blockers: await jsonRows(blockers, ownerOrShared(blockers.ownerId, blockers.visibility, blockers.sharedProjectId, ownerId, sharedProjectIds)),
    workstreams: await jsonRows(workstreams, ownerOrShared(workstreams.ownerId, workstreams.visibility, workstreams.sharedProjectId, ownerId, sharedProjectIds)),
    tasks: await jsonRows(tasks, ownerOrShared(tasks.ownerId, tasks.visibility, tasks.sharedProjectId, ownerId, sharedProjectIds)),
    projectTaskDispositions: projectIds.length === 0 ? [] : await jsonRows(projectTaskDispositions, inArray(projectTaskDispositions.projectId, projectIds)),
    projectActivity: projectIds.length === 0 ? [] : await jsonRows(projectActivity, inArray(projectActivity.projectId, projectIds)),
    questions: await jsonRows(questions, ownerOrShared(questions.ownerId, questions.visibility, questions.sharedProjectId, ownerId, sharedProjectIds)),
    decisions: await jsonRows(decisions, ownerOrShared(decisions.ownerId, decisions.visibility, decisions.sharedProjectId, ownerId, sharedProjectIds)),
    dependencies: await jsonRows(dependencies, ownerOrShared(dependencies.ownerId, dependencies.visibility, dependencies.sharedProjectId, ownerId, sharedProjectIds)),
    dependencyAffectedTasks: taskIds.length === 0 ? [] : await jsonRows(dependencyAffectedTasks, inArray(dependencyAffectedTasks.taskId, taskIds)),
    dependencyUnblockProposals: taskIds.length === 0 ? [] : await jsonRows(dependencyUnblockProposals, inArray(dependencyUnblockProposals.taskId, taskIds)),
    notes: await jsonRows(notes, ownerOrShared(notes.ownerId, notes.visibility, notes.sharedProjectId, ownerId, sharedProjectIds)),
    fileReferences: await jsonRows(fileReferences, ownerOrShared(fileReferences.ownerId, fileReferences.visibility, fileReferences.sharedProjectId, ownerId, sharedProjectIds)),
    projectNotes: projectIds.length === 0 ? [] : await jsonRows(projectNotes, inArray(projectNotes.projectId, projectIds)),
    projectFiles: projectIds.length === 0 ? [] : await jsonRows(projectFiles, inArray(projectFiles.projectId, projectIds)),
    topics: await jsonRows(topics, ownerOrShared(topics.ownerId, topics.visibility, topics.sharedProjectId, ownerId, sharedProjectIds)),
    contextSuggestionDismissals: await jsonRows(contextSuggestionDismissals, eq(contextSuggestionDismissals.ownerId, ownerId)),
    progressProfiles: await jsonRows(progressProfiles, ownerOrShared(progressProfiles.ownerId, progressProfiles.visibility, progressProfiles.sharedProjectId, ownerId, sharedProjectIds)),
    progressEvents: await jsonRows(progressEvents, ownerOrShared(progressEvents.ownerId, progressEvents.visibility, progressEvents.sharedProjectId, ownerId, sharedProjectIds)),
    skills: await jsonRows(skills, ownerOrShared(skills.ownerId, skills.visibility, skills.sharedProjectId, ownerId, sharedProjectIds)),
    skillEvidence: await jsonRows(skillEvidence, eq(skillEvidence.ownerId, ownerId)),
    commercialEntitlements: await jsonRows(commercialEntitlements, eq(commercialEntitlements.ownerId, ownerId)),
    checkoutSessions: await jsonRows(checkoutSessions, eq(checkoutSessions.ownerId, ownerId)),
    dataExports: (await jsonRows(dataExports, eq(dataExports.ownerId, ownerId))).map(({ payload: _payload, ...metadata }) => metadata),
    dataDeletionRequests: await jsonRows(dataDeletionRequests, eq(dataDeletionRequests.ownerId, ownerId)),
    dataDeletionAuditEvents: await jsonRows(dataDeletionAuditEvents, eq(dataDeletionAuditEvents.ownerId, ownerId)),
  }

  return rows
}

export async function createExportSnapshot(ownerId: string, exportId: string): Promise<ExportSnapshot> {
  const projectScope = await accessibleProjectScope(ownerId)
  const rows = await loadRows(ownerId, projectScope)
  const exportedAt = new Date().toISOString()
  const manifest = buildExportPlan({
    ownerId,
    sharedProjectIds: projectScope.sharedProjectIds,
    objectCounts: countRows(rows),
    generatedAt: new Date(exportedAt),
  })
  return {
    format: EXPORT_FORMAT,
    formatVersion: 1,
    exportId,
    exportedAt,
    manifest,
    attribution: {
      ownerId,
      ownerIncluded: true,
      sharedProjectIds: projectScope.sharedProjectIds,
      relationshipCollectionsIncluded: RELATIONSHIP_COLLECTIONS,
      provenanceCollectionsIncluded: PROVENANCE_COLLECTIONS,
    },
    records: rows,
  }
}

export async function exportPlanForOwner(ownerId: string): Promise<ExportPlan> {
  const projectScope = await accessibleProjectScope(ownerId)
  const rows = await loadRows(ownerId, projectScope)
  return buildExportPlan({
    ownerId,
    sharedProjectIds: projectScope.sharedProjectIds,
    objectCounts: countRows(rows),
    generatedAt: new Date(),
  })
}

export async function getExportRecord(ownerId: string, exportId: string) {
  return db.query.dataExports.findFirst({
    where: (row, { and: all, eq: equals }) => all(eq(row.id, exportId), equals(row.ownerId, ownerId)),
  })
}
