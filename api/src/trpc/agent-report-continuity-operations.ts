import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentReportCorrelations,
  agentAuditEvents,
  agentWorkReports,
  projectMemberships,
  projects,
  tasks,
} from '../db/schema.ts'
import { correlateAgentReport } from '../domain/agent-report-continuity.ts'
import {
  projectForCorrelation,
  recordContinuityAudit,
} from './agent-report-continuity-persistence.ts'
import { persistReportInterpretations } from './agent-report-continuity-interpretations.ts'
import { loadEnabledAgentAutomationRules } from './agent-report-continuity-automation.ts'
import { persistReportedFutureItems } from './agent-future-item-persistence.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
const simulatedInterpretationFailures = new Set<string>()

async function ownerProjects(tx: Transaction, ownerId: string) {
  const owned = await tx
    .select()
    .from(projects)
    .where(and(
      eq(projects.ownerId, ownerId),
      inArray(projects.status, ['active', 'waiting', 'blocked', 'paused', 'planned']),
      isNull(projects.deletedAt),
    ))

  const memberships = await tx
    .select({ project: projects })
    .from(projectMemberships)
    .innerJoin(projects, eq(projects.id, projectMemberships.projectId))
    .where(and(
      eq(projectMemberships.memberId, ownerId),
      eq(projectMemberships.status, 'active'),
      eq(projects.visibility, 'shared'),
      inArray(projects.status, ['active', 'waiting', 'blocked', 'paused', 'planned']),
      isNull(projects.deletedAt),
    ))

  const uniqueProjects = new Map(owned.map((project) => [project.id, project]))
  for (const membership of memberships) uniqueProjects.set(membership.project.id, membership.project)
  return [...uniqueProjects.values()]
}

async function ownerTasks(
  tx: Transaction,
  ownerId: string,
  projectRows: readonly (typeof projects.$inferSelect)[],
) {
  const projectIds = projectRows.map((project) => project.id)
  if (projectIds.length === 0) return []
  const sharedProjectIds = projectRows
    .filter((project) => project.visibility === 'shared')
    .map((project) => project.sharedProjectId ?? project.id)
  const taskOwnerScope = sharedProjectIds.length > 0
    ? or(
        eq(tasks.ownerId, ownerId),
        and(
          eq(tasks.visibility, 'shared'),
          inArray(tasks.sharedProjectId, sharedProjectIds),
        ),
      )
    : eq(tasks.ownerId, ownerId)
  return tx
    .select({
      projectId: tasks.projectId,
      action: tasks.action,
      definitionOfDone: tasks.definitionOfDone,
      status: tasks.status,
    })
    .from(tasks)
    .where(and(
      inArray(tasks.projectId, projectIds),
      isNull(tasks.deletedAt),
      taskOwnerScope,
    ))
}

async function processReport(report: typeof agentWorkReports.$inferSelect): Promise<boolean> {
  const testFailure = process.env.TREKIE_TEST_MODE === 'true' &&
    process.env.TREKIE_TEST_INTERPRETATION_FAILURE_ONCE === 'true' &&
    report.body.summary.includes('[trekie-test:interpretation-failure-once]')
  if (testFailure && !simulatedInterpretationFailures.has(report.id)) {
    simulatedInterpretationFailures.add(report.id)
    throw new Error('Simulated transient interpretation failure.')
  }
  const now = new Date()
  return db.transaction(async (tx) => {
    const [locked] = await tx
      .update(agentWorkReports)
      .set({ status: 'interpreted', revision: report.revision + 1, updatedAt: now })
      .where(and(
        eq(agentWorkReports.id, report.id),
        eq(agentWorkReports.ownerId, report.ownerId),
        isNull(agentWorkReports.deletedAt),
        or(
          eq(agentWorkReports.status, 'pending_interpretation'),
          eq(agentWorkReports.status, 'accepted'),
        ),
      ))
      .returning({ id: agentWorkReports.id })
    if (!locked) return false

    const projectRows = await ownerProjects(tx, report.ownerId)
    const taskRows = await ownerTasks(tx, report.ownerId, projectRows)
    const correlation = correlateAgentReport({
      body: report.body,
      repositoryRoot: report.sourceMetadata.repositoryRoot,
      projects: projectRows,
      tasks: taskRows,
    })
    const selectedProjectRow = correlation.kind === 'matched'
      ? projectRows.find((project) => project.id === correlation.projectId) ?? null
      : null
    const sharedProjectId = selectedProjectRow?.visibility === 'shared'
      ? selectedProjectRow.sharedProjectId ?? selectedProjectRow.id
      : null
    const shared = selectedProjectRow?.visibility === 'shared'
    const [createdCorrelation] = await tx
      .insert(agentReportCorrelations)
      .values({
        reportId: report.id,
        ownerId: report.ownerId,
        visibility: shared ? 'shared' : 'private',
        sharedProjectId,
        origin: 'integration',
        revision: 1,
        kind: correlation.kind,
        projectId: correlation.kind === 'matched' ? correlation.projectId : null,
        candidateProjectIds: correlation.candidateProjectIds,
        score: correlation.score,
        reason: correlation.reason,
        createdAt: now,
      })
      .returning()
    if (!createdCorrelation) throw new Error('The Work Report correlation could not be persisted.')

    await recordContinuityAudit(tx, {
      ownerId: report.ownerId,
      reportId: report.id,
      eventType: 'correlation_created',
      result: correlation.kind,
      reason: correlation.reason,
      metadata: {
        correlationId: createdCorrelation.id,
        candidateProjectIds: correlation.candidateProjectIds,
        score: correlation.score,
      },
    })

    const project = selectedProjectRow ? projectForCorrelation(selectedProjectRow) : null
    await tx
      .update(agentWorkReports)
      .set({
        visibility: shared ? 'shared' : 'private',
        sharedProjectId,
        revision: report.revision + 2,
        updatedAt: now,
      })
      .where(eq(agentWorkReports.id, report.id))
    await persistReportedFutureItems({
      tx,
      report,
      correlationId: createdCorrelation.id,
      projectId: project?.id ?? null,
      matched: correlation.kind === 'matched',
      visibility: shared ? 'shared' : 'private',
      sharedProjectId,
      now,
    })
    const rules = await loadEnabledAgentAutomationRules(report.ownerId, tx)
    await persistReportInterpretations({
      tx,
      report,
      correlationId: createdCorrelation.id,
      correlation,
      project,
      enabledRules: rules,
      now,
    })
    return true
  })
}

async function recordInterpretationRetry(report: typeof agentWorkReports.$inferSelect): Promise<void> {
  try {
    await db.insert(agentAuditEvents).values({
      ownerId: report.ownerId,
      reportId: report.id,
      eventType: 'interpretation_failed',
      result: 'retrying',
      reason: 'temporary_interpretation_failure',
      metadata: { reportRevision: report.revision },
    })
  } catch {
    return
  }
}

export async function interpretPendingAgentReports(ownerId: string): Promise<void> {
  const reports = await db
    .select()
    .from(agentWorkReports)
    .where(and(
      eq(agentWorkReports.ownerId, ownerId),
      isNull(agentWorkReports.deletedAt),
      or(
        eq(agentWorkReports.status, 'pending_interpretation'),
        eq(agentWorkReports.status, 'accepted'),
      ),
    ))
    .orderBy(desc(agentWorkReports.submittedAt), desc(agentWorkReports.id))
    .limit(50)
  for (const report of reports) {
    try {
      await processReport(report)
    } catch {
      await recordInterpretationRetry(report)
    }
  }
}
