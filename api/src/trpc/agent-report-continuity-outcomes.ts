import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentReportDrafts,
  agentReportEvidenceLinks,
  projectActivity,
  projects,
  type AgentWorkReport,
} from '../db/schema.ts'
import type { AgentInterpretation } from '../domain/agent-report-interpretation.ts'
import {
  insertInterpretation,
  preservedOutcome,
  recordContinuityAudit,
  type ContinuityProject,
} from './agent-report-continuity-persistence.ts'
import { insertAiProposal } from './ai-activity-store.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function persistOutcome(
  tx: Transaction,
  input: Readonly<{
    report: AgentWorkReport
    correlationId: string
    project: ContinuityProject | null
    outcome: AgentInterpretation
    now: Date
  }>,
): Promise<void> {
  let outcome = input.outcome
  let activityId: string | null = null
  let proposalId: string | null = null

  if (outcome.kind === 'applied' && outcome.rule === 'update_last_progress' && input.project) {
    const projectScope = input.project.visibility === 'shared'
      ? and(
          eq(projects.visibility, 'shared'),
          eq(projects.sharedProjectId, input.project.sharedProjectId ?? input.project.id),
        )
      : and(
          eq(projects.ownerId, input.report.ownerId),
          eq(projects.visibility, 'private'),
        )
    const [updated] = await tx
      .update(projects)
      .set({
        lastProgressAt: input.now,
        lastProgressSummary: input.report.body.summary,
        revision: input.project.revision + 1,
        updatedAt: input.now,
      })
      .where(and(
        eq(projects.id, input.project.id),
        projectScope,
        isNull(projects.deletedAt),
        eq(projects.revision, input.project.revision),
      ))
      .returning({ id: projects.id })
    if (!updated) outcome = preservedOutcome(outcome, 'The Project changed before the guarded last-progress update; no stale write was applied.')
  }

  if (outcome.kind === 'applied' && outcome.rule === 'append_activity' && input.project) {
    const [activity] = await tx
      .insert(projectActivity)
      .values({
        ownerId: input.report.ownerId,
        projectId: input.project.id,
        type: 'agent_report',
        description: `Work Report activity: ${input.report.body.summary}`,
        sourceReportId: input.report.id,
        createdAt: input.now,
      })
      .returning({ id: projectActivity.id })
    if (!activity) throw new Error('The Work Report Activity entry could not be persisted.')
    activityId = activity.id
  }

  if (outcome.kind === 'proposed' && input.project && outcome.proposal) {
    const proposal = await insertAiProposal(tx, {
      ownerId: input.report.ownerId,
      visibility: input.project.visibility,
      sharedProjectId: input.project.visibility === 'shared'
        ? input.project.sharedProjectId ?? input.project.id
        : null,
      scope: 'reviews',
      actionType: outcome.proposal.actionType,
      targetType: 'project',
      targetId: input.project.id,
      targetRevision: input.project.revision,
      targetLabel: input.project.name,
      affectedObjects: [
        { type: 'work_report', id: input.report.id, label: 'Work Report' },
        { type: 'project', id: input.project.id, label: input.project.name },
      ],
      recommendation: outcome.recommendation,
      reason: outcome.reason,
      evidence: outcome.evidence,
      effect: outcome.effect,
      reversal: outcome.reversal,
      sourceReportId: input.report.id,
      status: 'presented',
      origin: 'integration',
    })
    proposalId = proposal.id
  }

  if (outcome.kind === 'applied' && !input.project) outcome = preservedOutcome(outcome, 'The private Project was no longer available; no automatic change was applied.')
  if (outcome.kind === 'draft' && !input.project) outcome = preservedOutcome(outcome, 'The private Project was no longer available; the draft was not created.')
  if (outcome.kind === 'proposed' && !input.project) outcome = preservedOutcome(outcome, 'The private Project was no longer available; no proposal was created.')

  const interpretation = await insertInterpretation(tx, {
    ownerId: input.report.ownerId,
    reportId: input.report.id,
    correlationId: input.correlationId,
    projectId: outcome.projectId,
    outcome,
    proposalId,
    activityId,
    visibility: input.project?.visibility ?? 'private',
    sharedProjectId: input.project?.visibility === 'shared'
      ? input.project.sharedProjectId ?? input.project.id
      : null,
    now: input.now,
  })

  if (outcome.kind === 'applied' && outcome.rule === 'link_evidence' && input.project) {
    for (const reference of outcome.evidenceRefs) {
      await tx.insert(agentReportEvidenceLinks).values({
        reportId: input.report.id,
        interpretationId: interpretation.id,
        ownerId: input.report.ownerId,
        projectId: input.project.id,
        reference,
        evidenceType: 'repository_reference',
        summary: input.report.body.summary,
        createdAt: input.now,
      })
    }
  }

  if (outcome.kind === 'draft' && input.project && outcome.draft) {
    await tx.insert(agentReportDrafts).values({
      reportId: input.report.id,
      interpretationId: interpretation.id,
      ownerId: input.report.ownerId,
      projectId: input.project.id,
      title: outcome.draft.title,
      content: outcome.draft.content,
      createdAt: input.now,
      updatedAt: input.now,
    })
  }

  if (outcome.kind === 'applied' || outcome.kind === 'draft') {
    await recordContinuityAudit(tx, {
      ownerId: input.report.ownerId,
      reportId: input.report.id,
      eventType: 'low_risk_applied',
      result: outcome.kind,
      metadata: { interpretationId: interpretation.id, rule: outcome.rule, projectId: outcome.projectId },
    })
  }
  if (outcome.kind === 'proposed' && proposalId) {
    await recordContinuityAudit(tx, {
      ownerId: input.report.ownerId,
      reportId: input.report.id,
      eventType: 'proposal_created',
      result: 'presented',
      metadata: { interpretationId: interpretation.id, proposalId, projectId: outcome.projectId },
    })
  }
}
