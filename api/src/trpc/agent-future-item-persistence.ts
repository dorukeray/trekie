import { db } from '../db/client.ts'
import {
  agentFutureItems,
  agentReportInterpretations,
  type AgentFutureItem,
  type AgentWorkReport,
} from '../db/schema.ts'
import type { WorkReportBody } from '../domain/agent-work-report.ts'
import { recordContinuityAudit } from './agent-report-continuity-persistence.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
type ReportedFutureItem = NonNullable<WorkReportBody['future_items']>[number]

function futureItemValues(item: ReportedFutureItem) {
  return {
    kind: item.kind,
    title: item.title,
    description: item.description,
    agentPriority: item.agent_priority,
    priorityRationale: item.priority_rationale,
    expectedValue: item.expected_value,
    consequenceIfIgnored: item.consequence_if_ignored,
    urgency: item.urgency,
    estimatedEffort: item.estimated_effort,
    confidence: item.confidence,
  }
}

export async function persistReportedFutureItems(input: Readonly<{
  tx: Transaction
  report: AgentWorkReport
  correlationId: string
  projectId: string | null
  matched: boolean
  visibility: 'private' | 'shared'
  sharedProjectId: string | null
  now: Date
}>): Promise<readonly AgentFutureItem[]> {
  const items = input.report.body.future_items ?? []
  const created: AgentFutureItem[] = []
  for (const item of items) {
    const [row] = await input.tx
      .insert(agentFutureItems)
      .values({
        reportId: input.report.id,
        correlationId: input.correlationId,
        ownerId: input.report.ownerId,
        projectId: input.projectId,
        visibility: input.visibility,
        sharedProjectId: input.sharedProjectId,
        origin: 'integration',
        revision: 1,
        ...futureItemValues(item),
        status: input.matched ? 'correlated' : 'reported',
        createdAt: input.now,
        updatedAt: input.now,
      })
      .returning()
    if (!row) throw new Error('The Work Report future item could not be persisted.')
    created.push(row)
  }
  return created
}

export type FutureItemInterpretationInput = Readonly<{
  ownerId: string
  reportId: string
  correlationId: string | null
  projectId: string | null
  futureItemId: string
  kind: 'draft' | 'proposed' | 'preserved'
  title: string
  summary: string
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  payload?: Readonly<Record<string, unknown>>
  proposalId?: string | null
  visibility?: 'private' | 'shared'
  sharedProjectId?: string | null
  now: Date
}>

export async function insertFutureItemInterpretation(
  tx: Transaction,
  input: FutureItemInterpretationInput,
): Promise<typeof agentReportInterpretations.$inferSelect> {
  const [created] = await tx
    .insert(agentReportInterpretations)
    .values({
      reportId: input.reportId,
      ownerId: input.ownerId,
      visibility: input.visibility ?? 'private',
      sharedProjectId: input.sharedProjectId ?? null,
      correlationId: input.correlationId,
      projectId: input.projectId,
      kind: input.kind,
      automationRule: null,
      title: input.title,
      summary: input.summary,
      recommendation: input.recommendation,
      reason: input.reason,
      evidence: input.evidence,
      effect: input.effect,
      reversal: input.reversal,
      evidenceRefs: [],
      payload: { futureItemId: input.futureItemId, ...(input.payload ?? {}) },
      proposalId: input.proposalId ?? null,
      activityId: null,
      createdAt: input.now,
    })
    .returning()
  if (!created) throw new Error('The future item interpretation could not be persisted.')
  await recordContinuityAudit(tx, {
    ownerId: input.ownerId,
    reportId: input.reportId,
    eventType: 'interpretation_created',
    result: input.kind,
    metadata: { interpretationId: created.id, futureItemId: input.futureItemId, projectId: input.projectId },
  })
  return created
}
