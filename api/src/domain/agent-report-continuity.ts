import type { WorkReportBody } from './agent-work-report.ts'

export const AGENT_AUTOMATION_RULES = [
  'append_activity',
  'update_last_progress',
  'link_evidence',
  'create_draft',
] as const
export type AgentAutomationRule = (typeof AGENT_AUTOMATION_RULES)[number]

export const AGENT_AUTOMATION_RULE_LABELS: Record<AgentAutomationRule, string> = {
  append_activity: 'Append a Project Activity entry',
  update_last_progress: 'Update the Project last-progress record',
  link_evidence: 'Link Report evidence to the Project',
  create_draft: 'Create an uncommitted continuity draft',
}

export const AGENT_AUTOMATION_RULE_DESCRIPTIONS: Record<AgentAutomationRule, string> = {
  append_activity: 'Keep a source-linked Activity entry when a Report is correlated.',
  update_last_progress: 'Refresh the Project’s last-progress summary without changing status or priority.',
  link_evidence: 'Attach repository references as evidence without recording a Decision.',
  create_draft: 'Prepare an editable current-state or restart draft without saving Project text.',
}

export type CorrelationProject = {
  readonly id: string
  readonly name: string
  readonly purpose: string
  readonly desiredResult: string
  readonly definitionOfDone: string
  readonly status: string
  readonly visibility: 'private' | 'shared'
}

export type CorrelationTask = {
  readonly projectId: string
  readonly action: string
  readonly definitionOfDone: string
  readonly status: string
}

export type AgentCorrelation =
  | Readonly<{ kind: 'matched'; projectId: string; candidateProjectIds: readonly string[]; score: number; reason: string }>
  | Readonly<{ kind: 'candidates'; candidateProjectIds: readonly string[]; score: number; reason: string }>
  | Readonly<{ kind: 'unmatched'; candidateProjectIds: readonly string[]; score: 0; reason: string }>

const STOP_WORDS = [
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'into',
  'is', 'it', 'of', 'on', 'or', 'that', 'the', 'this', 'to', 'with', 'work',
] as const

function words(value: string): readonly string[] {
  return [...new Set(value.toLowerCase().match(/[a-z0-9]+/g) ?? [])]
    .filter((word) => word.length > 2 && !STOP_WORDS.some((stopWord) => stopWord === word))
}

function reportText(body: WorkReportBody, repositoryRoot: string): string {
  return JSON.stringify({
    summary: body.summary,
    workKinds: body.work_kinds,
    changes: body.changes,
    decisions: body.decisions,
    verification: body.verification,
    blockers: body.blockers,
    questions: body.open_questions,
    artifacts: body.artifacts,
    futureItems: body.future_items,
    repositoryRoot,
  })
}

function projectText(project: CorrelationProject, tasks: readonly CorrelationTask[]): string {
  return [
    project.name,
    project.purpose,
    project.desiredResult,
    project.definitionOfDone,
    ...tasks
      .filter((task) => task.projectId === project.id)
      .flatMap((task) => [task.action, task.definitionOfDone]),
  ].join(' ')
}

export function correlateAgentReport(input: Readonly<{
  body: WorkReportBody
  repositoryRoot: string
  projects: readonly CorrelationProject[]
  tasks: readonly CorrelationTask[]
}>): AgentCorrelation {
  const reportWords = new Set(words(reportText(input.body, input.repositoryRoot)))
  const ranked = input.projects
    .filter((project) => project.visibility === 'private' && ['active', 'waiting', 'blocked', 'paused', 'planned'].includes(project.status))
    .map((project) => {
      const projectWords = words(projectText(project, input.tasks))
      const score = projectWords.filter((word) => reportWords.has(word)).length
      return { project, score }
    })
    .filter((candidate) => candidate.score >= 2)
    .sort((left, right) => right.score - left.score || left.project.id.localeCompare(right.project.id))

  const top = ranked[0]
  if (!top) {
    return {
      kind: 'unmatched',
      candidateProjectIds: [],
      score: 0,
      reason: 'No private Project has enough shared repository-work vocabulary for a confident correlation.',
    }
  }
  const closeCandidates = ranked.filter((candidate) => top.score - candidate.score <= 1)
  if (closeCandidates.length > 1) {
    return {
      kind: 'candidates',
      candidateProjectIds: closeCandidates.map((candidate) => candidate.project.id),
      score: top.score,
      reason: 'Several private Projects share comparable evidence; Trekie kept the candidates for owner review.',
    }
  }
  return {
    kind: 'matched',
    projectId: top.project.id,
    candidateProjectIds: [top.project.id],
    score: top.score,
    reason: 'One private Project has the strongest matching name, outcome, Task, or evidence vocabulary.',
  }
}

export function reportEvidenceReferences(body: WorkReportBody): readonly string[] {
  return [...new Set([
    ...(body.changes?.flatMap((change) => change.affected_refs) ?? []),
    ...(body.verification?.flatMap((item) => item.evidence_refs ?? []) ?? []),
    ...(body.artifacts?.map((artifact) => artifact.reference) ?? []),
    ...(body.decisions?.flatMap((decision) => decision.alternatives) ?? []),
    ...(body.future_items?.flatMap((item) => item.affected_refs ?? []) ?? []),
  ])]
}
