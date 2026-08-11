import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentFutureItems,
  agentReportDrafts,
  aiProposals,
  projects,
  type AgentFutureItem,
  type Project,
} from '../db/schema.ts'
import {
  buildFutureItemProposal,
  futureItemEvidence,
  isGovernableProjectStatus,
  parseFutureItemProposalDiff,
  type FutureItemForGovernance,
  type GovernableProjectStatus,
} from '../domain/agent-future-items.ts'
import { insertAiAuditEvent, insertAiProposal } from './ai-activity-store.ts'
import { AgentContinuityError } from './agent-report-continuity-errors.ts'
import { recordContinuityAudit } from './agent-report-continuity-persistence.ts'
import {
  insertFutureItemInterpretation,
} from './agent-future-item-persistence.ts'
import { createFutureItemNotification } from './agent-future-item-notification.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type FutureItemActionResult = Readonly<{
  futureItemId: string
  status: string
  resolution: string
  revision: number
  proposalId: string | null
  draftId: string | null
  notificationId: string | null
}>

function governanceItem(row: AgentFutureItem): FutureItemForGovernance {
  return {
    futureItemId: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    agentPriority: row.agentPriority,
    priorityRationale: row.priorityRationale,
    expectedValue: row.expectedValue,
    consequenceIfIgnored: row.consequenceIfIgnored,
    urgency: row.urgency,
    estimatedEffort: row.estimatedEffort,
    confidence: row.confidence,
  }
}

async function ownedFutureItem(
  tx: Transaction,
  ownerId: string,
  futureItemId: string,
): Promise<AgentFutureItem> {
  const [row] = await tx
    .select()
    .from(agentFutureItems)
    .where(and(
      eq(agentFutureItems.id, futureItemId),
      eq(agentFutureItems.ownerId, ownerId),
      isNull(agentFutureItems.deletedAt),
    ))
    .limit(1)
  if (!row) throw new AgentContinuityError('not_found', 'That agent future item is no longer available.')
  return row
}

async function ownedProject(
  tx: Transaction,
  ownerId: string,
  projectId: string,
): Promise<Project & Readonly<{ status: GovernableProjectStatus }>> {
  const [row] = await tx
    .select()
    .from(projects)
    .where(and(
      eq(projects.id, projectId),
      eq(projects.ownerId, ownerId),
      eq(projects.visibility, 'private'),
      isNull(projects.deletedAt),
    ))
    .limit(1)
  if (!row) throw new AgentContinuityError('not_found', 'That private Project is no longer available.')
  if (!isGovernableProjectStatus(row.status)) {
    throw new AgentContinuityError('bad_request', 'Completed or abandoned Projects cannot be changed by an agent proposal.')
  }
  return { ...row, status: row.status }
}

function checkItemRevision(item: AgentFutureItem, expectedRevision: number): void {
  if (item.revision !== expectedRevision) {
    throw new AgentContinuityError('conflict', 'This future item changed. Reload Agent Inbox before deciding.')
  }
}

function checkUnresolved(item: AgentFutureItem): void {
  if (item.resolution !== 'none') {
    throw new AgentContinuityError('conflict', 'This future item already has a recorded resolution. The original evidence remains available.')
  }
}

async function updateFutureItem(
  tx: Transaction,
  input: Readonly<{
    item: AgentFutureItem
    ownerId: string
    status: 'reported' | 'correlated' | 'proposed' | 'accepted' | 'dismissed'
    resolution: 'none' | 'ignored_duplicate' | 'ignored_irrelevant' | 'draft' | 'notification' | 'proposal' | 'proposal_rejected' | 'proposal_accepted' | 'proposal_reversed'
    expectedRevision: number
    now: Date
    resolutionReason?: string | null
    draftId?: string | null
    proposalId?: string | null
    notificationId?: string | null
  }>,
): Promise<AgentFutureItem> {
  const [updated] = await tx
    .update(agentFutureItems)
    .set({
      status: input.status,
      resolution: input.resolution,
      resolutionReason: input.resolutionReason ?? null,
      resolvedAt: input.resolution === 'none' ? null : input.now,
      draftId: input.draftId ?? input.item.draftId,
      proposalId: input.proposalId ?? input.item.proposalId,
      notificationId: input.notificationId ?? input.item.notificationId,
      revision: input.expectedRevision + 1,
      updatedAt: input.now,
    })
    .where(and(
      eq(agentFutureItems.id, input.item.id),
      eq(agentFutureItems.ownerId, input.ownerId),
      eq(agentFutureItems.revision, input.expectedRevision),
    ))
    .returning()
  if (!updated) throw new AgentContinuityError('conflict', 'This future item changed. Reload Agent Inbox before deciding.')
  return updated
}

async function recordFutureResolution(
  tx: Transaction,
  input: Readonly<{
    ownerId: string
    reportId: string
    futureItemId: string
    resolution: string
    reason: string
    status: string
    revision: number
  }>,
): Promise<void> {
  await recordContinuityAudit(tx, {
    ownerId: input.ownerId,
    reportId: input.reportId,
    eventType: 'future_item_resolved',
    result: input.resolution,
    reason: input.reason,
    metadata: {
      futureItemId: input.futureItemId,
      status: input.status,
      revision: input.revision,
    },
  })
}

function result(item: AgentFutureItem): FutureItemActionResult {
  return {
    futureItemId: item.id,
    status: item.status,
    resolution: item.resolution,
    revision: item.revision,
    proposalId: item.proposalId,
    draftId: item.draftId,
    notificationId: item.notificationId,
  }
}

export async function dismissFutureItem(input: Readonly<{
  ownerId: string
  futureItemId: string
  expectedRevision: number
  reason: 'duplicate' | 'irrelevant'
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedRevision)
    checkUnresolved(item)
    const label = input.reason === 'duplicate' ? 'Ignored as duplicate.' : 'Ignored as irrelevant.'
    await insertFutureItemInterpretation(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      correlationId: item.correlationId,
      projectId: item.projectId,
      futureItemId: item.id,
      kind: 'preserved',
      title: label,
      summary: item.description,
      recommendation: 'Keep the immutable Report evidence without creating Trekie work.',
      reason: label,
      evidence: futureItemEvidence(governanceItem(item)),
      effect: 'No Task, Project, priority, deadline, assignment, visibility, or Decision state changed.',
      reversal: 'The original Work Report remains available for a later review; this resolution is not deleted.',
      now,
    })
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'dismissed',
      resolution: input.reason === 'duplicate' ? 'ignored_duplicate' : 'ignored_irrelevant',
      expectedRevision: input.expectedRevision,
      resolutionReason: label,
      now,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: label,
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}

export async function createFutureItemDraft(input: Readonly<{
  ownerId: string
  futureItemId: string
  projectId: string
  expectedRevision: number
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedRevision)
    checkUnresolved(item)
    const project = await ownedProject(tx, input.ownerId, input.projectId)
    const evidence = futureItemEvidence(governanceItem(item))
    const interpretation = await insertFutureItemInterpretation(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      correlationId: item.correlationId,
      projectId: project.id,
      futureItemId: item.id,
      kind: 'draft',
      title: `Editable draft from “${item.title}”`,
      summary: item.description,
      recommendation: 'Review and edit this uncommitted draft before making any Trekie commitment.',
      reason: 'The owner asked Trekie to preserve the agent evidence as a draft, not as an accepted Task or Project change.',
      evidence,
      effect: 'An uncommitted draft is stored in the private Project. No Task, status, priority, deadline, assignment, or Decision state changed.',
      reversal: 'Discard the draft without changing the immutable Report or Project state.',
      payload: { projectId: project.id },
      now,
    })
    const [createdDraft] = await tx
      .insert(agentReportDrafts)
      .values({
        reportId: item.reportId,
        interpretationId: interpretation.id,
        ownerId: input.ownerId,
        projectId: project.id,
        title: `Future item: ${item.title}`,
        content: `${item.description}\n\nExpected value: ${item.expectedValue}\n\nIf ignored: ${item.consequenceIfIgnored}\n\n${evidence}`,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    if (!createdDraft) throw new Error('The future item draft could not be persisted.')
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'correlated',
      resolution: 'draft',
      expectedRevision: input.expectedRevision,
      draftId: createdDraft.id,
      resolutionReason: 'The owner asked Trekie to create an editable, uncommitted draft.',
      now,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: 'owner_requested_draft',
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}

export async function notifyFutureItem(input: Readonly<{
  ownerId: string
  futureItemId: string
  expectedRevision: number
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedRevision)
    checkUnresolved(item)
    const notification = await createFutureItemNotification({
      tx,
      ownerId: input.ownerId,
      reportId: item.reportId,
      item,
      now,
    })
    await insertFutureItemInterpretation(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      correlationId: item.correlationId,
      projectId: item.projectId,
      futureItemId: item.id,
      kind: 'preserved',
      title: `Notification sent for “${item.title}”`,
      summary: item.description,
      recommendation: 'Review the Agent Inbox notification and decide whether the evidence should become work.',
      reason: 'The owner requested a private notification. Notification delivery does not commit Trekie state.',
      evidence: futureItemEvidence(governanceItem(item)),
      effect: 'A private notification was delivered. No Task, Project, priority, deadline, assignment, visibility, or Decision state changed.',
      reversal: 'Dismiss the notification; the immutable Work Report remains available in Agent Inbox.',
      payload: { notificationId: notification.id },
      now,
    })
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'correlated',
      resolution: 'notification',
      expectedRevision: input.expectedRevision,
      notificationId: notification.id,
      resolutionReason: 'The owner requested a private notification.',
      now,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: 'owner_requested_notification',
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}

export async function proposeFutureItem(input: Readonly<{
  ownerId: string
  futureItemId: string
  projectId: string
  desiredStatus: GovernableProjectStatus
  expectedRevision: number
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedRevision)
    checkUnresolved(item)
    const project = await ownedProject(tx, input.ownerId, input.projectId)
    const proposalCopy = buildFutureItemProposal({
      item: governanceItem(item),
      project: {
        id: project.id,
        name: project.name,
        status: project.status,
        revision: project.revision,
      },
      desiredStatus: input.desiredStatus,
    })
    const targetRevision = item.revision + 1
    const proposal = await insertAiProposal(tx, {
      ownerId: input.ownerId,
      scope: 'reviews',
      actionType: 'change_project_status',
      targetType: 'agent_future_item',
      targetId: item.id,
      targetRevision,
      targetLabel: item.title,
      affectedObjects: [
        { type: 'work_report', id: item.reportId, label: 'Original Work Report' },
        { type: 'future_item', id: item.id, label: item.title },
        { type: 'project', id: project.id, label: project.name },
      ],
      recommendation: proposalCopy.recommendation,
      reason: proposalCopy.reason,
      evidence: proposalCopy.evidence,
      effect: proposalCopy.effect,
      reversal: proposalCopy.reversal,
      sourceReportId: item.reportId,
      diff: proposalCopy.diff,
      status: 'presented',
      origin: 'integration',
    })
    await insertFutureItemInterpretation(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      correlationId: item.correlationId,
      projectId: project.id,
      futureItemId: item.id,
      kind: 'proposed',
      title: 'Editable Project status proposal',
      summary: item.description,
      recommendation: proposalCopy.recommendation,
      reason: proposalCopy.reason,
      evidence: proposalCopy.evidence,
      effect: proposalCopy.effect,
      reversal: proposalCopy.reversal,
      payload: { actionType: 'change_project_status', agentPriority: item.agentPriority },
      proposalId: proposal.id,
      now,
    })
    await insertAiAuditEvent(tx, {
      ownerId: input.ownerId,
      eventType: 'proposal_presented',
      scope: 'reviews',
      proposalId: proposal.id,
      targetType: 'agent_future_item',
      targetId: item.id,
      summary: `Presented an editable Project status proposal from future item “${item.title}”.`,
    })
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'proposed',
      resolution: 'proposal',
      expectedRevision: input.expectedRevision,
      proposalId: proposal.id,
      resolutionReason: 'The owner asked Trekie to present an editable proposal.',
      now,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: 'owner_requested_proposal',
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}

export async function editFutureItemProposal(input: Readonly<{
  ownerId: string
  futureItemId: string
  proposalId: string
  expectedFutureItemRevision: number
  expectedProposalRevision: number
  projectId: string
  desiredStatus: GovernableProjectStatus
  recommendation?: string
  reason?: string
  effect?: string
  reversal?: string
}>): Promise<Readonly<{ proposalId: string; status: string; revision: number }>> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedFutureItemRevision)
    if (item.proposalId !== input.proposalId || item.resolution !== 'proposal') {
      throw new AgentContinuityError('conflict', 'This future item proposal changed. Reload before editing.')
    }
    const [proposal] = await tx
      .select()
      .from(aiProposals)
      .where(and(eq(aiProposals.id, input.proposalId), eq(aiProposals.ownerId, input.ownerId), isNull(aiProposals.deletedAt)))
      .limit(1)
    if (!proposal) throw new AgentContinuityError('not_found', 'That proposal is no longer available.')
    if (proposal.revision !== input.expectedProposalRevision || proposal.status !== 'presented') {
      throw new AgentContinuityError('conflict', 'This proposal changed. Reload before editing.')
    }
    const project = await ownedProject(tx, input.ownerId, input.projectId)
    const proposalCopy = buildFutureItemProposal({
      item: governanceItem(item),
      project: { id: project.id, name: project.name, status: project.status, revision: project.revision },
      desiredStatus: input.desiredStatus,
    })
    const [updated] = await tx
      .update(aiProposals)
      .set({
        recommendation: input.recommendation?.trim() || proposalCopy.recommendation,
        reason: input.reason?.trim() || proposalCopy.reason,
        evidence: proposalCopy.evidence,
        effect: input.effect?.trim() || proposalCopy.effect,
        reversal: input.reversal?.trim() || proposalCopy.reversal,
        targetRevision: item.revision,
        diff: proposalCopy.diff,
        revision: proposal.revision + 1,
        updatedAt: now,
      })
      .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.ownerId, input.ownerId), eq(aiProposals.revision, proposal.revision), eq(aiProposals.status, 'presented')))
      .returning()
    if (!updated) throw new AgentContinuityError('conflict', 'This proposal changed. Reload before editing.')
    await insertAiAuditEvent(tx, {
      ownerId: input.ownerId,
      eventType: 'proposal_presented',
      scope: 'reviews',
      proposalId: proposal.id,
      targetType: 'agent_future_item',
      targetId: item.id,
      summary: `Edited the Project status proposal for “${item.title}”; it remains unaccepted.`,
    })
    return { proposalId: updated.id, status: updated.status, revision: updated.revision }
  })
}

export async function rejectFutureItemProposal(input: Readonly<{
  ownerId: string
  futureItemId: string
  proposalId: string
  expectedFutureItemRevision: number
  expectedProposalRevision: number
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedFutureItemRevision)
    const [proposal] = await tx
      .select()
      .from(aiProposals)
      .where(and(eq(aiProposals.id, input.proposalId), eq(aiProposals.ownerId, input.ownerId), isNull(aiProposals.deletedAt)))
      .limit(1)
    if (!proposal || proposal.targetType !== 'agent_future_item' || proposal.targetId !== item.id) {
      throw new AgentContinuityError('not_found', 'That future item proposal is no longer available.')
    }
    if (proposal.revision !== input.expectedProposalRevision || proposal.status !== 'presented') {
      throw new AgentContinuityError('conflict', 'This proposal changed. Reload before rejecting.')
    }
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'correlated',
      resolution: 'proposal_rejected',
      expectedRevision: input.expectedFutureItemRevision,
      resolutionReason: 'The owner rejected the proposal. No consequential Project change was applied.',
      now,
    })
    const [rejected] = await tx
      .update(aiProposals)
      .set({ status: 'rejected', revision: proposal.revision + 1, decidedAt: now, updatedAt: now })
      .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.ownerId, input.ownerId), eq(aiProposals.revision, proposal.revision), eq(aiProposals.status, 'presented')))
      .returning()
    if (!rejected) throw new AgentContinuityError('conflict', 'This proposal changed. Reload before rejecting.')
    await insertFutureItemInterpretation(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      correlationId: item.correlationId,
      projectId: item.projectId,
      futureItemId: item.id,
      kind: 'preserved',
      title: 'Proposal rejected without a Project change',
      summary: item.description,
      recommendation: 'Keep the original Report evidence available without changing Project state.',
      reason: 'The owner rejected the editable proposal.',
      evidence: futureItemEvidence(governanceItem(item)),
      effect: 'No Project, Task, priority, deadline, assignment, visibility, or Decision state changed.',
      reversal: 'The immutable Report and rejected proposal history remain available for review.',
      payload: { proposalId: proposal.id },
      now,
    })
    await insertAiAuditEvent(tx, {
      ownerId: input.ownerId,
      eventType: 'proposal_rejected',
      scope: 'reviews',
      proposalId: proposal.id,
      targetType: 'agent_future_item',
      targetId: item.id,
      summary: `Rejected the future item proposal for “${item.title}”. No consequential Project change was applied.`,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: 'owner_rejected_proposal',
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}

export async function acceptFutureItemProposal(input: Readonly<{
  ownerId: string
  futureItemId: string
  proposalId: string
  expectedFutureItemRevision: number
  expectedProposalRevision: number
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedFutureItemRevision)
    const [proposal] = await tx
      .select()
      .from(aiProposals)
      .where(and(eq(aiProposals.id, input.proposalId), eq(aiProposals.ownerId, input.ownerId), isNull(aiProposals.deletedAt)))
      .limit(1)
    if (!proposal || proposal.targetType !== 'agent_future_item' || proposal.targetId !== item.id) {
      throw new AgentContinuityError('not_found', 'That future item proposal is no longer available.')
    }
    if (proposal.revision !== input.expectedProposalRevision || proposal.status !== 'presented') {
      throw new AgentContinuityError('conflict', 'This proposal changed. Reload before accepting.')
    }
    if (proposal.targetRevision !== item.revision || item.resolution !== 'proposal') {
      throw new AgentContinuityError('conflict', 'This future item changed since the proposal was presented. Reload before accepting.')
    }
    const diff = parseFutureItemProposalDiff(proposal.diff)
    if (!diff || diff.futureItemId !== item.id) {
      throw new AgentContinuityError('bad_request', 'This proposal is not a valid future item status proposal.')
    }
    const project = await ownedProject(tx, input.ownerId, diff.projectId)
    if (project.revision !== diff.projectRevision || project.status !== diff.priorStatus) {
      throw new AgentContinuityError('conflict', 'The Project changed since this proposal was prepared. Nothing was changed.')
    }
    const [changedProject] = await tx
      .update(projects)
      .set({ status: diff.desiredStatus, revision: project.revision + 1, updatedAt: now })
      .where(and(
        eq(projects.id, project.id),
        eq(projects.ownerId, input.ownerId),
        eq(projects.visibility, 'private'),
        eq(projects.revision, project.revision),
        eq(projects.status, diff.priorStatus),
      ))
      .returning()
    if (!changedProject) throw new AgentContinuityError('conflict', 'The Project changed before approval was recorded. Nothing was changed.')
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'accepted',
      resolution: 'proposal_accepted',
      expectedRevision: input.expectedFutureItemRevision,
      resolutionReason: 'The owner approved the editable proposal.',
      now,
    })
    const [accepted] = await tx
      .update(aiProposals)
      .set({
        status: 'accepted',
        targetRevision: updated.revision,
        diff: { ...diff, projectRevisionAfter: changedProject.revision },
        revision: proposal.revision + 1,
        decidedAt: now,
        updatedAt: now,
      })
      .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.ownerId, input.ownerId), eq(aiProposals.revision, proposal.revision), eq(aiProposals.status, 'presented')))
      .returning()
    if (!accepted) throw new AgentContinuityError('conflict', 'This proposal changed before approval was recorded. Nothing was changed.')
    await insertAiAuditEvent(tx, {
      ownerId: input.ownerId,
      eventType: 'proposal_accepted',
      scope: 'reviews',
      proposalId: proposal.id,
      targetType: 'agent_future_item',
      targetId: item.id,
      summary: `Approved the Project status proposal from “${item.title}”.`,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: 'owner_accepted_proposal',
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}

export async function reverseAcceptedFutureItemProposal(input: Readonly<{
  ownerId: string
  futureItemId: string
  proposalId: string
  expectedFutureItemRevision: number
  expectedProposalRevision: number
}>): Promise<FutureItemActionResult> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const item = await ownedFutureItem(tx, input.ownerId, input.futureItemId)
    checkItemRevision(item, input.expectedFutureItemRevision)
    const [proposal] = await tx
      .select()
      .from(aiProposals)
      .where(and(eq(aiProposals.id, input.proposalId), eq(aiProposals.ownerId, input.ownerId), isNull(aiProposals.deletedAt)))
      .limit(1)
    if (!proposal || proposal.targetType !== 'agent_future_item' || proposal.targetId !== item.id) {
      throw new AgentContinuityError('not_found', 'That accepted future item proposal is no longer available.')
    }
    if (proposal.revision !== input.expectedProposalRevision || proposal.status !== 'accepted') {
      throw new AgentContinuityError('conflict', 'This accepted proposal changed. Reload before undoing.')
    }
    if (proposal.targetRevision !== item.revision || item.resolution !== 'proposal_accepted') {
      throw new AgentContinuityError('conflict', 'The accepted future item changed. Reload before undoing.')
    }
    const diff = parseFutureItemProposalDiff(proposal.diff)
    if (!diff || diff.futureItemId !== item.id || diff.projectRevisionAfter === undefined) {
      throw new AgentContinuityError('bad_request', 'This accepted proposal has no reversible Project status change.')
    }
    const project = await ownedProject(tx, input.ownerId, diff.projectId)
    if (project.revision !== diff.projectRevisionAfter || project.status !== diff.desiredStatus) {
      throw new AgentContinuityError('conflict', 'The Project changed after approval. Nothing was changed.')
    }
    const [restoredProject] = await tx
      .update(projects)
      .set({ status: diff.priorStatus, revision: project.revision + 1, updatedAt: now })
      .where(and(
        eq(projects.id, project.id),
        eq(projects.ownerId, input.ownerId),
        eq(projects.visibility, 'private'),
        eq(projects.revision, project.revision),
        eq(projects.status, diff.desiredStatus),
      ))
      .returning()
    if (!restoredProject) throw new AgentContinuityError('conflict', 'The Project changed before reversal was recorded. Nothing was changed.')
    const updated = await updateFutureItem(tx, {
      item,
      ownerId: input.ownerId,
      status: 'correlated',
      resolution: 'proposal_reversed',
      expectedRevision: input.expectedFutureItemRevision,
      resolutionReason: 'The owner reversed the accepted proposal.',
      now,
    })
    const [reversed] = await tx
      .update(aiProposals)
      .set({ status: 'reversed', targetRevision: updated.revision, revision: proposal.revision + 1, reversedAt: now, updatedAt: now })
      .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.ownerId, input.ownerId), eq(aiProposals.revision, proposal.revision), eq(aiProposals.status, 'accepted')))
      .returning()
    if (!reversed) throw new AgentContinuityError('conflict', 'This accepted proposal changed before reversal was recorded. Nothing was changed.')
    await insertAiAuditEvent(tx, {
      ownerId: input.ownerId,
      eventType: 'proposal_reversed',
      scope: 'reviews',
      proposalId: proposal.id,
      targetType: 'agent_future_item',
      targetId: item.id,
      summary: `Reversed the accepted Project status proposal from “${item.title}”.`,
    })
    await recordFutureResolution(tx, {
      ownerId: input.ownerId,
      reportId: item.reportId,
      futureItemId: item.id,
      resolution: updated.resolution,
      reason: 'owner_reversed_proposal',
      status: updated.status,
      revision: updated.revision,
    })
    return result(updated)
  })
}
