import { db } from '../db/client.ts'
import type { AgentAutomationRule, AgentCorrelation } from '../domain/agent-report-continuity.ts'
import { buildAgentReportInterpretations } from '../domain/agent-report-interpretation.ts'
import type { AgentWorkReport } from '../db/schema.ts'
import { persistOutcome } from './agent-report-continuity-outcomes.ts'
import type { ContinuityProject } from './agent-report-continuity-persistence.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function persistReportInterpretations(input: Readonly<{
  tx: Transaction
  report: AgentWorkReport
  correlationId: string
  correlation: AgentCorrelation
  project: ContinuityProject | null
  enabledRules: readonly AgentAutomationRule[]
  now: Date
}>): Promise<void> {
  const outcomes = buildAgentReportInterpretations({
    body: input.report.body,
    correlation: input.correlation,
    project: input.project,
    enabledRules: input.enabledRules,
  })
  for (const outcome of outcomes) {
    await persistOutcome(input.tx, {
      report: input.report,
      correlationId: input.correlationId,
      project: input.project,
      outcome,
      now: input.now,
    })
  }
}
