import { and, eq } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { agentAutomationSettings } from '../db/schema.ts'
import {
  AGENT_AUTOMATION_RULES,
  type AgentAutomationRule,
} from '../domain/agent-report-continuity.ts'
import { recordContinuityAudit } from './agent-report-continuity-persistence.ts'
import { AgentContinuityError } from './agent-report-continuity-errors.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function loadEnabledAgentAutomationRules(ownerId: string, tx: Transaction | typeof db): Promise<readonly AgentAutomationRule[]> {
  const rows = await tx
    .select({ rule: agentAutomationSettings.rule, enabled: agentAutomationSettings.enabled })
    .from(agentAutomationSettings)
    .where(eq(agentAutomationSettings.ownerId, ownerId))
  return rows.filter((row) => row.enabled !== 0).map((row) => row.rule)
}

export async function setAgentAutomationRule(input: Readonly<{
  ownerId: string
  rule: AgentAutomationRule
  enabled: boolean
  expectedRevision: number
}>): Promise<Readonly<{ rule: AgentAutomationRule; enabled: boolean; revision: number }>> {
  if (!AGENT_AUTOMATION_RULES.includes(input.rule)) {
    throw new AgentContinuityError('bad_request', 'That continuity rule is not available.')
  }
  const current = await db
    .select()
    .from(agentAutomationSettings)
    .where(and(eq(agentAutomationSettings.ownerId, input.ownerId), eq(agentAutomationSettings.rule, input.rule)))
    .limit(1)
    .then((rows) => rows[0] ?? null)
  if (current && current.revision !== input.expectedRevision) {
    throw new AgentContinuityError('conflict', 'Continuity rules changed in another window. Reload before updating.')
  }
  if (!current && input.expectedRevision !== 1) {
    throw new AgentContinuityError('conflict', 'Continuity rules changed in another window. Reload before updating.')
  }

  const now = new Date()
  return db.transaction(async (tx) => {
    const row = current
      ? (await tx
          .update(agentAutomationSettings)
          .set({ enabled: input.enabled ? 1 : 0, revision: current.revision + 1, updatedAt: now })
          .where(and(eq(agentAutomationSettings.id, current.id), eq(agentAutomationSettings.revision, current.revision)))
          .returning())[0]
      : (await tx
          .insert(agentAutomationSettings)
          .values({ ownerId: input.ownerId, rule: input.rule, enabled: input.enabled ? 1 : 0, revision: 1, createdAt: now, updatedAt: now })
          .returning())[0]
    if (!row) throw new AgentContinuityError('conflict', 'Continuity rules changed in another window. Reload before updating.')
    await recordContinuityAudit(tx, {
      ownerId: input.ownerId,
      eventType: 'automation_rule_changed',
      result: input.enabled ? 'enabled' : 'disabled',
      reason: input.rule,
      metadata: { rule: input.rule, enabled: input.enabled, revision: row.revision },
    })
    return { rule: row.rule, enabled: row.enabled !== 0, revision: row.revision }
  })
}
