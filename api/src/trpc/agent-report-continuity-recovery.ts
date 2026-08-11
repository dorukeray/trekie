import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentReportCorrelations,
  agentWorkReports,
  projects,
} from '../db/schema.ts'
import { AgentContinuityError } from './agent-report-continuity-errors.ts'
import { loadEnabledAgentAutomationRules } from './agent-report-continuity-automation.ts'
import { persistReportInterpretations } from './agent-report-continuity-interpretations.ts'
import { projectForCorrelation, recordContinuityAudit } from './agent-report-continuity-persistence.ts'

export async function recoverAgentReport(input: Readonly<{
  ownerId: string
  reportId: string
  projectId: string
  expectedCorrelationRevision: number
  expectedProjectRevision: number
}>): Promise<Readonly<{ reportId: string; correlationId: string; projectId: string }>> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const [report] = await tx
      .select()
      .from(agentWorkReports)
      .where(and(eq(agentWorkReports.id, input.reportId), eq(agentWorkReports.ownerId, input.ownerId), isNull(agentWorkReports.deletedAt)))
      .limit(1)
    if (!report) throw new AgentContinuityError('not_found', 'That Work Report could not be found.')

    const [currentCorrelation] = await tx
      .select()
      .from(agentReportCorrelations)
      .where(and(eq(agentReportCorrelations.reportId, input.reportId), eq(agentReportCorrelations.ownerId, input.ownerId)))
      .orderBy(desc(agentReportCorrelations.createdAt), desc(agentReportCorrelations.id))
      .limit(1)
    if (!currentCorrelation) throw new AgentContinuityError('not_found', 'This Work Report has no recoverable correlation.')
    if (currentCorrelation.revision !== input.expectedCorrelationRevision) throw new AgentContinuityError('conflict', 'This Work Report changed. Reload before recovering it.')
    if (currentCorrelation.kind === 'matched') throw new AgentContinuityError('bad_request', 'This Work Report is already correlated to a Project.')

    const [projectRow] = await tx
      .select()
      .from(projects)
      .where(and(
        eq(projects.id, input.projectId),
        eq(projects.ownerId, input.ownerId),
        eq(projects.visibility, 'private'),
        inArray(projects.status, ['active', 'waiting', 'blocked', 'paused', 'planned']),
        isNull(projects.deletedAt),
      ))
      .limit(1)
    if (!projectRow) throw new AgentContinuityError('not_found', 'That private Project is no longer available.')
    if (projectRow.revision !== input.expectedProjectRevision) throw new AgentContinuityError('conflict', 'That Project changed. Reload before recovering the Report.')

    const reason = 'Owner explicitly recovered this Report into the selected private Project.'
    const [createdCorrelation] = await tx
      .insert(agentReportCorrelations)
      .values({
        reportId: report.id,
        ownerId: input.ownerId,
        visibility: 'private',
        origin: 'user',
        revision: currentCorrelation.revision + 1,
        kind: 'matched',
        projectId: projectRow.id,
        candidateProjectIds: [projectRow.id],
        score: currentCorrelation.score,
        reason,
        supersedesId: currentCorrelation.id,
        createdAt: now,
      })
      .returning()
    if (!createdCorrelation) throw new Error('The recovered Work Report correlation could not be persisted.')

    await persistReportInterpretations({
      tx,
      report,
      correlationId: createdCorrelation.id,
      correlation: { kind: 'matched', projectId: projectRow.id, candidateProjectIds: [projectRow.id], score: currentCorrelation.score, reason },
      project: projectForCorrelation(projectRow),
      enabledRules: await loadEnabledAgentAutomationRules(input.ownerId, tx),
      now,
    })
    await recordContinuityAudit(tx, {
      ownerId: input.ownerId,
      reportId: report.id,
      eventType: 'unmatched_recovered',
      result: 'matched',
      reason: 'owner_selected_project',
      metadata: { correlationId: createdCorrelation.id, projectId: projectRow.id },
    })
    return { reportId: report.id, correlationId: createdCorrelation.id, projectId: projectRow.id }
  })
}
