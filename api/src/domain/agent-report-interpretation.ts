import type {
  AgentAutomationRule,
  AgentCorrelation,
  CorrelationProject,
} from './agent-report-continuity.ts'
import { reportEvidenceReferences } from './agent-report-continuity.ts'
import type { WorkReportBody } from './agent-work-report.ts'

export type AgentInterpretation = Readonly<{
  kind: 'unmatched' | 'pending' | 'applied' | 'draft' | 'proposed' | 'preserved'
  projectId: string | null
  title: string
  summary: string
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  rule: AgentAutomationRule | null
  evidenceRefs: readonly string[]
  draft: Readonly<{ title: string; content: string }> | null
  proposal: Readonly<{
    actionType: string
    targetType: 'project'
    targetId: string
    targetLabel: string
    agentPriority: number | null
  }> | null
}>

type Contract = Readonly<Pick<AgentInterpretation, 'recommendation' | 'effect' | 'reversal'>> & Readonly<{
  draft: Readonly<{ title: string; content: string }> | null
  proposal: AgentInterpretation['proposal']
}>

function contract(projectId: string | null, title: string): Contract {
  return {
    recommendation: title,
    effect: projectId ? 'Only the explicitly enabled low-risk effect is applied; Project status, priority, deadline, Task state, assignment, and shared commitment stay unchanged.' : 'No Project state is changed while this Report waits for owner review.',
    reversal: projectId ? 'The owner can inspect the source Report and reverse or edit the resulting low-risk record through Trekie.' : 'The owner can choose a Project or leave this Report Unmatched; the original Report stays unchanged.',
    draft: null,
    proposal: null,
  }
}

export function buildAgentReportInterpretations(input: Readonly<{
  body: WorkReportBody
  correlation: AgentCorrelation
  project: CorrelationProject | null
  enabledRules: readonly AgentAutomationRule[]
}>): readonly AgentInterpretation[] {
  const refs = reportEvidenceReferences(input.body)
  if (input.correlation.kind === 'unmatched') {
    return [{
      kind: 'unmatched', projectId: null, title: 'Work Report is Unmatched', summary: input.body.summary,
      reason: input.correlation.reason, evidence: input.body.summary, rule: null, evidenceRefs: refs,
      ...contract(null, 'Choose a private Project or keep this Report Unmatched.'),
    }]
  }
  if (input.correlation.kind === 'candidates' || !input.project) {
    return [{
      kind: 'pending', projectId: null, title: 'Several Project candidates need review', summary: input.body.summary,
      reason: input.correlation.reason, evidence: input.body.summary, rule: null, evidenceRefs: refs,
      ...contract(null, 'Choose one Project before applying interpretation.'),
    }]
  }

  const project = input.project
  const outcomes: AgentInterpretation[] = []
  const enabled = (rule: AgentAutomationRule): boolean => input.enabledRules.includes(rule)
  const summary = input.body.summary
  const reason = `The Report was correlated to ${project.name}. ${input.correlation.reason}`
  const addApplied = (rule: AgentAutomationRule, title: string, evidence: string): void => {
    outcomes.push({
      kind: 'applied', projectId: project.id, title, summary, reason, evidence, rule, evidenceRefs: refs,
      ...contract(project.id, title),
    })
  }

  if (enabled('append_activity')) addApplied('append_activity', 'Append the Work Report to Project Activity', summary)
  if (enabled('update_last_progress') && input.body.completion !== 'no_change') addApplied('update_last_progress', 'Update the Project last-progress record', summary)
  if (enabled('link_evidence') && refs.length > 0) addApplied('link_evidence', 'Link Report evidence to the Project', refs.join(', '))
  if (enabled('create_draft')) {
    outcomes.push({
      kind: 'draft', projectId: project.id, title: 'Create an uncommitted continuity draft', summary, reason,
      evidence: summary, rule: 'create_draft', evidenceRefs: refs, ...contract(project.id, 'Create an uncommitted continuity draft'),
      draft: { title: `Report draft for ${project.name}`, content: summary },
    })
  }

  const futurePriority = input.body.future_items?.[0]?.agent_priority ?? null
  const needsProposal = input.body.completion === 'completed' || Boolean(input.body.decisions?.length) || Boolean(input.body.future_items?.length)
  if (needsProposal) {
    const proposalTitle = input.body.future_items?.[0]?.title ?? input.body.decisions?.[0]?.statement ?? 'Review the reported Project consequence'
    outcomes.push({
      kind: 'proposed', projectId: project.id, title: 'Consequential interpretation needs approval', summary, reason,
      evidence: `${summary}${futurePriority === null ? '' : ` Agent-reported priority: ${futurePriority}/5.`}`,
      rule: null, evidenceRefs: refs, ...contract(project.id, proposalTitle),
      proposal: { actionType: 'agent_report_consequential_review', targetType: 'project', targetId: project.id, targetLabel: project.name, agentPriority: futurePriority },
    })
  }
  if (outcomes.length === 0) {
    outcomes.push({
      kind: 'preserved', projectId: project.id, title: 'Report preserved for Project continuity', summary, reason,
      evidence: summary, rule: null, evidenceRefs: refs, ...contract(project.id, 'Report preserved for Project continuity'),
    })
  }
  return outcomes
}
