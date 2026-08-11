import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentReportCorrelations,
  agentWorkReports,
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

async function ownerProjects(tx: Transaction, ownerId: string) {
  return tx
    .select()
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), eq(projects.visibility, 'private'), isNull(projects.deletedAt)))
}

async function ownerTasks(tx: Transaction, ownerId: string, projectIds: readonly string[]) {
  if (projectIds.length === 0) return []
  return tx
    .select({
      projectId: tasks.projectId,
      action: tasks.action,
      definitionOfDone: tasks.definitionOfDone,
      status: tasks.status,
    })
    .from(tasks)
    .where(and(
      eq(tasks.ownerId, ownerId),
      inArray(tasks.projectId, projectIds),
      isNull(tasks.deletedAt),
    ))
}

async function processReport(report: typeof agentWorkReports.$inferSelect): Promise<boolean> {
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
    const projectIds = projectRows.map((project) => project.id)
    const taskRows = await ownerTasks(tx, report.ownerId, projectIds)
    const correlation = correlateAgentReport({
      body: report.body,
      repositoryRoot: report.sourceMetadata.repositoryRoot,
      projects: projectRows,
      tasks: taskRows,
    })
    const [createdCorrelation] = await tx
      .insert(agentReportCorrelations)
      .values({
        reportId: report.id,
        ownerId: report.ownerId,
        visibility: 'private',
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

    const selectedProjectRow = correlation.kind === 'matched'
      ? projectRows.find((project) => project.id === correlation.projectId) ?? null
      : null
    const project = selectedProjectRow ? projectForCorrelation(selectedProjectRow) : null
    await persistReportedFutureItems({
      tx,
      report,
      correlationId: createdCorrelation.id,
      projectId: project?.id ?? null,
      matched: correlation.kind === 'matched',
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
  for (const report of reports) await processReport(report)
}
