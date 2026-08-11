import { TRPCError } from '@trpc/server'
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  projectActivity,
  projectMemberships,
  projects,
  sharedCommitmentAuditEvents,
  sharedCommitmentProposals,
  tasks,
  user,
} from '../../db/schema.ts'
import type {
  SharedCommitmentInputValue,
  SharedCommitmentKind,
  SharedCommitmentState,
} from '../../domain/shared-commitments.ts'
import {
  applySharedCommitmentChange,
  canApproveSharedCommitment,
  canRejectSharedCommitment,
  canResolveSharedCommitmentConflict,
  canTransitionSharedCommitmentProposal,
  canWithdrawSharedCommitment,
} from '../../domain/shared-commitments.ts'
import { protectedProcedure, t } from '../procedures.ts'
import {
  getProjectAccessState,
  requireProjectAccess,
  sharedProjectIdFor,
} from '../shared-project-access.ts'

const commitmentKind = z.enum([
  'assignment',
  'commitment',
  'deadline',
  'priority',
  'protected',
])

const proposalInput = z.object({
  projectId: z.string(),
  taskId: z.string(),
  kind: commitmentKind,
  assigneeId: z.string().nullable().optional(),
  commitment: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
  priority: z.number().int().min(1).max(5).nullable().optional(),
  isProtected: z.boolean().optional(),
  expectedProjectRevision: z.number().int().positive(),
  expectedTaskRevision: z.number().int().positive(),
})

type ActorView = {
  id: string
  name: string
  email: string
}

export type CoordinationMemberView = ActorView & {
  role: 'owner' | 'member'
}

export type CoordinationTaskView = {
  id: string
  action: string
  definitionOfDone: string
  status: string
  revision: number
  assignee: ActorView | null
  commitment: string | null
  deadline: string | null
  priority: number | null
  isProtected: boolean
}

export type SharedCommitmentProposalView = {
  id: string
  taskId: string
  taskAction: string
  kind: string
  status: string
  revision: number
  proposer: ActorView
  affectedMember: ActorView
  approver: ActorView | null
  currentState: SharedCommitmentState
  proposedState: SharedCommitmentState
  conflictState: SharedCommitmentState | null
  conflictRevision: number | null
  conflictResolution: string | null
  recommendation: string
  reason: string
  effect: string
  reversal: string
  createdAt: string
  decidedAt: string | null
  resolvedAt: string | null
}

export type SharedCommitmentAuditView = {
  id: string
  proposalId: string | null
  eventType: string
  targetId: string
  summary: string
  actor: ActorView
  fromState: SharedCommitmentState | null
  toState: SharedCommitmentState | null
  createdAt: string
}

function actorFallback(id: string): ActorView {
  return { id, name: 'Shared Project member', email: '' }
}

function toDateValue(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null
}

function taskState(task: Pick<typeof tasks.$inferSelect, 'assigneeId' | 'commitment' | 'deadline' | 'priority' | 'isProtected'>): SharedCommitmentState {
  return {
    assigneeId: task.assigneeId,
    commitment: task.commitment,
    deadline: toDateValue(task.deadline),
    priority: task.priority,
    isProtected: task.isProtected,
  }
}

function valueForKind(
  state: SharedCommitmentState,
  kind: SharedCommitmentKind,
): SharedCommitmentInputValue {
  switch (kind) {
    case 'assignment':
      return state.assigneeId
    case 'commitment':
      return state.commitment
    case 'deadline':
      return state.deadline
    case 'priority':
      return state.priority
    case 'protected':
      return state.isProtected
  }
}

function taskFieldsFromState(state: SharedCommitmentState) {
  return {
    assigneeId: state.assigneeId,
    commitment: state.commitment,
    deadline: state.deadline
      ? new Date(`${state.deadline}T00:00:00.000Z`)
      : null,
    priority: state.priority,
    isProtected: state.isProtected,
  }
}

function kindLabel(kind: string): string {
  return kind === 'protected' ? 'protected-work' : kind
}

function proposalExplanation(kind: SharedCommitmentKind, taskAction: string) {
  return {
    recommendation: `Propose a shared ${kindLabel(kind)} change for “${taskAction}”.`,
    reason: 'Shared Project planning state requires an explicit affected-member approval.',
    effect: `If approved, this Task’s shared ${kindLabel(kind)} value changes for every active member.`,
    reversal: 'A later explicit shared proposal can revise the accepted value.',
  }
}

async function requireSharedProject(projectId: string, actorId: string) {
  const access = await requireProjectAccess(projectId, actorId)
  if (access.project.visibility !== 'shared') {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'Shared coordination is available only after this Project is shared.',
    })
  }
  return access
}

async function loadSharedTask(
  projectId: string,
  taskId: string,
  sharedProjectId: string,
) {
  const [task] = await db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.id, taskId),
        eq(tasks.projectId, projectId),
        eq(tasks.visibility, 'shared'),
        eq(tasks.sharedProjectId, sharedProjectId),
        isNull(tasks.deletedAt),
      ),
    )
    .limit(1)
  if (!task) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That shared Task could not be found.',
    })
  }
  return task
}

async function assertActiveMember(
  projectId: string,
  ownerId: string,
  memberId: string | null,
) {
  if (memberId === null || memberId === ownerId) return
  const [membership] = await db
    .select({ id: projectMemberships.id })
    .from(projectMemberships)
    .where(
      and(
        eq(projectMemberships.projectId, projectId),
        eq(projectMemberships.memberId, memberId),
        eq(projectMemberships.status, 'active'),
      ),
    )
    .limit(1)
  if (!membership) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Choose an active member of this shared Project.',
    })
  }
}

function proposalValue(input: z.infer<typeof proposalInput>): SharedCommitmentInputValue {
  switch (input.kind) {
    case 'assignment':
      if (input.assigneeId === undefined) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Choose an assignee or clear the assignment.' })
      }
      return input.assigneeId
    case 'commitment':
      if (input.commitment === undefined) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Enter a shared commitment or clear it.' })
      }
      return input.commitment
    case 'deadline':
      if (input.deadline === undefined) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Choose a shared deadline or clear it.' })
      }
      return input.deadline
    case 'priority':
      if (input.priority === undefined) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Choose a shared priority or clear it.' })
      }
      return input.priority
    case 'protected':
      if (input.isProtected === undefined) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Choose whether this shared work is protected.' })
      }
      return input.isProtected
  }
}

async function actorMap(ids: string[]): Promise<Map<string, ActorView>> {
  const uniqueIds = [...new Set(ids)]
  if (uniqueIds.length === 0) return new Map()
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(inArray(user.id, uniqueIds))
  return new Map(rows.map((row) => [row.id, row]))
}

function actorFrom(map: Map<string, ActorView>, id: string): ActorView {
  return map.get(id) ?? actorFallback(id)
}

async function loadMembers(
  projectId: string,
  ownerId: string,
): Promise<CoordinationMemberView[]> {
  const [owner] = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, ownerId))
    .limit(1)
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(projectMemberships)
    .innerJoin(user, eq(user.id, projectMemberships.memberId))
    .where(
      and(
        eq(projectMemberships.projectId, projectId),
        eq(projectMemberships.status, 'active'),
        eq(projectMemberships.role, 'member'),
      ),
    )
    .orderBy(user.name, user.id)
  return [
    owner ? { ...owner, role: 'owner' as const } : { ...actorFallback(ownerId), role: 'owner' as const },
    ...rows.map((row) => ({ ...row, role: 'member' as const })),
  ]
}

async function bumpProjectRevision(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
  currentRevision: number,
): Promise<number> {
  const [updated] = await tx
    .update(projects)
    .set({ revision: currentRevision + 1, updatedAt: new Date() })
    .where(and(eq(projects.id, projectId), eq(projects.revision, currentRevision)))
    .returning({ revision: projects.revision })
  if (!updated) {
    throw new TRPCError({
      code: 'CONFLICT',
      message: 'The shared Project changed. Reload before coordinating it.',
    })
  }
  return updated.revision
}

export const sharedCommitmentsRouter = t.router({
  getProjectCoordination: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }) => {
      const accessState = await getProjectAccessState(input, ctx.auth.user.id)
      if (accessState.state === 'pending') {
        return {
          state: 'pending' as const,
          projectName: accessState.projectName,
          message: 'This shared coordination is waiting for your acceptance.',
        }
      }
      if (accessState.state === 'revoked') {
        return {
          state: 'revoked' as const,
          projectName: accessState.projectName,
          message: 'Shared coordination is no longer available to this account.',
        }
      }
      if (accessState.state === 'not_found') {
        return {
          state: 'permission_denied' as const,
          projectName: null,
          message: 'This shared coordination is not available to this account.',
        }
      }

      const access = await requireProjectAccess(input, ctx.auth.user.id)
      if (access.project.visibility !== 'shared') {
        return {
          state: 'private' as const,
          projectName: access.project.name,
          message: 'This Project is private. Personal planning remains private here.',
        }
      }

      const sharedProjectId = sharedProjectIdFor(access.project)
      const [taskRows, proposalRows, auditRows, members] = await Promise.all([
        db
          .select({ task: tasks, assigneeName: user.name, assigneeEmail: user.email })
          .from(tasks)
          .leftJoin(user, eq(user.id, tasks.assigneeId))
          .where(
            and(
              eq(tasks.projectId, input),
              eq(tasks.visibility, 'shared'),
              eq(tasks.sharedProjectId, sharedProjectId),
              isNull(tasks.deletedAt),
            ),
          )
          .orderBy(tasks.position, desc(tasks.createdAt), desc(tasks.id)),
        db
          .select({ proposal: sharedCommitmentProposals, taskAction: tasks.action })
          .from(sharedCommitmentProposals)
          .innerJoin(tasks, eq(tasks.id, sharedCommitmentProposals.targetId))
          .where(
            and(
              eq(sharedCommitmentProposals.projectId, input),
              eq(sharedCommitmentProposals.sharedProjectId, sharedProjectId),
              isNull(sharedCommitmentProposals.deletedAt),
            ),
          )
          .orderBy(desc(sharedCommitmentProposals.createdAt), desc(sharedCommitmentProposals.id)),
        db
          .select()
          .from(sharedCommitmentAuditEvents)
          .where(eq(sharedCommitmentAuditEvents.projectId, input))
          .orderBy(desc(sharedCommitmentAuditEvents.createdAt), desc(sharedCommitmentAuditEvents.id))
          .limit(100),
        loadMembers(input, access.project.ownerId),
      ])

      const ids = [
        ...members.map((member) => member.id),
        ...taskRows.flatMap((row) => (row.task.assigneeId ? [row.task.assigneeId] : [])),
        ...proposalRows.flatMap((row) => [
          row.proposal.proposerId,
          row.proposal.affectedMemberId,
          ...(row.proposal.approverId ? [row.proposal.approverId] : []),
        ]),
        ...auditRows.map((row) => row.ownerId),
      ]
      const actors = await actorMap(ids)

      return {
        state: 'active' as const,
        projectId: access.project.id,
        projectName: access.project.name,
        projectRevision: access.project.revision,
        viewerId: ctx.auth.user.id,
        lastSyncedAt: new Date().toISOString(),
        members,
        tasks: taskRows.map((row) => ({
          id: row.task.id,
          action: row.task.action,
          definitionOfDone: row.task.definitionOfDone,
          status: row.task.status,
          revision: row.task.revision,
          assignee: row.task.assigneeId
            ? {
                id: row.task.assigneeId,
                name: row.assigneeName ?? actorFrom(actors, row.task.assigneeId).name,
                email: row.assigneeEmail ?? actorFrom(actors, row.task.assigneeId).email,
              }
            : null,
          commitment: row.task.commitment,
          deadline: toDateValue(row.task.deadline),
          priority: row.task.priority,
          isProtected: row.task.isProtected,
        })),
        proposals: proposalRows.map((row) => ({
          id: row.proposal.id,
          taskId: row.proposal.targetId,
          taskAction: row.taskAction,
          kind: row.proposal.kind,
          status: row.proposal.status,
          revision: row.proposal.revision,
          proposer: actorFrom(actors, row.proposal.proposerId),
          affectedMember: actorFrom(actors, row.proposal.affectedMemberId),
          approver: row.proposal.approverId
            ? actorFrom(actors, row.proposal.approverId)
            : null,
          currentState: row.proposal.currentState,
          proposedState: row.proposal.proposedState,
          conflictState: row.proposal.conflictState,
          conflictRevision: row.proposal.conflictRevision,
          conflictResolution: row.proposal.conflictResolution,
          recommendation: row.proposal.recommendation,
          reason: row.proposal.reason,
          effect: row.proposal.effect,
          reversal: row.proposal.reversal,
          createdAt: row.proposal.createdAt.toISOString(),
          decidedAt: row.proposal.decidedAt?.toISOString() ?? null,
          resolvedAt: row.proposal.resolvedAt?.toISOString() ?? null,
        })),
        audit: auditRows.map((row) => ({
          id: row.id,
          proposalId: row.proposalId,
          eventType: row.eventType,
          targetId: row.targetId,
          summary: row.summary,
          actor: actorFrom(actors, row.ownerId),
          fromState: row.fromState,
          toState: row.toState,
          createdAt: row.createdAt.toISOString(),
        })),
      }
    }),

  createProposal: protectedProcedure
    .input(proposalInput)
    .mutation(async ({ ctx, input }) => {
      const access = await requireSharedProject(input.projectId, ctx.auth.user.id)
      if (access.project.revision !== input.expectedProjectRevision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'The shared Project changed. Reload before proposing a change.',
        })
      }
      const sharedProjectId = sharedProjectIdFor(access.project)
      const task = await loadSharedTask(input.projectId, input.taskId, sharedProjectId)
      if (task.revision !== input.expectedTaskRevision) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'This shared Task changed. Reload before proposing a change.',
        })
      }

      const current = taskState(task)
      const applied = applySharedCommitmentChange(
        current,
        input.kind,
        proposalValue(input),
      )
      if (!applied.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: applied.message })
      }
      await assertActiveMember(
        access.project.id,
        access.project.ownerId,
        applied.value.assigneeId,
      )
      const affectedMemberId =
        applied.value.assigneeId ?? current.assigneeId ?? access.project.ownerId
      await assertActiveMember(
        access.project.id,
        access.project.ownerId,
        affectedMemberId,
      )
      const explanation = proposalExplanation(input.kind, task.action)
      const created = await db.transaction(async (tx) => {
        const [freshTask] = await tx
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.id, task.id),
              eq(tasks.revision, input.expectedTaskRevision),
              eq(tasks.visibility, 'shared'),
              eq(tasks.sharedProjectId, sharedProjectId),
            ),
          )
          .limit(1)
        if (!freshTask) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This shared Task changed. Reload before proposing a change.',
          })
        }
        const [updatedProject] = await tx
          .update(projects)
          .set({ revision: input.expectedProjectRevision + 1, updatedAt: new Date() })
          .where(
            and(
              eq(projects.id, input.projectId),
              eq(projects.revision, input.expectedProjectRevision),
            ),
          )
          .returning({ revision: projects.revision })
        if (!updatedProject) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'The shared Project changed. Reload before proposing a change.',
          })
        }
        const [proposal] = await tx
          .insert(sharedCommitmentProposals)
          .values({
            ownerId: ctx.auth.user.id,
            sharedProjectId,
            projectId: input.projectId,
            targetId: task.id,
            kind: input.kind,
            proposerId: ctx.auth.user.id,
            affectedMemberId,
            baseProjectRevision: input.expectedProjectRevision,
            baseTargetRevision: input.expectedTaskRevision,
            currentState: taskState(freshTask),
            proposedState: applied.value,
            ...explanation,
          })
          .returning()
        await tx.insert(sharedCommitmentAuditEvents).values({
          ownerId: ctx.auth.user.id,
          projectId: input.projectId,
          proposalId: proposal.id,
          targetId: task.id,
          eventType: 'proposal_created',
          fromState: taskState(freshTask),
          toState: applied.value,
          summary: `Proposed shared ${kindLabel(input.kind)} change for “${task.action}”.`,
        })
        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: input.projectId,
          type: 'shared_proposal_created',
          description: `Shared ${kindLabel(input.kind)} proposal created for: ${task.action}`,
        })
        return proposal
      })
      return {
        ok: true,
        proposalId: created.id,
        status: created.status,
        proposalRevision: created.revision,
        projectRevision: input.expectedProjectRevision + 1,
      }
    }),

  approveProposal: protectedProcedure
    .input(z.object({ proposalId: z.string(), expectedProposalRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const [initial] = await db
        .select()
        .from(sharedCommitmentProposals)
        .where(and(eq(sharedCommitmentProposals.id, input.proposalId), isNull(sharedCommitmentProposals.deletedAt)))
        .limit(1)
      if (!initial) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That shared proposal could not be found.' })
      const access = await requireSharedProject(initial.projectId, ctx.auth.user.id)
      if (!canApproveSharedCommitment(ctx.auth.user.id, initial.affectedMemberId)) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the affected member can approve this shared change.' })
      }
      if (!canTransitionSharedCommitmentProposal(initial.status, 'approve') || initial.revision !== input.expectedProposalRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before approving it.' })
      }
      const result = await db.transaction(async (tx) => {
        const [proposal] = await tx
          .select()
          .from(sharedCommitmentProposals)
          .where(and(eq(sharedCommitmentProposals.id, input.proposalId), eq(sharedCommitmentProposals.revision, input.expectedProposalRevision)))
          .limit(1)
        if (!proposal || proposal.status !== 'proposed') {
          throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before approving it.' })
        }
        const [task] = await tx.select().from(tasks).where(eq(tasks.id, proposal.targetId)).limit(1)
        if (!task) throw new TRPCError({ code: 'CONFLICT', message: 'This shared Task no longer exists.' })
        const current = taskState(task)
        if (task.revision !== proposal.baseTargetRevision) {
          const now = new Date()
          const [conflict] = await tx
            .update(sharedCommitmentProposals)
            .set({
              status: 'conflict',
              conflictState: current,
              conflictRevision: task.revision,
              revision: proposal.revision + 1,
              updatedAt: now,
            })
            .where(and(eq(sharedCommitmentProposals.id, proposal.id), eq(sharedCommitmentProposals.revision, proposal.revision)))
            .returning({ revision: sharedCommitmentProposals.revision })
          if (!conflict) throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload to inspect the conflict.' })
          const projectRevision = await bumpProjectRevision(tx, proposal.projectId, access.project.revision)
          await tx.insert(sharedCommitmentAuditEvents).values({
            ownerId: ctx.auth.user.id,
            projectId: proposal.projectId,
            proposalId: proposal.id,
            targetId: proposal.targetId,
            eventType: 'proposal_conflict',
            fromState: proposal.currentState,
            toState: current,
            summary: 'Approval found a newer accepted shared Task version. Both versions remain available.',
          })
          await tx.insert(projectActivity).values({
            ownerId: ctx.auth.user.id,
            projectId: proposal.projectId,
            type: 'shared_proposal_conflict',
            description: `Shared proposal conflict requires resolution: ${task.action}`,
          })
          return { status: 'conflict' as const, proposalRevision: conflict.revision, projectRevision }
        }
        const nextTask = proposal.proposedState
        const [updatedTask] = await tx
          .update(tasks)
          .set({ ...taskFieldsFromState(nextTask), revision: task.revision + 1, updatedAt: new Date() })
          .where(and(eq(tasks.id, task.id), eq(tasks.revision, task.revision)))
          .returning({ revision: tasks.revision })
        if (!updatedTask) throw new TRPCError({ code: 'CONFLICT', message: 'This shared Task changed. Reload before approving it.' })
        const projectRevision = await bumpProjectRevision(tx, proposal.projectId, access.project.revision)
        const now = new Date()
        const [approved] = await tx
          .update(sharedCommitmentProposals)
          .set({ status: 'approved', approverId: ctx.auth.user.id, decidedAt: now, revision: proposal.revision + 1, updatedAt: now })
          .where(and(eq(sharedCommitmentProposals.id, proposal.id), eq(sharedCommitmentProposals.revision, proposal.revision)))
          .returning({ revision: sharedCommitmentProposals.revision })
        if (!approved) throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before approving it.' })
        await tx.insert(sharedCommitmentAuditEvents).values({
          ownerId: ctx.auth.user.id,
          projectId: proposal.projectId,
          proposalId: proposal.id,
          targetId: proposal.targetId,
          eventType: 'proposal_approved',
          fromState: current,
          toState: nextTask,
          summary: `Approved shared ${kindLabel(proposal.kind)} change.`,
        })
        await tx.insert(projectActivity).values({
          ownerId: ctx.auth.user.id,
          projectId: proposal.projectId,
          type: 'shared_proposal_approved',
          description: `Shared ${kindLabel(proposal.kind)} proposal approved: ${task.action}`,
        })
        return { status: 'approved' as const, proposalRevision: approved.revision, projectRevision }
      })
      return { ok: true, ...result }
    }),

  rejectProposal: protectedProcedure
    .input(z.object({ proposalId: z.string(), expectedProposalRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const [initial] = await db.select().from(sharedCommitmentProposals).where(eq(sharedCommitmentProposals.id, input.proposalId)).limit(1)
      if (!initial) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That shared proposal could not be found.' })
      const access = await requireSharedProject(initial.projectId, ctx.auth.user.id)
      if (!canRejectSharedCommitment(ctx.auth.user.id, initial.affectedMemberId)) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the affected member can reject this shared change.' })
      }
      if (!canTransitionSharedCommitmentProposal(initial.status, 'reject') || initial.revision !== input.expectedProposalRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before rejecting it.' })
      }
      const result = await db.transaction(async (tx) => {
        const [proposal] = await tx.select().from(sharedCommitmentProposals).where(and(eq(sharedCommitmentProposals.id, input.proposalId), eq(sharedCommitmentProposals.revision, input.expectedProposalRevision))).limit(1)
        if (!proposal || proposal.status !== 'proposed') throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before rejecting it.' })
        const projectRevision = await bumpProjectRevision(tx, proposal.projectId, access.project.revision)
        const now = new Date()
        const [rejected] = await tx.update(sharedCommitmentProposals).set({ status: 'rejected', approverId: ctx.auth.user.id, decidedAt: now, revision: proposal.revision + 1, updatedAt: now }).where(and(eq(sharedCommitmentProposals.id, proposal.id), eq(sharedCommitmentProposals.revision, proposal.revision))).returning({ revision: sharedCommitmentProposals.revision })
        if (!rejected) throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before rejecting it.' })
        await tx.insert(sharedCommitmentAuditEvents).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, proposalId: proposal.id, targetId: proposal.targetId, eventType: 'proposal_rejected', fromState: proposal.currentState, toState: proposal.currentState, summary: 'Rejected shared change; accepted state remains unchanged.' })
        await tx.insert(projectActivity).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, type: 'shared_proposal_rejected', description: 'Shared proposal rejected; accepted Task state unchanged.' })
        return { proposalRevision: rejected.revision, projectRevision }
      })
      return { ok: true, status: 'rejected' as const, ...result }
    }),

  withdrawProposal: protectedProcedure
    .input(z.object({ proposalId: z.string(), expectedProposalRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const [initial] = await db.select().from(sharedCommitmentProposals).where(eq(sharedCommitmentProposals.id, input.proposalId)).limit(1)
      if (!initial) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That shared proposal could not be found.' })
      const access = await requireSharedProject(initial.projectId, ctx.auth.user.id)
      if (!canWithdrawSharedCommitment(ctx.auth.user.id, initial.proposerId)) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the proposer can withdraw this shared change.' })
      }
      if (!canTransitionSharedCommitmentProposal(initial.status, 'withdraw') || initial.revision !== input.expectedProposalRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before withdrawing it.' })
      }
      const result = await db.transaction(async (tx) => {
        const [proposal] = await tx.select().from(sharedCommitmentProposals).where(and(eq(sharedCommitmentProposals.id, input.proposalId), eq(sharedCommitmentProposals.revision, input.expectedProposalRevision))).limit(1)
        if (!proposal || proposal.status !== 'proposed') throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before withdrawing it.' })
        const projectRevision = await bumpProjectRevision(tx, proposal.projectId, access.project.revision)
        const now = new Date()
        const [withdrawn] = await tx.update(sharedCommitmentProposals).set({ status: 'withdrawn', decidedAt: now, revision: proposal.revision + 1, updatedAt: now }).where(and(eq(sharedCommitmentProposals.id, proposal.id), eq(sharedCommitmentProposals.revision, proposal.revision))).returning({ revision: sharedCommitmentProposals.revision })
        if (!withdrawn) throw new TRPCError({ code: 'CONFLICT', message: 'This shared proposal changed. Reload before withdrawing it.' })
        await tx.insert(sharedCommitmentAuditEvents).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, proposalId: proposal.id, targetId: proposal.targetId, eventType: 'proposal_withdrawn', fromState: proposal.currentState, toState: proposal.currentState, summary: 'Withdrew shared proposal; accepted state remains unchanged.' })
        await tx.insert(projectActivity).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, type: 'shared_proposal_withdrawn', description: 'Shared proposal withdrawn; accepted Task state unchanged.' })
        return { proposalRevision: withdrawn.revision, projectRevision }
      })
      return { ok: true, status: 'withdrawn' as const, ...result }
    }),

  resolveConflict: protectedProcedure
    .input(z.object({ proposalId: z.string(), resolution: z.enum(['keep_current', 'apply_proposed']), expectedProposalRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const [initial] = await db.select().from(sharedCommitmentProposals).where(eq(sharedCommitmentProposals.id, input.proposalId)).limit(1)
      if (!initial) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That shared proposal could not be found.' })
      const access = await requireSharedProject(initial.projectId, ctx.auth.user.id)
      if (!canResolveSharedCommitmentConflict(ctx.auth.user.id, initial.affectedMemberId)) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the affected member can resolve this shared conflict.' })
      }
      if (!canTransitionSharedCommitmentProposal(initial.status, 'resolve') || initial.revision !== input.expectedProposalRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'This shared conflict changed. Reload before resolving it.' })
      }
      const result = await db.transaction(async (tx) => {
        const [proposal] = await tx.select().from(sharedCommitmentProposals).where(and(eq(sharedCommitmentProposals.id, input.proposalId), eq(sharedCommitmentProposals.revision, input.expectedProposalRevision))).limit(1)
        if (!proposal || proposal.status !== 'conflict') throw new TRPCError({ code: 'CONFLICT', message: 'This shared conflict changed. Reload before resolving it.' })
        const [task] = await tx.select().from(tasks).where(eq(tasks.id, proposal.targetId)).limit(1)
        if (!task) throw new TRPCError({ code: 'CONFLICT', message: 'This shared Task no longer exists.' })
        const current = taskState(task)
        if (input.resolution === 'keep_current') {
          const projectRevision = await bumpProjectRevision(tx, proposal.projectId, access.project.revision)
          const now = new Date()
          const [resolved] = await tx.update(sharedCommitmentProposals).set({ status: 'rejected', conflictResolution: 'keep_current', resolvedAt: now, revision: proposal.revision + 1, updatedAt: now }).where(and(eq(sharedCommitmentProposals.id, proposal.id), eq(sharedCommitmentProposals.revision, proposal.revision))).returning({ revision: sharedCommitmentProposals.revision })
          if (!resolved) throw new TRPCError({ code: 'CONFLICT', message: 'This shared conflict changed. Reload before resolving it.' })
          await tx.insert(sharedCommitmentAuditEvents).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, proposalId: proposal.id, targetId: proposal.targetId, eventType: 'conflict_resolved_current', fromState: current, toState: current, summary: 'Kept the accepted version; proposed change was not applied.' })
          await tx.insert(projectActivity).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, type: 'shared_conflict_resolved', description: 'Shared conflict resolved by keeping the accepted Task state.' })
          return { status: 'rejected' as const, proposalRevision: resolved.revision, projectRevision }
        }
        if (proposal.conflictRevision !== task.revision) {
          throw new TRPCError({ code: 'CONFLICT', message: 'The accepted Task changed again. Reload to compare both shared versions.' })
        }
        const merged = { ...current, [proposal.kind === 'protected' ? 'isProtected' : proposal.kind === 'assignment' ? 'assigneeId' : proposal.kind]: valueForKind(proposal.proposedState, proposal.kind) } as SharedCommitmentState
        const [updatedTask] = await tx.update(tasks).set({ ...taskFieldsFromState(merged), revision: task.revision + 1, updatedAt: new Date() }).where(and(eq(tasks.id, task.id), eq(tasks.revision, task.revision))).returning({ revision: tasks.revision })
        if (!updatedTask) throw new TRPCError({ code: 'CONFLICT', message: 'The accepted Task changed again. Reload to compare both shared versions.' })
        const projectRevision = await bumpProjectRevision(tx, proposal.projectId, access.project.revision)
        const now = new Date()
        const [resolved] = await tx.update(sharedCommitmentProposals).set({ status: 'approved', conflictResolution: 'apply_proposed', approverId: ctx.auth.user.id, resolvedAt: now, decidedAt: now, revision: proposal.revision + 1, updatedAt: now }).where(and(eq(sharedCommitmentProposals.id, proposal.id), eq(sharedCommitmentProposals.revision, proposal.revision))).returning({ revision: sharedCommitmentProposals.revision })
        if (!resolved) throw new TRPCError({ code: 'CONFLICT', message: 'This shared conflict changed. Reload before resolving it.' })
        await tx.insert(sharedCommitmentAuditEvents).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, proposalId: proposal.id, targetId: proposal.targetId, eventType: 'conflict_resolved_proposed', fromState: current, toState: merged, summary: `Applied the proposed shared ${kindLabel(proposal.kind)} value after explicit conflict resolution.` })
        await tx.insert(projectActivity).values({ ownerId: ctx.auth.user.id, projectId: proposal.projectId, type: 'shared_conflict_resolved', description: 'Shared conflict resolved by applying the proposed Task state.' })
        return { status: 'approved' as const, proposalRevision: resolved.revision, projectRevision }
      })
      return { ok: true, ...result }
    }),
})
