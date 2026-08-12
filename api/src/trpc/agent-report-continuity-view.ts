import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentAutomationSettings,
  agentFutureItems,
  agentReportCorrelations,
  agentReportDrafts,
  agentReportEvidenceLinks,
  agentReportInterpretations,
  agentWorkReports,
  aiProposals,
  projects,
} from '../db/schema.ts'
import {
  AGENT_AUTOMATION_RULES,
  AGENT_AUTOMATION_RULE_DESCRIPTIONS,
  AGENT_AUTOMATION_RULE_LABELS,
} from '../domain/agent-report-continuity.ts'
import type { WorkReportBody } from '../domain/agent-work-report.ts'
import { WorkReportQueueError, workReportQueue, type QueuedWorkReportView } from '../mcp/queue.ts'
import { interpretPendingAgentReports } from './agent-report-continuity-operations.ts'

type ProjectView = Readonly<{ id: string; name: string; status: string; revision: number }>

export type AgentReportInboxItem = Readonly<{
  reportId: string
  status: string
  submittedAt: string
  client: string
  device: string
  repositoryRoot: string
  workspaceRoot: string
  worktree: string
  branch: string | null
  commit: string | null
  body: WorkReportBody
  futureItems: readonly Readonly<{
    id: string
    kind: string
    title: string
    description: string
    agentPriority: number
    priorityRationale: string
    expectedValue: string
    consequenceIfIgnored: string
    urgency: string
    estimatedEffort: string
    confidence: string
    status: string
    resolution: string
    resolutionReason: string | null
    revision: number
    project: ProjectView | null
    draft: Readonly<{ id: string; title: string; content: string; revision: number }> | null
    proposal: Readonly<{
      id: string
      status: string
      revision: number
      targetLabel: string
      recommendation: string
      reason: string
      evidence: string
      effect: string
      reversal: string
      desiredStatus: string | null
    }> | null
    notificationId: string | null
  }>[]
  correlation: Readonly<{
    kind: 'pending' | 'matched' | 'candidates' | 'unmatched'
    visibility: 'private' | 'shared'
    revision: number
    project: ProjectView | null
    candidates: readonly ProjectView[]
    reason: string
  }>
  interpretations: readonly Readonly<{
    id: string
    kind: string
    title: string
    summary: string
    recommendation: string
    reason: string
    evidence: string
    effect: string
    reversal: string
    rule: string | null
    evidenceRefs: readonly string[]
    projectId: string | null
    agentPriority: number | null
    proposal: Readonly<{ id: string; status: string; revision: number; targetLabel: string }> | null
    draft: Readonly<{ id: string; title: string; content: string; revision: number }> | null
  }>[]
}>

export type AgentCenterView = Readonly<{
  queuedReports: readonly QueuedWorkReportView[]
  queueState: 'available' | 'unavailable'
  queueError: string | null
  connections: readonly Readonly<{
    id: string
    client: string
    device: string
    allowedRoots: readonly string[]
    status: string
    credentialFingerprint: string
    issuedAt: string
    expiresAt: string
    revision: number
    lastReceiptAt: string | null
  }>[]
  receipts: readonly Readonly<{
    reportId: string
    status: string
    submittedAt: string
    client: string
    device: string
    repositoryRoot: string
    workspaceRoot: string
    worktree: string
    branch: string | null
    commit: string | null
  }>[]
  reports: readonly AgentReportInboxItem[]
  availableProjects: readonly ProjectView[]
  automationRules: readonly Readonly<{
    rule: (typeof AGENT_AUTOMATION_RULES)[number]
    label: string
    description: string
    enabled: boolean
    revision: number
  }>[]
  denials: readonly Readonly<{ id: string; reason: string | null; createdAt: string }>[]
}>

function iso(value: Date | null): string | null {
  return value?.toISOString() ?? null
}

function numericPriority(payload: Readonly<Record<string, unknown>> | null): number | null {
  const value = payload?.agentPriority
  return typeof value === 'number' ? value : null
}

export async function loadAgentCenter(ownerId: string): Promise<AgentCenterView> {
  await interpretPendingAgentReports(ownerId)
  let queuedReports: readonly QueuedWorkReportView[] = []
  let queueState: AgentCenterView['queueState'] = 'available'
  let queueError: string | null = null
  try {
    queuedReports = await workReportQueue.listForOwner(ownerId)
  } catch (cause) {
    if (!(cause instanceof WorkReportQueueError)) throw cause
    queueState = 'unavailable'
    queueError = 'The encrypted local queue could not be inspected. Durable Work Reports remain available; retry the queue check.'
  }
  const [connections, reports, projectRows, settings, denials] = await Promise.all([
    db.query.agentConnections.findMany({
      where: (row, { eq }) => eq(row.ownerId, ownerId),
      orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
    }),
    db.select().from(agentWorkReports).where(and(eq(agentWorkReports.ownerId, ownerId), isNull(agentWorkReports.deletedAt))).orderBy(desc(agentWorkReports.submittedAt), desc(agentWorkReports.id)).limit(50),
    db.select().from(projects).where(and(eq(projects.ownerId, ownerId), eq(projects.visibility, 'private'), inArray(projects.status, ['active', 'waiting', 'blocked', 'paused', 'planned']), isNull(projects.deletedAt))).orderBy(desc(projects.updatedAt), desc(projects.id)),
    db.select().from(agentAutomationSettings).where(eq(agentAutomationSettings.ownerId, ownerId)),
    db.query.agentAuditEvents.findMany({
      where: (row, { and, eq }) => and(eq(row.ownerId, ownerId), eq(row.eventType, 'submission_denied')),
      orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      limit: 20,
    }),
  ])
  const reportIds = reports.map((report) => report.id)
  const [correlations, interpretations, evidenceLinks, drafts, proposals, futureItems] = reportIds.length === 0
    ? [[], [], [], [], [], []] as const
    : await Promise.all([
        db.select().from(agentReportCorrelations).where(and(eq(agentReportCorrelations.ownerId, ownerId), inArray(agentReportCorrelations.reportId, reportIds))).orderBy(desc(agentReportCorrelations.createdAt), desc(agentReportCorrelations.id)),
        db.select().from(agentReportInterpretations).where(and(eq(agentReportInterpretations.ownerId, ownerId), inArray(agentReportInterpretations.reportId, reportIds))).orderBy(desc(agentReportInterpretations.createdAt), desc(agentReportInterpretations.id)),
        db.select().from(agentReportEvidenceLinks).where(and(eq(agentReportEvidenceLinks.ownerId, ownerId), inArray(agentReportEvidenceLinks.reportId, reportIds))),
        db.select().from(agentReportDrafts).where(and(eq(agentReportDrafts.ownerId, ownerId), inArray(agentReportDrafts.reportId, reportIds))),
        db.select().from(aiProposals).where(and(eq(aiProposals.ownerId, ownerId), inArray(aiProposals.sourceReportId, reportIds), isNull(aiProposals.deletedAt))),
        db.select().from(agentFutureItems).where(and(eq(agentFutureItems.ownerId, ownerId), inArray(agentFutureItems.reportId, reportIds), isNull(agentFutureItems.deletedAt))).orderBy(desc(agentFutureItems.createdAt), desc(agentFutureItems.id)),
      ])

  const projectView = (row: typeof projects.$inferSelect): ProjectView => ({ id: row.id, name: row.name, status: row.status, revision: row.revision })
  const projectsById = new Map(projectRows.map((row) => [row.id, projectView(row)]))
  const latestCorrelation = new Map<string, (typeof correlations)[number]>()
  for (const correlation of correlations) if (!latestCorrelation.has(correlation.reportId)) latestCorrelation.set(correlation.reportId, correlation)
  const interpretationsByReport = new Map<string, (typeof interpretations[number])[]>()
  for (const interpretation of interpretations) {
    const existing = interpretationsByReport.get(interpretation.reportId) ?? []
    existing.push(interpretation)
    interpretationsByReport.set(interpretation.reportId, existing)
  }
  const proposalsById = new Map(proposals.map((proposal) => [proposal.id, proposal]))
  const futureItemsByReport = new Map<string, (typeof futureItems[number])[]>()
  for (const item of futureItems) {
    const existing = futureItemsByReport.get(item.reportId) ?? []
    existing.push(item)
    futureItemsByReport.set(item.reportId, existing)
  }
  const draftsByInterpretation = new Map(drafts.map((draft) => [draft.interpretationId, draft]))
  const draftsById = new Map(drafts.map((draft) => [draft.id, draft]))
  const evidenceByInterpretation = new Map<string, string[]>()
  for (const link of evidenceLinks) evidenceByInterpretation.set(link.interpretationId, [...(evidenceByInterpretation.get(link.interpretationId) ?? []), link.reference])
  const reportsView = reports.map<AgentReportInboxItem>((report) => {
    const correlation = latestCorrelation.get(report.id)
    const candidateIds = correlation?.candidateProjectIds ?? []
    const project = correlation?.projectId ? projectsById.get(correlation.projectId) ?? null : null
    return {
      reportId: report.id,
      status: report.status,
      submittedAt: report.submittedAt.toISOString(),
      client: report.sourceMetadata.client,
      device: report.sourceMetadata.device,
      repositoryRoot: report.sourceMetadata.repositoryRoot,
      workspaceRoot: report.sourceMetadata.workspaceRoot,
      worktree: report.sourceMetadata.worktree,
      branch: report.sourceMetadata.branch,
      commit: report.sourceMetadata.commit,
      body: report.body,
      futureItems: (futureItemsByReport.get(report.id) ?? []).map((item) => {
        const project = item.projectId ? projectsById.get(item.projectId) ?? null : null
        const draft = item.draftId ? draftsById.get(item.draftId) : null
        const proposal = item.proposalId ? proposalsById.get(item.proposalId) : null
        const desiredStatus = proposal && proposal.diff?.desiredStatus
        return {
          id: item.id,
          kind: item.kind,
          title: item.title,
          description: item.description,
          agentPriority: item.agentPriority,
          priorityRationale: item.priorityRationale,
          expectedValue: item.expectedValue,
          consequenceIfIgnored: item.consequenceIfIgnored,
          urgency: item.urgency,
          estimatedEffort: item.estimatedEffort,
          confidence: item.confidence,
          status: item.status,
          resolution: item.resolution,
          resolutionReason: item.resolutionReason,
          revision: item.revision,
          project,
          draft: draft ? { id: draft.id, title: draft.title, content: draft.content, revision: draft.revision } : null,
          proposal: proposal ? {
            id: proposal.id,
            status: proposal.status,
            revision: proposal.revision,
            targetLabel: proposal.targetLabel,
            recommendation: proposal.recommendation,
            reason: proposal.reason,
            evidence: proposal.evidence,
            effect: proposal.effect,
            reversal: proposal.reversal,
            desiredStatus: typeof desiredStatus === 'string' ? desiredStatus : null,
          } : null,
          notificationId: item.notificationId,
        }
      }),
      correlation: {
        kind: correlation?.kind ?? 'pending',
        visibility: correlation?.visibility ?? report.visibility,
        revision: correlation?.revision ?? 1,
        project,
        candidates: candidateIds.flatMap((id) => { const candidate = projectsById.get(id); return candidate ? [candidate] : [] }),
        reason: correlation?.reason ?? 'Trekie is preparing a correlation for this accepted Report.',
      },
      interpretations: (interpretationsByReport.get(report.id) ?? []).map((interpretation) => {
        const proposal = interpretation.proposalId ? proposalsById.get(interpretation.proposalId) : null
        const draft = draftsByInterpretation.get(interpretation.id)
        return {
          id: interpretation.id,
          kind: interpretation.kind,
          title: interpretation.title,
          summary: interpretation.summary,
          recommendation: interpretation.recommendation,
          reason: interpretation.reason,
          evidence: interpretation.evidence,
          effect: interpretation.effect,
          reversal: interpretation.reversal,
          rule: interpretation.automationRule,
          evidenceRefs: evidenceByInterpretation.get(interpretation.id) ?? interpretation.evidenceRefs,
          projectId: interpretation.projectId,
          agentPriority: numericPriority(interpretation.payload),
          proposal: proposal ? { id: proposal.id, status: proposal.status, revision: proposal.revision, targetLabel: proposal.targetLabel } : null,
          draft: draft ? { id: draft.id, title: draft.title, content: draft.content, revision: draft.revision } : null,
        }
      }),
    }
  })
  return {
    queuedReports,
    queueState,
    queueError,
    connections: connections.map((connection) => ({ id: connection.id, client: connection.client, device: connection.device, allowedRoots: connection.allowedRepositoryRoots, status: connection.status, credentialFingerprint: connection.credentialFingerprint, issuedAt: connection.issuedAt.toISOString(), expiresAt: connection.expiresAt.toISOString(), revision: connection.revision, lastReceiptAt: iso(connection.lastReceiptAt) })),
    receipts: reportsView.map(({ reportId, status, submittedAt, client, device, repositoryRoot, workspaceRoot, worktree, branch, commit }) => ({ reportId, status, submittedAt, client, device, repositoryRoot, workspaceRoot, worktree, branch, commit })),
    reports: reportsView,
    availableProjects: projectRows.map(projectView),
    automationRules: AGENT_AUTOMATION_RULES.map((rule) => {
      const row = settings.find((setting) => setting.rule === rule)
      return { rule, label: AGENT_AUTOMATION_RULE_LABELS[rule], description: AGENT_AUTOMATION_RULE_DESCRIPTIONS[rule], enabled: row?.enabled === 1, revision: row?.revision ?? 1 }
    }),
    denials: denials.map((event) => ({ id: event.id, reason: event.reason, createdAt: event.createdAt.toISOString() })),
  }
}
