import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentReportCorrelations,
  agentReportEvidenceLinks,
  agentReportInterpretations,
  agentWorkReports,
  aiProposals,
  projectMemberships,
  projects,
  user,
} from '../db/schema.ts'
import type { WorkReportBody } from '../domain/agent-work-report.ts'
import { interpretPendingAgentReports } from './agent-report-continuity-operations.ts'
import { loadProjectAccess, sharedProjectIdFor } from './shared-project-access.ts'

type ProjectView = Readonly<{
  id: string
  name: string
  status: string
  revision: number
}>

type SharedInterpretation = Readonly<{
  id: string
  kind: string
  title: string
  summary: string
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  evidenceRefs: readonly string[]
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
  }> | null
}>

export type SharedAgentProjectReport = Readonly<{
  reportId: string
  status: string
  submittedAt: string
  submittedBy: Readonly<{
    id: string
    name: string
    email: string
  }>
  agent: Readonly<{
    connectionId: string
    client: string
    device: string
  }>
  repository: Readonly<{
    repositoryRoot: string
    workspaceRoot: string
    worktree: string
    branch: string | null
    commit: string | null
  }>
  body: WorkReportBody
  correlation: Readonly<{
    kind: 'pending' | 'matched' | 'candidates' | 'unmatched'
    revision: number
    reason: string
  }>
  interpretations: readonly SharedInterpretation[]
}>

export type SharedAgentProjectReportsView = Readonly<{
  accessRole: 'owner' | 'member'
  project: ProjectView
  reports: readonly SharedAgentProjectReport[]
}>

function projectView(project: typeof projects.$inferSelect): ProjectView {
  return {
    id: project.id,
    name: project.name,
    status: project.status,
    revision: project.revision,
  }
}

export async function loadSharedProjectAgentReports(
  projectId: string,
  actorId: string,
): Promise<SharedAgentProjectReportsView | null> {
  const access = await loadProjectAccess(projectId, actorId)
  if (!access) return null

  const sharedProjectId = sharedProjectIdFor(access.project)
  const activeMembers = await db
    .select({ memberId: projectMemberships.memberId })
    .from(projectMemberships)
    .where(and(
      eq(projectMemberships.projectId, access.project.id),
      eq(projectMemberships.status, 'active'),
    ))
  const participantIds = [...new Set([
    access.project.ownerId,
    ...activeMembers.map((member) => member.memberId),
  ])]
  await Promise.all(participantIds.map((participantId) => interpretPendingAgentReports(participantId)))

  const reports = await db
    .select({
      report: agentWorkReports,
      submittedById: user.id,
      submittedByName: user.name,
      submittedByEmail: user.email,
    })
    .from(agentWorkReports)
    .innerJoin(user, eq(user.id, agentWorkReports.ownerId))
    .where(and(
      eq(agentWorkReports.visibility, 'shared'),
      eq(agentWorkReports.sharedProjectId, sharedProjectId),
      isNull(agentWorkReports.deletedAt),
    ))
    .orderBy(desc(agentWorkReports.submittedAt), desc(agentWorkReports.id))
    .limit(50)

  const reportIds = reports.map(({ report }) => report.id)
  if (reportIds.length === 0) {
    return {
      accessRole: access.role,
      project: projectView(access.project),
      reports: [],
    }
  }

  const [correlations, interpretations, evidenceLinks, proposals] = await Promise.all([
    db
      .select()
      .from(agentReportCorrelations)
      .where(and(
        eq(agentReportCorrelations.visibility, 'shared'),
        eq(agentReportCorrelations.sharedProjectId, sharedProjectId),
        inArray(agentReportCorrelations.reportId, reportIds),
      ))
      .orderBy(desc(agentReportCorrelations.createdAt), desc(agentReportCorrelations.id)),
    db
      .select()
      .from(agentReportInterpretations)
      .where(and(
        eq(agentReportInterpretations.visibility, 'shared'),
        eq(agentReportInterpretations.sharedProjectId, sharedProjectId),
        inArray(agentReportInterpretations.reportId, reportIds),
        isNull(agentReportInterpretations.deletedAt),
      ))
      .orderBy(desc(agentReportInterpretations.createdAt), desc(agentReportInterpretations.id)),
    db
      .select()
      .from(agentReportEvidenceLinks)
      .where(inArray(agentReportEvidenceLinks.reportId, reportIds)),
    db
      .select()
      .from(aiProposals)
      .where(and(
        eq(aiProposals.visibility, 'shared'),
        eq(aiProposals.sharedProjectId, sharedProjectId),
        inArray(aiProposals.sourceReportId, reportIds),
        isNull(aiProposals.deletedAt),
      )),
  ])

  const latestCorrelation = new Map<string, (typeof correlations)[number]>()
  for (const correlation of correlations) {
    if (!latestCorrelation.has(correlation.reportId)) latestCorrelation.set(correlation.reportId, correlation)
  }
  const interpretationsByReport = new Map<string, (typeof interpretations[number])[]>()
  for (const interpretation of interpretations) {
    const existing = interpretationsByReport.get(interpretation.reportId) ?? []
    existing.push(interpretation)
    interpretationsByReport.set(interpretation.reportId, existing)
  }
  const evidenceByInterpretation = new Map<string, string[]>()
  for (const link of evidenceLinks) {
    const existing = evidenceByInterpretation.get(link.interpretationId) ?? []
    existing.push(link.reference)
    evidenceByInterpretation.set(link.interpretationId, existing)
  }
  const proposalsById = new Map(proposals.map((proposal) => [proposal.id, proposal]))
  const sharedProject = projectView(access.project)

  return {
    accessRole: access.role,
    project: sharedProject,
    reports: reports.map(({ report, submittedById, submittedByName, submittedByEmail }) => {
      const correlation = latestCorrelation.get(report.id)
      return {
        reportId: report.id,
        status: report.status,
        submittedAt: report.submittedAt.toISOString(),
        submittedBy: {
          id: submittedById,
          name: submittedByName,
          email: submittedByEmail,
        },
        agent: {
          connectionId: report.connectionId,
          client: report.sourceMetadata.client,
          device: report.sourceMetadata.device,
        },
        repository: {
          repositoryRoot: report.sourceMetadata.repositoryRoot,
          workspaceRoot: report.sourceMetadata.workspaceRoot,
          worktree: report.sourceMetadata.worktree,
          branch: report.sourceMetadata.branch,
          commit: report.sourceMetadata.commit,
        },
        body: report.body,
        correlation: {
          kind: correlation?.kind ?? 'pending',
          revision: correlation?.revision ?? 1,
          reason: correlation?.reason ?? 'Trekie is preparing the shared Project interpretation. The original Report remains available.',
        },
        interpretations: (interpretationsByReport.get(report.id) ?? []).map((interpretation) => {
          const proposal = interpretation.proposalId ? proposalsById.get(interpretation.proposalId) : null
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
            evidenceRefs: evidenceByInterpretation.get(interpretation.id) ?? interpretation.evidenceRefs,
            proposal: proposal
              ? {
                  id: proposal.id,
                  status: proposal.status,
                  revision: proposal.revision,
                  targetLabel: proposal.targetLabel,
                  recommendation: proposal.recommendation,
                  reason: proposal.reason,
                  evidence: proposal.evidence,
                  effect: proposal.effect,
                  reversal: proposal.reversal,
                }
              : null,
          }
        }),
      }
    }),
  }
}
