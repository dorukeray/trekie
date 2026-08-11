import { and, eq, sql } from 'drizzle-orm'
import type { AnyPgTable } from 'drizzle-orm/pg-core'
import { db } from '../db/client.ts'
import {
  account,
  aiAuditEvents,
  aiPermissionScopes,
  aiProposals,
  agentAutomationSettings,
  agentConnections,
  agentFutureItems,
  agentWorkReports,
  areas,
  artifacts,
  blockers,
  captures,
  captureSuggestions,
  checkoutSessions,
  commercialEntitlements,
  dataDeletionAuditEvents,
  dataDeletionRequests,
  dailyReviews,
  decisions,
  dependencies,
  fileReferences,
  focusSessions,
  goals,
  importRuns,
  notes,
  notifications,
  onboardingStates,
  plans,
  projectMemberships,
  projectReviews,
  projects,
  progressEvents,
  progressProfiles,
  questions,
  session,
  sessionCloses,
  skills,
  sourceRecords,
  tasks,
  topics,
  user,
  weeklyReviews,
  workstreams,
} from '../db/schema.ts'
import {
  ACCOUNT_DELETION_CONFIRMATION,
  ACCOUNT_DELETION_NOW_CONFIRMATION,
  isWithinRecoveryWindow,
} from '../domain/data-management.ts'
import { requestView } from './data-deletion-store.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
type AccountTable = Readonly<{ name: string; table: AnyPgTable }>
type DeletionRow = Readonly<{ id: string; shared_project_id: string | null }>

const ACCOUNT_SOFT_DELETE_TABLES: readonly AccountTable[] = [
  { name: 'captures', table: captures },
  { name: 'import_runs', table: importRuns },
  { name: 'capture_suggestions', table: captureSuggestions },
  { name: 'ai_proposals', table: aiProposals },
  { name: 'agent_work_reports', table: agentWorkReports },
  { name: 'agent_future_items', table: agentFutureItems },
  { name: 'notifications', table: notifications },
  { name: 'source_records', table: sourceRecords },
  { name: 'areas', table: areas },
  { name: 'goals', table: goals },
  { name: 'projects', table: projects },
  { name: 'artifacts', table: artifacts },
  { name: 'plans', table: plans },
  { name: 'onboarding_states', table: onboardingStates },
  { name: 'focus_sessions', table: focusSessions },
  { name: 'session_closes', table: sessionCloses },
  { name: 'daily_reviews', table: dailyReviews },
  { name: 'weekly_reviews', table: weeklyReviews },
  { name: 'project_reviews', table: projectReviews },
  { name: 'blockers', table: blockers },
  { name: 'workstreams', table: workstreams },
  { name: 'tasks', table: tasks },
  { name: 'questions', table: questions },
  { name: 'decisions', table: decisions },
  { name: 'dependencies', table: dependencies },
  { name: 'notes', table: notes },
  { name: 'file_references', table: fileReferences },
  { name: 'topics', table: topics },
  { name: 'progress_profiles', table: progressProfiles },
  { name: 'progress_events', table: progressEvents },
  { name: 'skills', table: skills },
]

const ACCOUNT_HARD_DELETE_TABLES = ACCOUNT_SOFT_DELETE_TABLES.filter(
  ({ name }) => !['captures', 'source_records', 'notes'].includes(name),
)

async function recordAudit(
  tx: Transaction,
  input: Readonly<{
    ownerId: string
    requestId: string
    action: 'account_deletion_requested' | 'account_deletion_cancelled' | 'account_deletion_completed' | 'account_deletion_failed' | 'shared_history_retained'
    contentType?: string
    contentId?: string
    targetOwnerId?: string
    sharedProjectId?: string | null
    summary: string
    at: Date
  }>,
): Promise<void> {
  await tx.insert(dataDeletionAuditEvents).values({
    ownerId: input.ownerId,
    requestId: input.requestId,
    action: input.action,
    contentType: input.contentType,
    contentId: input.contentId,
    targetOwnerId: input.targetOwnerId,
    visibility: input.action === 'shared_history_retained' ? 'shared' : 'private',
    sharedProjectId: input.sharedProjectId ?? null,
    summary: input.summary,
    createdAt: input.at,
  })
}

async function softDeletePrivateRows(tx: Transaction, ownerId: string, requestId: string, at: Date): Promise<number> {
  let count = 0
  const timestamp = at.toISOString()
  for (const entry of ACCOUNT_SOFT_DELETE_TABLES) {
    const result = await tx.execute<DeletionRow>(sql`
      update ${entry.table}
      set deleted_at = ${timestamp}, updated_at = ${timestamp}
      where owner_id = ${ownerId}
        and visibility = 'private'
        and deleted_at is null
      returning id, shared_project_id
    `)
    for (const row of result) {
      count += 1
      await recordAudit(tx, {
        ownerId,
        requestId,
        action: 'account_deletion_requested',
        contentType: entry.name,
        contentId: row.id,
        targetOwnerId: ownerId,
        sharedProjectId: row.shared_project_id,
        summary: `${entry.name} was marked for permanent account deletion and remains recoverable during the grace period.`,
        at,
      })
    }
  }
  return count
}

async function recordSharedHistoryRetention(tx: Transaction, ownerId: string, requestId: string, at: Date): Promise<number> {
  let count = 0
  for (const entry of ACCOUNT_SOFT_DELETE_TABLES) {
    const rows = await tx.execute<DeletionRow>(sql`
      select id, shared_project_id
      from ${entry.table}
      where owner_id = ${ownerId}
        and visibility = 'shared'
        and deleted_at is null
    `)
    for (const row of rows) {
      count += 1
      await recordAudit(tx, {
        ownerId,
        requestId,
        action: 'shared_history_retained',
        contentType: entry.name,
        contentId: row.id,
        targetOwnerId: ownerId,
        sharedProjectId: row.shared_project_id,
        summary: `${entry.name} remains shared and its history is retained; account deletion does not remove it.`,
        at,
      })
    }
  }
  const memberships = await tx.query.projectMemberships.findMany({
    where: (row, operators) => operators.and(operators.eq(row.memberId, ownerId), operators.eq(row.status, 'active')),
  })
  for (const membership of memberships) {
    count += 1
    await recordAudit(tx, {
      ownerId,
      requestId,
      action: 'shared_history_retained',
      contentType: 'project_membership',
      contentId: membership.id,
      targetOwnerId: membership.memberId,
      sharedProjectId: membership.projectId,
      summary: 'Shared membership history remains recorded; account deletion only removes this member access at permanent execution.',
      at,
    })
  }
  return count
}

async function hardDeletePrivateRows(tx: Transaction, ownerId: string): Promise<void> {
  for (const entry of ACCOUNT_HARD_DELETE_TABLES) {
    await tx.execute(sql`
      delete from ${entry.table}
      where owner_id = ${ownerId}
        and visibility = 'private'
        and deleted_at is not null
    `)
  }
  await tx.delete(commercialEntitlements).where(eq(commercialEntitlements.ownerId, ownerId))
  await tx.delete(checkoutSessions).where(eq(checkoutSessions.ownerId, ownerId))
  await tx.delete(aiPermissionScopes).where(eq(aiPermissionScopes.ownerId, ownerId))
  await tx.delete(aiAuditEvents).where(eq(aiAuditEvents.ownerId, ownerId))
  await tx.delete(agentAutomationSettings).where(eq(agentAutomationSettings.ownerId, ownerId))
  await tx.delete(agentConnections).where(eq(agentConnections.ownerId, ownerId))
}

async function restorePrivateRows(tx: Transaction, ownerId: string, requestId: string): Promise<number> {
  const events = await tx.query.dataDeletionAuditEvents.findMany({
    where: (row, operators) => operators.and(operators.eq(row.requestId, requestId), operators.eq(row.action, 'account_deletion_requested')),
  })
  let count = 0
  for (const event of events) {
    const table = ACCOUNT_SOFT_DELETE_TABLES.find((entry) => entry.name === event.contentType)
    if (!table || !event.contentId) continue
    await tx.execute(sql`
      update ${table.table}
      set deleted_at = null, updated_at = now()
      where id = ${event.contentId} and owner_id = ${ownerId}
    `)
    count += 1
  }
  return count
}

export async function isAccountPermanentlyDeleted(ownerId: string): Promise<boolean> {
  const request = await db.query.dataDeletionRequests.findFirst({
    where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.eq(row.scope, 'account'), operators.eq(row.status, 'completed')),
  })
  return request !== undefined
}

export async function requestAccountDeletion(ownerId: string, confirmation: string, at = new Date()) {
  if (confirmation !== ACCOUNT_DELETION_CONFIRMATION) throw new Error(`Type ${ACCOUNT_DELETION_CONFIRMATION} to confirm the account deletion request.`)
  const existing = await db.query.dataDeletionRequests.findFirst({
    where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.eq(row.scope, 'account'), operators.eq(row.status, 'pending')),
  })
  if (existing) return requestView(existing, at)

  const recoverableUntil = new Date(at.getTime() + 30 * 24 * 60 * 60 * 1000)
  const [request] = await db.insert(dataDeletionRequests).values({
    ownerId,
    scope: 'account',
    targetLabel: 'Account and private content',
    targetOwnerId: ownerId,
    targetVisibility: 'private',
    recoverableUntil,
    scheduledFor: recoverableUntil,
    progress: 0,
    requestedAt: at,
    updatedAt: at,
  }).returning()
  if (!request) throw new Error('Account deletion could not start. Nothing was changed.')

  try {
    const updated = await db.transaction(async (tx) => {
      const count = await softDeletePrivateRows(tx, ownerId, request.id, at)
      const retainedCount = await recordSharedHistoryRetention(tx, ownerId, request.id, at)
      await recordAudit(tx, { ownerId, requestId: request.id, action: 'account_deletion_requested', targetOwnerId: ownerId, summary: `Account deletion scheduled. ${count} private records are recoverable until ${recoverableUntil.toISOString()}; ${retainedCount} shared records and memberships are retained.`, at })
      const [saved] = await tx.update(dataDeletionRequests).set({ progress: 100, updatedAt: at }).where(and(eq(dataDeletionRequests.id, request.id), eq(dataDeletionRequests.status, 'pending'))).returning()
      if (!saved) throw new Error('Account deletion changed while it was being prepared.')
      return saved
    })
    return requestView(updated, at)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Account deletion could not be prepared.'
    const [failed] = await db.update(dataDeletionRequests).set({ status: 'failed', error: message, updatedAt: at }).where(eq(dataDeletionRequests.id, request.id)).returning()
    throw new Error(failed?.error ?? message)
  }
}

export async function cancelAccountDeletion(ownerId: string, requestId: string, at = new Date()) {
  const request = await db.query.dataDeletionRequests.findFirst({ where: (row, operators) => operators.and(operators.eq(row.id, requestId), operators.eq(row.ownerId, ownerId), operators.eq(row.scope, 'account')) })
  if (!request || request.status !== 'pending' || !request.recoverableUntil || !isWithinRecoveryWindow(request.requestedAt, at)) throw new Error('The account deletion grace period is no longer available.')
  const restored = await db.transaction(async (tx) => {
    const count = await restorePrivateRows(tx, ownerId, request.id)
    await recordAudit(tx, { ownerId, requestId: request.id, action: 'account_deletion_cancelled', targetOwnerId: ownerId, summary: `Account deletion cancelled. ${count} private records were restored; shared Project history was never changed.`, at })
    const [saved] = await tx.update(dataDeletionRequests).set({ status: 'cancelled', cancelledAt: at, progress: 100, updatedAt: at }).where(and(eq(dataDeletionRequests.id, request.id), eq(dataDeletionRequests.status, 'pending'))).returning()
    if (!saved) throw new Error('Account deletion changed. Reload and try again.')
    return saved
  })
  return requestView(restored, at)
}

export async function executeAccountDeletion(ownerId: string, requestId: string, confirmation: string, at = new Date()) {
  if (confirmation !== ACCOUNT_DELETION_NOW_CONFIRMATION) throw new Error(`Type ${ACCOUNT_DELETION_NOW_CONFIRMATION} to permanently delete the account.`)
  const request = await db.query.dataDeletionRequests.findFirst({ where: (row, operators) => operators.and(operators.eq(row.id, requestId), operators.eq(row.ownerId, ownerId), operators.eq(row.scope, 'account')) })
  if (!request || (request.status !== 'pending' && request.status !== 'failed')) throw new Error('That account deletion request is no longer active.')

  try {
    const completed = await db.transaction(async (tx) => {
      await hardDeletePrivateRows(tx, ownerId)
      const memberships = await tx.query.projectMemberships.findMany({
        where: (row, operators) => operators.and(operators.eq(row.memberId, ownerId), operators.eq(row.status, 'active')),
      })
      await tx.update(projectMemberships).set({ status: 'removed', removedAt: at, updatedAt: at, revision: sql`${projectMemberships.revision} + 1` }).where(and(eq(projectMemberships.memberId, ownerId), eq(projectMemberships.status, 'active')))
      for (const membership of memberships) {
        await recordAudit(tx, {
          ownerId,
          requestId: request.id,
          action: 'shared_history_retained',
          contentType: 'project_membership',
          contentId: membership.id,
          targetOwnerId: membership.memberId,
          sharedProjectId: membership.projectId,
          summary: 'Shared Project history remains recorded; this member access was removed as part of permanent account deletion.',
          at,
        })
      }
      await recordAudit(tx, { ownerId, requestId: request.id, action: 'account_deletion_completed', targetOwnerId: ownerId, summary: 'Account identity and private records were permanently deleted after explicit confirmation. Shared Project history and provenance were retained.', at })
      const [saved] = await tx.update(dataDeletionRequests).set({ status: 'completed', completedAt: at, progress: 100, updatedAt: at, error: null }).where(eq(dataDeletionRequests.id, request.id)).returning()
      if (!saved) throw new Error('Account deletion could not be completed.')
      await tx.delete(session).where(eq(session.userId, ownerId))
      await tx.delete(account).where(eq(account.userId, ownerId))
      await tx.update(user).set({ name: 'Deleted account', email: `deleted-${ownerId}@deleted.trekie`, image: null, updatedAt: at }).where(eq(user.id, ownerId))
      return saved
    })
    return requestView(completed, at)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Account deletion failed. Retry is available and no additional scope was applied.'
    const [failed] = await db.update(dataDeletionRequests).set({ status: 'failed', error: message, updatedAt: at }).where(eq(dataDeletionRequests.id, request.id)).returning()
    throw new Error(failed?.error ?? message)
  }
}
