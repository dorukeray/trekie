import type { CorrelationProject } from '../domain/agent-report-continuity.ts'
import type { AgentInterpretation } from '../domain/agent-report-interpretation.ts'
import { db } from '../db/client.ts'
import {
  agentAuditEvents,
  agentReportInterpretations,
  projects,
} from '../db/schema.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type ContinuityProject = CorrelationProject & Readonly<{
  revision: number
  sharedProjectId: string | null
}>

export function projectForCorrelation(row: typeof projects.$inferSelect): ContinuityProject {
  return {
    id: row.id,
    name: row.name,
    purpose: row.purpose,
    desiredResult: row.desiredResult,
    definitionOfDone: row.definitionOfDone,
    status: row.status,
    visibility: row.visibility,
    revision: row.revision,
    sharedProjectId: row.sharedProjectId,
  }
}

export function recordContinuityAudit(
  tx: Transaction,
  input: Readonly<{
    ownerId: string
    reportId?: string | null
    eventType: (typeof agentAuditEvents)['eventType']['enumValues'][number]
    result: string
    reason?: string
    metadata?: Readonly<Record<string, unknown>>
  }>,
): Promise<unknown> {
  return tx.insert(agentAuditEvents).values({
    ownerId: input.ownerId,
    reportId: input.reportId ?? null,
    eventType: input.eventType,
    result: input.result,
    reason: input.reason ?? null,
    metadata: input.metadata,
  })
}

export function preservedOutcome(
  outcome: AgentInterpretation,
  reason: string,
): AgentInterpretation {
  return {
    ...outcome,
    kind: 'preserved',
    title: 'Report preserved without an automatic change',
    recommendation: 'Review the Report before changing Project state.',
    reason,
    effect: 'No Project, Task, status, priority, deadline, or Decision state was changed.',
    reversal: 'The owner can review the immutable Report and choose an explicit next action.',
    rule: null,
    draft: null,
    proposal: null,
  }
}

export async function insertInterpretation(
  tx: Transaction,
  input: Readonly<{
    ownerId: string
    reportId: string
    correlationId: string
    projectId: string | null
    outcome: AgentInterpretation
    proposalId: string | null
    activityId: string | null
    visibility: 'private' | 'shared'
    sharedProjectId: string | null
    now: Date
  }>,
): Promise<typeof agentReportInterpretations.$inferSelect> {
  const [created] = await tx
    .insert(agentReportInterpretations)
    .values({
      reportId: input.reportId,
      ownerId: input.ownerId,
      visibility: input.visibility,
      sharedProjectId: input.sharedProjectId,
      correlationId: input.correlationId,
      projectId: input.projectId,
      kind: input.outcome.kind,
      automationRule: input.outcome.rule,
      title: input.outcome.title,
      summary: input.outcome.summary,
      recommendation: input.outcome.recommendation,
      reason: input.outcome.reason,
      evidence: input.outcome.evidence,
      effect: input.outcome.effect,
      reversal: input.outcome.reversal,
      evidenceRefs: input.outcome.evidenceRefs,
      payload: input.outcome.draft
        ? { title: input.outcome.draft.title, content: input.outcome.draft.content }
        : input.outcome.proposal
          ? { actionType: input.outcome.proposal.actionType, agentPriority: input.outcome.proposal.agentPriority }
          : null,
      proposalId: input.proposalId,
      activityId: input.activityId,
      createdAt: input.now,
    })
    .returning()
  if (!created) throw new Error('The Work Report interpretation could not be persisted.')
  await recordContinuityAudit(tx, {
    ownerId: input.ownerId,
    reportId: input.reportId,
    eventType: 'interpretation_created',
    result: input.outcome.kind,
    metadata: {
      interpretationId: created.id,
      correlationId: input.correlationId,
      projectId: input.projectId,
      automationRule: input.outcome.rule,
    },
  })
  return created
}
