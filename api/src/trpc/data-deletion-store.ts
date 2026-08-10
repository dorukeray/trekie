import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import type { DataDeletionRequest } from '../db/schema.ts'
import { db } from '../db/client.ts'
import {
  artifacts,
  blockers,
  captures,
  dependencies,
  dataDeletionAuditEvents,
  dataDeletionRequests,
  fileReferences,
  focusSessions,
  nextActions,
  notes,
  projectActivity,
  projectFiles,
  projectMemberships,
  projectNotes,
  projectReviews,
  projects,
  sessionCloses,
  sourceRecords,
  tasks,
  workstreams,
  questions,
  decisions,
  importRunItems,
} from '../db/schema.ts'
import {
  evaluateContentDeletion,
  isWithinRecoveryWindow,
  RECOVERABLE_DELETION_CONFIRMATION,
  type ContentDeletionDecision,
} from '../domain/data-management.ts'

export const CONTENT_TYPES = ['capture', 'note', 'file', 'project'] as const
export type ContentType = (typeof CONTENT_TYPES)[number]

export type ContentTarget = Readonly<{
  contentType: ContentType
  id: string
  ownerId: string
  visibility: 'private' | 'shared'
  sharedProjectId: string | null
  deletedAt: Date | null
  archivedAt: Date | null
  previousStatus: string | null
  label: string
}>

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

function assertNever(value: never): never {
  throw new Error(`Unexpected content type: ${String(value)}`)
}

export function isContentType(value: string | null): value is ContentType {
  return value !== null && CONTENT_TYPES.some((item) => item === value)
}

const RESTORABLE_CAPTURE_STATUSES = ['inbox', 'processing', 'routed', 'archived'] as const
type RestorableCaptureStatus = (typeof RESTORABLE_CAPTURE_STATUSES)[number]

function isRestorableCaptureStatus(value: string | null): value is RestorableCaptureStatus {
  return value !== null && RESTORABLE_CAPTURE_STATUSES.some((item) => item === value)
}

async function loadContentTarget(
  contentType: ContentType,
  contentId: string,
): Promise<ContentTarget | null> {
  switch (contentType) {
    case 'capture': {
      const row = await db.query.captures.findFirst({ where: (item, operators) => operators.eq(item.id, contentId) })
      return row
        ? { contentType, id: row.id, ownerId: row.ownerId, visibility: row.visibility, sharedProjectId: row.sharedProjectId, deletedAt: row.deletedAt, archivedAt: row.archivedAt, previousStatus: row.status, label: row.content.slice(0, 120) }
        : null
    }
    case 'note': {
      const row = await db.query.notes.findFirst({ where: (item, operators) => operators.eq(item.id, contentId) })
      return row
        ? { contentType, id: row.id, ownerId: row.ownerId, visibility: row.visibility, sharedProjectId: row.sharedProjectId, deletedAt: row.deletedAt, archivedAt: row.archivedAt, previousStatus: row.status, label: row.title?.trim() || row.content.slice(0, 120) }
        : null
    }
    case 'file': {
      const row = await db.query.fileReferences.findFirst({ where: (item, operators) => operators.eq(item.id, contentId) })
      return row
        ? { contentType, id: row.id, ownerId: row.ownerId, visibility: row.visibility, sharedProjectId: row.sharedProjectId, deletedAt: row.deletedAt, archivedAt: row.archivedAt, previousStatus: null, label: row.name }
        : null
    }
    case 'project': {
      const row = await db.query.projects.findFirst({ where: (item, operators) => operators.eq(item.id, contentId) })
      return row
        ? { contentType, id: row.id, ownerId: row.ownerId, visibility: row.visibility, sharedProjectId: row.sharedProjectId, deletedAt: row.deletedAt, archivedAt: row.archivedAt, previousStatus: row.status, label: row.name }
        : null
    }
    default:
      return assertNever(contentType)
  }
}

async function hasProvenanceDependents(target: ContentTarget): Promise<boolean> {
  switch (target.contentType) {
    case 'capture': {
      const [projectRows, taskRows, questionRows, decisionRows, noteRows, sourceRows, importRows] = await Promise.all([
        db.select({ id: projects.id }).from(projects).where(eq(projects.captureId, target.id)),
        db.select({ id: tasks.id }).from(tasks).where(eq(tasks.captureId, target.id)),
        db.select({ id: questions.id }).from(questions).where(eq(questions.captureId, target.id)),
        db.select({ id: decisions.id }).from(decisions).where(eq(decisions.captureId, target.id)),
        db.select({ id: notes.id }).from(notes).where(eq(notes.captureId, target.id)),
        db.select({ id: sourceRecords.id }).from(sourceRecords).where(eq(sourceRecords.captureId, target.id)),
        db.select({ id: importRunItems.id }).from(importRunItems).where(eq(importRunItems.captureId, target.id)),
      ])
      return [projectRows, taskRows, questionRows, decisionRows, noteRows, sourceRows, importRows].some((rows) => rows.length > 0)
    }
    case 'note': {
      const [noteLinks, filelessSourceRows, projectRows, taskRows, decisionRows, noteRows] = await Promise.all([
        db.select({ id: projectNotes.id }).from(projectNotes).where(eq(projectNotes.noteId, target.id)),
        db.select({ id: sourceRecords.id }).from(sourceRecords).where(eq(sourceRecords.noteId, target.id)),
        db.select({ id: projects.id }).from(projects).where(eq(projects.sourceNoteId, target.id)),
        db.select({ id: tasks.id }).from(tasks).where(eq(tasks.sourceNoteId, target.id)),
        db.select({ id: decisions.id }).from(decisions).where(eq(decisions.sourceNoteId, target.id)),
        db.select({ id: notes.id }).from(notes).where(eq(notes.sourceNoteId, target.id)),
      ])
      return [noteLinks, filelessSourceRows, projectRows, taskRows, decisionRows, noteRows].some((rows) => rows.length > 0)
    }
    case 'file': {
      const rows = await db.select({ id: projectFiles.id }).from(projectFiles).where(eq(projectFiles.fileId, target.id))
      return rows.length > 0
    }
    case 'project': {
      const [membershipRows, artifactRows, actionRows, taskRows, dependencyRows, focusRows, closeRows, blockerRows, workstreamRows, questionRows, decisionRows, activityRows, reviewRows, noteRows, fileRows] = await Promise.all([
        db.select({ id: projectMemberships.id }).from(projectMemberships).where(eq(projectMemberships.projectId, target.id)),
        db.select({ id: artifacts.id }).from(artifacts).where(eq(artifacts.projectId, target.id)),
        db.select({ id: nextActions.id }).from(nextActions).where(eq(nextActions.projectId, target.id)),
        db.select({ id: tasks.id }).from(tasks).where(eq(tasks.projectId, target.id)),
        db.select({ id: dependencies.id }).from(dependencies).where(eq(dependencies.projectId, target.id)),
        db.select({ id: focusSessions.id }).from(focusSessions).where(eq(focusSessions.projectId, target.id)),
        db.select({ id: sessionCloses.id }).from(sessionCloses).innerJoin(focusSessions, eq(focusSessions.id, sessionCloses.focusSessionId)).where(eq(focusSessions.projectId, target.id)),
        db.select({ id: blockers.id }).from(blockers).innerJoin(focusSessions, eq(focusSessions.id, blockers.focusSessionId)).where(eq(focusSessions.projectId, target.id)),
        db.select({ id: workstreams.id }).from(workstreams).where(eq(workstreams.projectId, target.id)),
        db.select({ id: questions.id }).from(questions).where(eq(questions.projectId, target.id)),
        db.select({ id: decisions.id }).from(decisions).where(eq(decisions.projectId, target.id)),
        db.select({ id: projectActivity.id }).from(projectActivity).where(eq(projectActivity.projectId, target.id)),
        db.select({ id: projectReviews.id }).from(projectReviews).where(eq(projectReviews.projectId, target.id)),
        db.select({ id: projectNotes.id }).from(projectNotes).where(eq(projectNotes.projectId, target.id)),
        db.select({ id: projectFiles.id }).from(projectFiles).where(eq(projectFiles.projectId, target.id)),
      ])
      return [membershipRows, artifactRows, actionRows, taskRows, dependencyRows, focusRows, closeRows, blockerRows, workstreamRows, questionRows, decisionRows, activityRows, reviewRows, noteRows, fileRows].some((rows) => rows.length > 0)
    }
    default:
      return assertNever(target.contentType)
  }
}

function rejectDecision(decision: ContentDeletionDecision): never {
  if (decision.ok) throw new Error('Expected a deletion rejection.')
  throw new Error(decision.message)
}

async function softDeleteTarget(tx: Transaction, target: ContentTarget, at: Date): Promise<void> {
  switch (target.contentType) {
    case 'capture': {
      const [updated] = await tx.update(captures).set({ deletedAt: at, status: 'deleted', updatedAt: at }).where(and(eq(captures.id, target.id), eq(captures.ownerId, target.ownerId), eq(captures.visibility, 'private'), isNull(captures.deletedAt))).returning({ id: captures.id })
      if (!updated) throw new Error('That content changed before deletion. Reload and try again.')
      return
    }
    case 'note': {
      const [updated] = await tx.update(notes).set({ deletedAt: at, updatedAt: at }).where(and(eq(notes.id, target.id), eq(notes.ownerId, target.ownerId), eq(notes.visibility, 'private'), isNull(notes.deletedAt))).returning({ id: notes.id })
      if (!updated) throw new Error('That content changed before deletion. Reload and try again.')
      return
    }
    case 'file': {
      const [updated] = await tx.update(fileReferences).set({ deletedAt: at, updatedAt: at }).where(and(eq(fileReferences.id, target.id), eq(fileReferences.ownerId, target.ownerId), eq(fileReferences.visibility, 'private'), isNull(fileReferences.deletedAt))).returning({ id: fileReferences.id })
      if (!updated) throw new Error('That content changed before deletion. Reload and try again.')
      return
    }
    case 'project': {
      const [updated] = await tx.update(projects).set({ deletedAt: at, updatedAt: at }).where(and(eq(projects.id, target.id), eq(projects.ownerId, target.ownerId), eq(projects.visibility, 'private'), isNull(projects.deletedAt))).returning({ id: projects.id })
      if (!updated) throw new Error('That content changed before deletion. Reload and try again.')
      return
    }
    default:
      return assertNever(target.contentType)
  }
}

async function restoreTarget(tx: Transaction, target: ContentTarget, previousStatus: string | null, at: Date): Promise<void> {
  switch (target.contentType) {
    case 'capture': {
      const status = isRestorableCaptureStatus(previousStatus) ? previousStatus : 'inbox'
      const [updated] = await tx.update(captures).set({ deletedAt: null, status, updatedAt: at }).where(and(eq(captures.id, target.id), eq(captures.ownerId, target.ownerId), eq(captures.visibility, 'private'), isNotNull(captures.deletedAt))).returning({ id: captures.id })
      if (!updated) throw new Error('That content changed before restoration. Reload and try again.')
      return
    }
    case 'note': {
      const [updated] = await tx.update(notes).set({ deletedAt: null, updatedAt: at }).where(and(eq(notes.id, target.id), eq(notes.ownerId, target.ownerId), eq(notes.visibility, 'private'), isNotNull(notes.deletedAt))).returning({ id: notes.id })
      if (!updated) throw new Error('That content changed before restoration. Reload and try again.')
      return
    }
    case 'file': {
      const [updated] = await tx.update(fileReferences).set({ deletedAt: null, updatedAt: at }).where(and(eq(fileReferences.id, target.id), eq(fileReferences.ownerId, target.ownerId), eq(fileReferences.visibility, 'private'), isNotNull(fileReferences.deletedAt))).returning({ id: fileReferences.id })
      if (!updated) throw new Error('That content changed before restoration. Reload and try again.')
      return
    }
    case 'project': {
      const [updated] = await tx.update(projects).set({ deletedAt: null, updatedAt: at }).where(and(eq(projects.id, target.id), eq(projects.ownerId, target.ownerId), eq(projects.visibility, 'private'), isNotNull(projects.deletedAt))).returning({ id: projects.id })
      if (!updated) throw new Error('That content changed before restoration. Reload and try again.')
      return
    }
    default:
      return assertNever(target.contentType)
  }
}

async function permanentlyDeleteTarget(tx: Transaction, target: ContentTarget): Promise<void> {
  switch (target.contentType) {
    case 'capture': {
      const [deleted] = await tx.delete(captures).where(and(eq(captures.id, target.id), eq(captures.ownerId, target.ownerId), eq(captures.visibility, 'private'), isNotNull(captures.deletedAt))).returning({ id: captures.id })
      if (!deleted) throw new Error('That content changed before permanent deletion. Reload and try again.')
      return
    }
    case 'note': {
      const [deleted] = await tx.delete(notes).where(and(eq(notes.id, target.id), eq(notes.ownerId, target.ownerId), eq(notes.visibility, 'private'), isNotNull(notes.deletedAt))).returning({ id: notes.id })
      if (!deleted) throw new Error('That content changed before permanent deletion. Reload and try again.')
      return
    }
    case 'file': {
      const [deleted] = await tx.delete(fileReferences).where(and(eq(fileReferences.id, target.id), eq(fileReferences.ownerId, target.ownerId), eq(fileReferences.visibility, 'private'), isNotNull(fileReferences.deletedAt))).returning({ id: fileReferences.id })
      if (!deleted) throw new Error('That content changed before permanent deletion. Reload and try again.')
      return
    }
    case 'project': {
      const [deleted] = await tx.delete(projects).where(and(eq(projects.id, target.id), eq(projects.ownerId, target.ownerId), eq(projects.visibility, 'private'), isNotNull(projects.deletedAt))).returning({ id: projects.id })
      if (!deleted) throw new Error('That content changed before permanent deletion. Reload and try again.')
      return
    }
    default:
      return assertNever(target.contentType)
  }
}

export function requestView(request: DataDeletionRequest, at = new Date()) {
  return {
    id: request.id,
    scope: request.scope,
    status: request.status,
    contentType: request.contentType,
    contentId: request.contentId,
    targetLabel: request.targetLabel,
    targetVisibility: request.targetVisibility,
    sharedProjectId: request.sharedProjectId,
    recoverableUntil: request.recoverableUntil?.toISOString() ?? null,
    scheduledFor: request.scheduledFor?.toISOString() ?? null,
    progress: request.progress,
    recoveryAvailable: request.status === 'pending' && request.recoverableUntil !== null && isWithinRecoveryWindow(request.requestedAt, at),
    error: request.error,
    requestedAt: request.requestedAt.toISOString(),
    cancelledAt: request.cancelledAt?.toISOString() ?? null,
    completedAt: request.completedAt?.toISOString() ?? null,
  }
}

export async function listContentTargets(ownerId: string) {
  const [captureRows, noteRows, fileRows, projectRows] = await Promise.all([
    db.query.captures.findMany({ where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.isNull(row.deletedAt)), orderBy: (row, operators) => [operators.desc(row.updatedAt)] }),
    db.query.notes.findMany({ where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.isNull(row.deletedAt)), orderBy: (row, operators) => [operators.desc(row.updatedAt)] }),
    db.query.fileReferences.findMany({ where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.isNull(row.deletedAt)), orderBy: (row, operators) => [operators.desc(row.updatedAt)] }),
    db.query.projects.findMany({ where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.isNull(row.deletedAt)), orderBy: (row, operators) => [operators.desc(row.updatedAt)] }),
  ])
  return [
    ...captureRows.map((row) => ({ contentType: 'capture' as const, id: row.id, label: row.content.slice(0, 120), visibility: row.visibility, archived: row.archivedAt !== null })),
    ...noteRows.map((row) => ({ contentType: 'note' as const, id: row.id, label: row.title?.trim() || row.content.slice(0, 120), visibility: row.visibility, archived: row.archivedAt !== null })),
    ...fileRows.map((row) => ({ contentType: 'file' as const, id: row.id, label: row.name, visibility: row.visibility, archived: row.archivedAt !== null })),
    ...projectRows.map((row) => ({ contentType: 'project' as const, id: row.id, label: row.name, visibility: row.visibility, archived: row.archivedAt !== null })),
  ]
}

export async function listRecentlyDeleted(ownerId: string) {
  const rows = await db.query.dataDeletionRequests.findMany({
    where: (row, operators) => operators.and(operators.eq(row.ownerId, ownerId), operators.eq(row.scope, 'content')),
    orderBy: (row, operators) => [operators.desc(row.requestedAt), operators.desc(row.id)],
  })
  return rows.map((row) => requestView(row))
}

export async function deleteContent(input: {
  ownerId: string
  contentType: ContentType
  contentId: string
  confirmation: string
  at?: Date
}) {
  if (input.confirmation !== RECOVERABLE_DELETION_CONFIRMATION) {
    throw new Error(`Type ${RECOVERABLE_DELETION_CONFIRMATION} to confirm the recoverable deletion.`)
  }
  const at = input.at ?? new Date()
  const target = await loadContentTarget(input.contentType, input.contentId)
  if (!target) throw new Error('That content could not be found.')
  const decision = evaluateContentDeletion({ mode: 'recoverable', actorId: input.ownerId, ownerId: target.ownerId, visibility: target.visibility, deletedAt: target.deletedAt, hasProvenanceDependents: false, confirmation: input.confirmation, now: at })
  if (!decision.ok) rejectDecision(decision)

  const recoverableUntil = new Date(at.getTime() + 30 * 24 * 60 * 60 * 1000)
  const request = await db.transaction(async (tx) => {
    const [created] = await tx.insert(dataDeletionRequests).values({
      ownerId: input.ownerId,
      scope: 'content',
      contentType: target.contentType,
      contentId: target.id,
      targetLabel: target.label,
      targetOwnerId: target.ownerId,
      targetVisibility: target.visibility,
      sharedProjectId: target.sharedProjectId,
      previousStatus: target.previousStatus,
      recoverableUntil,
      progress: 100,
      requestedAt: at,
      updatedAt: at,
    }).returning()
    if (!created) throw new Error('Deletion could not be started.')
    await softDeleteTarget(tx, target, at)
    await tx.insert(dataDeletionAuditEvents).values({
      ownerId: input.ownerId,
      requestId: created.id,
      action: 'content_soft_deleted',
      contentType: target.contentType,
      contentId: target.id,
      targetOwnerId: target.ownerId,
      visibility: target.visibility,
      sharedProjectId: target.sharedProjectId,
      summary: `${target.contentType} moved to Recently deleted for 30 days.`,
      createdAt: at,
    })
    return created
  })
  return requestView(request, at)
}

export async function restoreContent(ownerId: string, requestId: string, at = new Date()) {
  const request = await db.query.dataDeletionRequests.findFirst({ where: (row, operators) => operators.and(operators.eq(row.id, requestId), operators.eq(row.ownerId, ownerId), operators.eq(row.scope, 'content')) })
  if (!request || request.status !== 'pending') throw new Error('That deleted content is no longer available to restore.')
  if (!request.recoverableUntil || !isWithinRecoveryWindow(request.requestedAt, at)) throw new Error('The 30-day recovery window has ended. Permanent deletion is now the remaining option.')
  if (!isContentType(request.contentType) || !request.contentId) throw new Error('The deleted content target is unavailable.')
  const target = await loadContentTarget(request.contentType, request.contentId)
  if (!target || target.ownerId !== ownerId || !target.deletedAt) throw new Error('That deleted content is no longer available to restore.')

  const updated = await db.transaction(async (tx) => {
    await restoreTarget(tx, target, request.previousStatus, at)
    const [restored] = await tx.update(dataDeletionRequests).set({ status: 'cancelled', cancelledAt: at, progress: 100, updatedAt: at }).where(and(eq(dataDeletionRequests.id, request.id), eq(dataDeletionRequests.status, 'pending'))).returning()
    if (!restored) throw new Error('That deletion changed. Reload and try again.')
    await tx.insert(dataDeletionAuditEvents).values({ ownerId, requestId: request.id, action: 'content_restored', contentType: target.contentType, contentId: target.id, targetOwnerId: target.ownerId, visibility: target.visibility, sharedProjectId: target.sharedProjectId, summary: `${target.contentType} restored from Recently deleted.`, createdAt: at })
    return restored
  })
  return requestView(updated, at)
}

export async function permanentlyDeleteContent(input: { ownerId: string; requestId: string; confirmation: string; at?: Date }) {
  const at = input.at ?? new Date()
  const request = await db.query.dataDeletionRequests.findFirst({ where: (row, operators) => operators.and(operators.eq(row.id, input.requestId), operators.eq(row.ownerId, input.ownerId), operators.eq(row.scope, 'content')) })
  if (!request || request.status !== 'pending' || !isContentType(request.contentType) || !request.contentId) throw new Error('That deleted content is no longer available for permanent deletion.')
  const target = await loadContentTarget(request.contentType, request.contentId)
  if (!target) throw new Error('That deleted content is no longer available for permanent deletion.')
  const dependent = await hasProvenanceDependents(target)
  const decision = evaluateContentDeletion({ mode: 'permanent', actorId: input.ownerId, ownerId: target.ownerId, visibility: target.visibility, deletedAt: target.deletedAt, hasProvenanceDependents: dependent, confirmation: input.confirmation, now: at })
  if (!decision.ok) rejectDecision(decision)
  const completed = await db.transaction(async (tx) => {
    await permanentlyDeleteTarget(tx, target)
    const [updated] = await tx.update(dataDeletionRequests).set({ status: 'completed', completedAt: at, progress: 100, updatedAt: at }).where(and(eq(dataDeletionRequests.id, request.id), eq(dataDeletionRequests.status, 'pending'))).returning()
    if (!updated) throw new Error('That deletion changed. Reload and try again.')
    await tx.insert(dataDeletionAuditEvents).values({ ownerId: input.ownerId, requestId: request.id, action: 'content_permanently_deleted', contentType: target.contentType, contentId: target.id, targetOwnerId: target.ownerId, visibility: target.visibility, sharedProjectId: target.sharedProjectId, summary: `${target.contentType} permanently deleted after explicit confirmation.`, createdAt: at })
    return updated
  })
  return requestView(completed, at)
}

export async function getAccountDeletion(ownerId: string) {
  const row = await db.query.dataDeletionRequests.findFirst({ where: (item, operators) => operators.and(operators.eq(item.ownerId, ownerId), operators.eq(item.scope, 'account')), orderBy: (item, operators) => [operators.desc(item.requestedAt), operators.desc(item.id)] })
  return row ? requestView(row) : null
}

export { loadContentTarget, hasProvenanceDependents, restoreTarget }
