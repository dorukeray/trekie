import { TRPCError } from '@trpc/server'
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  captures,
  continuityConflicts,
  continuityMutations,
  focusSessions,
  nextActions,
  notes,
  projects,
  sessionCloses,
  sourceRecords,
} from '../../db/schema.ts'
import type { NoteContentBlockMetadata } from '../../db/schema.ts'
import {
  CAPTURE_EXTRACTION_STATUSES,
  CAPTURE_TYPES,
  validateCaptureInput,
} from '../../domain/capture.ts'
import {
  validateNoteContentBlocks,
  validateNoteDraft,
  validateSourceRecordDraft,
} from '../../domain/notes.ts'
import {
  validatePause,
  validateResume,
  validateSessionClose,
} from '../../domain/focus.ts'
import {
  classifyRevisionMismatch,
  duplicateOutcome,
} from '../../domain/continuity.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { recordProgressEvent } from '../progress-store.ts'

const noteBlockInput = z.object({
  id: z.string().optional(),
  text: z.string(),
  integrity: z.string().optional(),
  sourceRecordId: z.string().nullable().optional(),
})

const sourceRecordInput = z.object({
  id: z.string().optional(),
  clientId: z.string().optional(),
  reference: z.string(),
  integrityType: z.string().optional(),
  author: z.string().optional(),
  publicationDate: z.string().optional(),
  accessDate: z.string().optional(),
  locator: z.string().optional(),
  excerpt: z.string().optional(),
})

const attachmentInput = z.object({
  kind: z.enum(['voice', 'link', 'image', 'file', 'shared']),
  name: z.string(),
  mediaType: z.string(),
  size: z.number().int(),
  reference: z.string(),
  dataUrl: z.string().optional(),
})

const capturePayload = z.object({
  content: z.string(),
  captureType: z.enum(CAPTURE_TYPES).optional(),
  source: z.string().optional(),
  extractionStatus: z.enum(CAPTURE_EXTRACTION_STATUSES).optional(),
  attachment: attachmentInput.optional(),
})

const notePayload = z.object({
  title: z.string().nullable().optional(),
  content: z.string(),
  blocks: z.array(noteBlockInput).optional(),
  sourceRecords: z.array(sourceRecordInput).optional(),
})

const focusNotesPayload = z.object({ notes: z.string() })

const focusTransitionPayload = z.object({
  action: z.enum(['pause', 'resume', 'block']),
  notes: z.string().optional(),
})

const sessionClosePayload = z.object({
  closeId: z.string().uuid(),
  result: z.string(),
  progressSummary: z.string(),
  remainingIssue: z.string(),
  nextAction: z.string(),
  restartSummary: z.string(),
})

export const continuityChangeInput = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('capture_create'),
    idempotencyKey: z.string().min(1),
    entityId: z.string().uuid(),
    payload: capturePayload,
  }),
  z.object({
    type: z.literal('note_create'),
    idempotencyKey: z.string().min(1),
    entityId: z.string().uuid(),
    payload: notePayload,
  }),
  z.object({
    type: z.literal('note_update'),
    idempotencyKey: z.string().min(1),
    entityId: z.string().uuid(),
    baseRevision: z.number().int().positive(),
    payload: notePayload,
  }),
  z.object({
    type: z.literal('focus_update_notes'),
    idempotencyKey: z.string().min(1),
    entityId: z.string().uuid(),
    baseRevision: z.number().int().positive(),
    payload: focusNotesPayload,
  }),
  z.object({
    type: z.literal('focus_transition'),
    idempotencyKey: z.string().min(1),
    entityId: z.string().uuid(),
    baseRevision: z.number().int().positive(),
    payload: focusTransitionPayload,
  }),
  z.object({
    type: z.literal('session_close'),
    idempotencyKey: z.string().min(1),
    entityId: z.string().uuid(),
    baseRevision: z.number().int().positive(),
    baseProjectRevision: z.number().int().positive(),
    payload: sessionClosePayload,
  }),
])

export type ContinuityChangeInput = z.infer<typeof continuityChangeInput>

type ContinuitySuccess = {
  status: 'synchronized'
  idempotencyKey: string
  entityId: string
  serverRevision: number
}

type ContinuityDuplicate = {
  status: 'duplicate'
  idempotencyKey: string
  entityId: string
  serverRevision: number
}

type ContinuityMismatch = {
  status: 'stale' | 'conflict'
  idempotencyKey: string
  entityId: string
  scope: string
  baseRevision: number
  serverRevision: number
  serverUpdatedAt: string
  localVersion: Record<string, unknown>
  serverVersion: Record<string, unknown>
  conflictId: string
}

type ContinuityFailure = {
  status: 'failed'
  idempotencyKey: string
  entityId: string
  message: string
}

export type ContinuitySyncResult =
  | ContinuitySuccess
  | ContinuityDuplicate
  | ContinuityMismatch
  | ContinuityFailure

type ResolutionResult =
  | { status: 'resolved'; conflictId: string; entityId: string; serverRevision: number }
  | { status: 'discarded'; conflictId: string; entityId: string; serverRevision: number }

type NotePayload = z.infer<typeof notePayload>
type SourceRecordDraftInput = z.infer<typeof sourceRecordInput>

type NoteServerVersion = {
  title: string | null
  content: string
  blocks: NoteContentBlockMetadata[]
  sourceRecords: Array<{
    id: string
    reference: string
    integrityType: string | null
    author: string | null
    locator: string | null
    excerpt: string | null
  }>
}

type ContinuityEntity = 'capture' | 'note' | 'focus_session' | 'session_close'

function entityFor(input: ContinuityChangeInput): ContinuityEntity {
  switch (input.type) {
    case 'capture_create':
      return 'capture'
    case 'note_create':
    case 'note_update':
      return 'note'
    case 'focus_update_notes':
    case 'focus_transition':
      return 'focus_session'
    case 'session_close':
      return 'session_close'
  }
}

function revisionFor(input: ContinuityChangeInput) {
  switch (input.type) {
    case 'capture_create':
    case 'note_create':
      return 1
    case 'note_update':
    case 'focus_update_notes':
    case 'focus_transition':
    case 'session_close':
      return input.baseRevision
  }
}

function payloadFor(input: ContinuityChangeInput): Record<string, unknown> {
  return input.payload
}

function operationFor(input: ContinuityChangeInput): string {
  return input.type
}

function noteBlocksOrLegacy(input: NotePayload) {
  if (input.blocks) return validateNoteContentBlocks(input.blocks)
  return validateNoteContentBlocks([
    {
      id: 'legacy',
      text: input.content,
    },
  ])
}

function validateSourceRecords(inputs: Array<SourceRecordDraftInput> | undefined) {
  const records = inputs ?? []
  const validated = records.map((record) => ({
    id: record.id,
    clientId: record.clientId,
    validation: validateSourceRecordDraft(record),
  }))
  const invalid = validated.find((record) => !record.validation.ok)
  if (invalid && !invalid.validation.ok) {
    const message =
      Object.values(invalid.validation.errors)[0] ?? 'Complete the source record.'
    throw new TRPCError({ code: 'BAD_REQUEST', message })
  }
  return validated
    .map((record) => ({
      id: record.id ?? crypto.randomUUID(),
      clientId: record.clientId ?? record.id,
      existing: Boolean(record.id),
      draft: record.validation.ok ? record.validation.draft : null,
    }))
    .filter(
      (record): record is {
        id: string
        clientId: string | undefined
        existing: boolean
        draft: NonNullable<typeof record.draft>
      } => record.draft !== null,
    )
}

function resolveBlockSourceRecords(
  blocks: Array<NoteContentBlockMetadata>,
  records: ReturnType<typeof validateSourceRecords>,
) {
  const recordIds = new Map<string, string>()
  for (const record of records) {
    recordIds.set(record.id, record.id)
    if (record.clientId) recordIds.set(record.clientId, record.id)
  }

  return blocks.map((block) => {
    if (!block.sourceRecordId) return block
    const sourceRecordId = recordIds.get(block.sourceRecordId)
    if (!sourceRecordId) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Choose a source record that is included with this Note.',
      })
    }
    return { ...block, sourceRecordId }
  })
}

function ensureIntegrityBlockSourceRequirements(
  blocks: Array<NoteContentBlockMetadata>,
  records: ReadonlyArray<{ id: string; locator: string | null; author: string | null }>,
) {
  const recordById = new Map(records.map((record) => [record.id, record]))
  for (const block of blocks) {
    const source = block.sourceRecordId ? recordById.get(block.sourceRecordId) : null
    if (block.integrity === 'direct_quotation' && !source?.locator) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Direct quotations need a linked source record with a locator.',
      })
    }
    if (block.integrity === 'source_summary' && !source?.author) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Source summaries need a linked source record with an author.',
      })
    }
  }
}

function ensureSourceRecordsBelongToNote(
  records: ReturnType<typeof validateSourceRecords>,
  ownedRecordIds: ReadonlySet<string>,
) {
  if (records.some((record) => record.existing && !ownedRecordIds.has(record.id))) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That source record does not belong to this Note.',
    })
  }
}

function ownerMutationWhere(ownerId: string, idempotencyKey: string) {
  return and(
    eq(continuityMutations.ownerId, ownerId),
    eq(continuityMutations.idempotencyKey, idempotencyKey),
  )
}

async function loadMutation(ownerId: string, idempotencyKey: string) {
  const [mutation] = await db
    .select()
    .from(continuityMutations)
    .where(ownerMutationWhere(ownerId, idempotencyKey))
    .limit(1)
  return mutation ?? null
}

async function ensureMutation(
  ownerId: string,
  input: ContinuityChangeInput,
) {
  const existing = await loadMutation(ownerId, input.idempotencyKey)
  if (existing) {
    if (existing.status === 'failed') {
      const [retried] = await db
        .update(continuityMutations)
        .set({
          status: 'pending',
          failureMessage: null,
          updatedAt: new Date(),
        })
        .where(ownerMutationWhere(ownerId, input.idempotencyKey))
        .returning()
      return retried ?? existing
    }
    return existing
  }

  const [created] = await db
    .insert(continuityMutations)
    .values({
      ownerId,
      idempotencyKey: input.idempotencyKey,
      entityType: entityFor(input),
      entityId: input.entityId,
      operation: operationFor(input),
      payload: payloadFor(input),
      status: 'pending',
    })
    .onConflictDoNothing({
      target: [continuityMutations.ownerId, continuityMutations.idempotencyKey],
    })
    .returning()
  if (created) return created

  const raced = await loadMutation(ownerId, input.idempotencyKey)
  if (!raced) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'The synchronization receipt could not be created.',
    })
  }
  return raced
}

function synchronizedResult(
  input: ContinuityChangeInput,
  serverRevision: number,
): ContinuitySuccess {
  return {
    status: 'synchronized',
    idempotencyKey: input.idempotencyKey,
    entityId: input.entityId,
    serverRevision,
  }
}

async function markSynchronized(
  mutationId: string,
  ownerId: string,
  serverRevision: number,
) {
  await db
    .update(continuityMutations)
    .set({
      status: 'synchronized',
      serverRevision,
      failureMessage: null,
      appliedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(eq(continuityMutations.id, mutationId), eq(continuityMutations.ownerId, ownerId)),
    )
}

async function markFailed(
  mutationId: string,
  ownerId: string,
  message: string,
): Promise<void> {
  await db
    .update(continuityMutations)
    .set({
      status: 'failed',
      failureMessage: message,
      updatedAt: new Date(),
    })
    .where(
      and(eq(continuityMutations.id, mutationId), eq(continuityMutations.ownerId, ownerId)),
    )
}

async function existingMutationResult(
  mutation: typeof continuityMutations.$inferSelect,
  input: ContinuityChangeInput,
): Promise<ContinuitySyncResult | null> {
  if (mutation.status === 'pending') return null
  if (mutation.status === 'failed') {
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: mutation.failureMessage ?? 'Synchronization failed. Try again.',
    }
  }
  if (mutation.status === 'synchronized' || mutation.status === 'duplicate') {
    return duplicateOutcome({
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      serverRevision: mutation.serverRevision ?? revisionFor(input),
    })
  }

  const [conflict] = await db
    .select()
    .from(continuityConflicts)
    .where(
      and(
        eq(continuityConflicts.mutationId, mutation.id),
        eq(continuityConflicts.ownerId, mutation.ownerId),
        eq(continuityConflicts.status, 'open'),
      ),
    )
    .orderBy(desc(continuityConflicts.createdAt))
    .limit(1)
  if (!conflict) return null
  return {
    status: mutation.status === 'conflict' ? 'conflict' : 'stale',
    idempotencyKey: input.idempotencyKey,
    entityId: input.entityId,
    scope: conflict.scope,
    baseRevision: conflict.baseRevision,
    serverRevision: conflict.serverRevision,
    serverUpdatedAt: conflict.serverUpdatedAt.toISOString(),
    localVersion: conflict.localVersion,
    serverVersion: conflict.serverVersion,
    conflictId: conflict.id,
  }
}

async function noteVersion(noteId: string, ownerId: string) {
  const [note] = await db
    .select()
    .from(notes)
    .where(
      and(eq(notes.id, noteId), eq(notes.ownerId, ownerId), isNull(notes.deletedAt)),
    )
    .limit(1)
  if (!note) return null
  const records = await db
    .select()
    .from(sourceRecords)
    .where(and(eq(sourceRecords.noteId, note.id), isNull(sourceRecords.deletedAt)))
    .orderBy(asc(sourceRecords.createdAt), asc(sourceRecords.id))
  return {
    revision: note.revision,
    version: {
      title: note.title,
      content: note.content,
      blocks: note.contentBlocks,
      sourceRecords: records.map((record) => ({
        id: record.id,
        reference: record.reference,
        integrityType: record.integrityType,
        author: record.author,
        locator: record.locator,
        excerpt: record.excerpt,
      })),
    } satisfies NoteServerVersion,
    updatedAt: note.updatedAt,
  }
}

function focusVersion(session: typeof focusSessions.$inferSelect) {
  return {
    state: session.state,
    notes: session.notes ?? '',
    currentAction: session.currentAction,
  } satisfies Record<string, unknown>
}

async function openMismatch(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: ContinuityChangeInput,
  mismatch: {
    kind: 'stale' | 'conflict'
    baseRevision?: number
    scope: string
    serverRevision: number
    serverUpdatedAt: Date
    localVersion: Record<string, unknown>
    serverVersion: Record<string, unknown>
  },
): Promise<ContinuityMismatch> {
  const [conflict] = await db
    .insert(continuityConflicts)
    .values({
      ownerId,
      mutationId: mutation.id,
      entityType: entityFor(input),
      entityId: input.entityId,
      scope: mismatch.scope,
      baseRevision: mismatch.baseRevision ?? revisionFor(input),
      serverRevision: mismatch.serverRevision,
      serverUpdatedAt: mismatch.serverUpdatedAt,
      localVersion: mismatch.localVersion,
      serverVersion: mismatch.serverVersion,
      status: 'open',
    })
    .returning()
  if (!conflict) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'The synchronization conflict could not be recorded.',
    })
  }

  await db
    .update(continuityMutations)
    .set({
      status: mismatch.kind,
      serverRevision: mismatch.serverRevision,
      updatedAt: new Date(),
    })
    .where(and(eq(continuityMutations.id, mutation.id), eq(continuityMutations.ownerId, ownerId)))

  return {
    ...classifyRevisionMismatch({
      kind: mismatch.kind,
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      scope: mismatch.scope,
      baseRevision: mismatch.baseRevision ?? revisionFor(input),
      serverRevision: mismatch.serverRevision,
      serverUpdatedAt: mismatch.serverUpdatedAt.toISOString(),
      localVersion: mismatch.localVersion,
      serverVersion: mismatch.serverVersion,
    }),
    conflictId: conflict.id,
  }
}

async function applyCaptureCreate(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: Extract<ContinuityChangeInput, { type: 'capture_create' }>,
): Promise<ContinuitySyncResult> {
  const existing = await db
    .select({ id: captures.id, revision: captures.revision })
    .from(captures)
    .where(and(eq(captures.id, input.entityId), eq(captures.ownerId, ownerId)))
    .limit(1)
  if (existing[0]) {
    await db
      .update(continuityMutations)
      .set({
        status: 'duplicate',
        serverRevision: existing[0].revision,
        appliedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(continuityMutations.id, mutation.id))
    return duplicateOutcome({
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      serverRevision: existing[0].revision,
    })
  }

  const validation = validateCaptureInput(input.payload)
  if (!validation.ok) {
    await markFailed(mutation.id, ownerId, validation.message)
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: validation.message,
    }
  }

  try {
    await db.insert(captures).values({
      id: input.entityId,
      ownerId,
      content: validation.capture.content,
      captureType: validation.capture.captureType,
      source: validation.capture.source,
      attachment: validation.capture.attachment ?? undefined,
      extractionStatus: validation.capture.extractionStatus,
      origin: 'user',
      status: 'inbox',
      visibility: 'private',
      receivedAt: new Date(),
    })
    await markSynchronized(mutation.id, ownerId, 1)
    return synchronizedResult(input, 1)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Capture synchronization failed.'
    await markFailed(mutation.id, ownerId, message)
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'Capture synchronization failed. It remains on this device.',
    }
  }
}

async function prepareNote(
  ownerId: string,
  input: NotePayload,
  existingRecordIds: ReadonlySet<string>,
) {
  const blocks = noteBlocksOrLegacy(input)
  if (!blocks.ok) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: blocks.errors.blocks })
  }
  const validation = validateNoteDraft({
    title: input.title ?? undefined,
    content: blocks.content,
    sourceIntegrity: blocks.sourceIntegrity ?? undefined,
  })
  if (!validation.ok) {
    const message =
      validation.errors.content ??
      validation.errors.title ??
      validation.errors.sourceIntegrity ??
      'Complete the Note before saving.'
    throw new TRPCError({ code: 'BAD_REQUEST', message })
  }

  const sourceDrafts = validateSourceRecords(input.sourceRecords)
  ensureSourceRecordsBelongToNote(sourceDrafts, existingRecordIds)
  const contentBlocks = resolveBlockSourceRecords(blocks.blocks, sourceDrafts)
  ensureIntegrityBlockSourceRequirements(
    contentBlocks,
    sourceDrafts.map(({ id, draft }) => ({
      id,
      locator: draft.locator,
      author: draft.author,
    })),
  )

  return {
    ownerId,
    title: validation.draft.title,
    content: validation.draft.content,
    sourceIntegrity: validation.draft.sourceIntegrity,
    contentBlocks,
    sourceDrafts,
  }
}

async function applyNoteCreate(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: Extract<ContinuityChangeInput, { type: 'note_create' }>,
): Promise<ContinuitySyncResult> {
  const existing = await db
    .select({ id: notes.id, revision: notes.revision })
    .from(notes)
    .where(and(eq(notes.id, input.entityId), eq(notes.ownerId, ownerId)))
    .limit(1)
  if (existing[0]) {
    await db
      .update(continuityMutations)
      .set({
        status: 'duplicate',
        serverRevision: existing[0].revision,
        appliedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(continuityMutations.id, mutation.id))
    return duplicateOutcome({
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      serverRevision: existing[0].revision,
    })
  }

  try {
    const prepared = await prepareNote(ownerId, input.payload, new Set())
    await db.transaction(async (tx) => {
      await tx.insert(notes).values({
        id: input.entityId,
        ownerId,
        title: prepared.title,
        content: prepared.content,
        sourceIntegrity: prepared.sourceIntegrity,
        contentBlocks: prepared.contentBlocks,
      })
      if (prepared.sourceDrafts.length > 0) {
        await tx.insert(sourceRecords).values(
          prepared.sourceDrafts.map(({ id, draft }) => ({
            id,
            ownerId,
            noteId: input.entityId,
            reference: draft.reference,
            integrityType: draft.integrityType,
            author: draft.author,
            publicationDate: draft.publicationDate,
            accessDate: draft.accessDate,
            locator: draft.locator,
            excerpt: draft.excerpt,
          })),
        )
      }
    })
    await markSynchronized(mutation.id, ownerId, 1)
    return synchronizedResult(input, 1)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Note synchronization failed.'
    await markFailed(mutation.id, ownerId, message)
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'Note synchronization failed. Your local draft remains available.',
    }
  }
}

async function applyNoteUpdate(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: Extract<ContinuityChangeInput, { type: 'note_update' }>,
): Promise<ContinuitySyncResult> {
  const current = await noteVersion(input.entityId, ownerId)
  if (!current) {
    await markFailed(mutation.id, ownerId, 'That Note could not be found.')
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'That Note could not be found. Your local draft remains available.',
    }
  }
  if (current.revision !== input.baseRevision) {
    return openMismatch(ownerId, mutation, input, {
      kind: 'conflict',
      scope: 'Note title, content, integrity blocks, and source records',
      serverRevision: current.revision,
      serverUpdatedAt: current.updatedAt,
      localVersion: input.payload,
      serverVersion: current.version,
    })
  }

  try {
    const existingRecordIds = new Set(
      current.version.sourceRecords.map((record) => record.id),
    )
    const prepared = await prepareNote(ownerId, input.payload, existingRecordIds)
    const nextRevision = current.revision + 1
    const updatedAt = new Date()
    await db.transaction(async (tx) => {
      await tx
        .update(notes)
        .set({
          title: prepared.title,
          content: prepared.content,
          sourceIntegrity: prepared.sourceIntegrity,
          contentBlocks: prepared.contentBlocks,
          revision: nextRevision,
          updatedAt,
        })
        .where(and(eq(notes.id, input.entityId), eq(notes.ownerId, ownerId)))

      for (const { id, existing, draft } of prepared.sourceDrafts) {
        if (existing) {
          await tx
            .update(sourceRecords)
            .set({
              reference: draft.reference,
              integrityType: draft.integrityType,
              author: draft.author,
              publicationDate: draft.publicationDate,
              accessDate: draft.accessDate,
              locator: draft.locator,
              excerpt: draft.excerpt,
              revision: nextRevision,
              updatedAt,
            })
            .where(
              and(
                eq(sourceRecords.id, id),
                eq(sourceRecords.noteId, input.entityId),
                eq(sourceRecords.ownerId, ownerId),
              ),
            )
        } else {
          await tx.insert(sourceRecords).values({
            id,
            ownerId,
            noteId: input.entityId,
            reference: draft.reference,
            integrityType: draft.integrityType,
            author: draft.author,
            publicationDate: draft.publicationDate,
            accessDate: draft.accessDate,
            locator: draft.locator,
            excerpt: draft.excerpt,
            revision: nextRevision,
            updatedAt,
          })
        }
      }
    })
    await markSynchronized(mutation.id, ownerId, nextRevision)
    return synchronizedResult(input, nextRevision)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Note synchronization failed.'
    await markFailed(mutation.id, ownerId, message)
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'Note synchronization failed. Your local draft remains available.',
    }
  }
}

async function applyFocusNotes(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: Extract<ContinuityChangeInput, { type: 'focus_update_notes' }>,
): Promise<ContinuitySyncResult> {
  const [session] = await db
    .select()
    .from(focusSessions)
    .where(
      and(
        eq(focusSessions.id, input.entityId),
        eq(focusSessions.ownerId, ownerId),
        isNull(focusSessions.deletedAt),
      ),
    )
    .limit(1)
  if (!session) {
    await markFailed(mutation.id, ownerId, 'That Focus session could not be found.')
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'That Focus session could not be found. The local note remains available.',
    }
  }
  if (session.revision !== input.baseRevision) {
    return openMismatch(ownerId, mutation, input, {
      kind: 'conflict',
      scope: 'Active Focus progress notes',
      serverRevision: session.revision,
      serverUpdatedAt: session.updatedAt,
      localVersion: input.payload,
      serverVersion: focusVersion(session),
    })
  }
  const nextRevision = session.revision + 1
  await db
    .update(focusSessions)
    .set({
      notes: input.payload.notes,
      revision: nextRevision,
      updatedAt: new Date(),
    })
    .where(and(eq(focusSessions.id, session.id), eq(focusSessions.ownerId, ownerId)))
  await markSynchronized(mutation.id, ownerId, nextRevision)
  return synchronizedResult(input, nextRevision)
}

async function applyFocusTransition(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: Extract<ContinuityChangeInput, { type: 'focus_transition' }>,
): Promise<ContinuitySyncResult> {
  const [session] = await db
    .select()
    .from(focusSessions)
    .where(
      and(
        eq(focusSessions.id, input.entityId),
        eq(focusSessions.ownerId, ownerId),
        isNull(focusSessions.deletedAt),
      ),
    )
    .limit(1)
  if (!session) {
    await markFailed(mutation.id, ownerId, 'That Focus session could not be found.')
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'That Focus session could not be found. The local Focus remains available.',
    }
  }
  if (session.revision !== input.baseRevision) {
    return openMismatch(ownerId, mutation, input, {
      kind: 'stale',
      scope: 'Active Focus state and elapsed-time record',
      serverRevision: session.revision,
      serverUpdatedAt: session.updatedAt,
      localVersion: input.payload,
      serverVersion: focusVersion(session),
    })
  }

  const updatedAt = new Date()
  const nextRevision = session.revision + 1
  if (input.payload.action === 'pause') {
    const validation = validatePause(session.state)
    if (!validation.ok) {
      await markFailed(mutation.id, ownerId, validation.message)
      return {
        status: 'failed',
        idempotencyKey: input.idempotencyKey,
        entityId: input.entityId,
        message: validation.message,
      }
    }
    await db
      .update(focusSessions)
      .set({
        state: 'paused',
        pausedAt: updatedAt,
        notes: input.payload.notes ?? session.notes,
        revision: nextRevision,
        updatedAt,
      })
      .where(eq(focusSessions.id, session.id))
  } else if (input.payload.action === 'resume') {
    const validation = validateResume(session.state)
    if (!validation.ok || !session.pausedAt) {
      const message = validation.ok
        ? 'That Focus session has no pause timestamp.'
        : validation.message
      await markFailed(mutation.id, ownerId, message)
      return {
        status: 'failed',
        idempotencyKey: input.idempotencyKey,
        entityId: input.entityId,
        message,
      }
    }
    await db
      .update(focusSessions)
      .set({
        state: 'active',
        pausedAt: null,
        accumulatedPauseMs:
          session.accumulatedPauseMs + Math.max(0, Date.now() - session.pausedAt.getTime()),
        revision: nextRevision,
        updatedAt,
      })
      .where(eq(focusSessions.id, session.id))
  } else {
    if (session.state !== 'active') {
      const message = 'That Focus session is not active.'
      await markFailed(mutation.id, ownerId, message)
      return {
        status: 'failed',
        idempotencyKey: input.idempotencyKey,
        entityId: input.entityId,
        message,
      }
    }
    await db
      .update(focusSessions)
      .set({ state: 'blocked', revision: nextRevision, updatedAt })
      .where(eq(focusSessions.id, session.id))
  }

  await markSynchronized(mutation.id, ownerId, nextRevision)
  return synchronizedResult(input, nextRevision)
}

async function currentNextActionForProject(projectId: string) {
  const [row] = await db
    .select({ action: nextActions.action })
    .from(nextActions)
    .where(eq(nextActions.projectId, projectId))
    .orderBy(desc(nextActions.createdAt), desc(nextActions.id))
    .limit(1)
  return row?.action ?? null
}

async function applySessionClose(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: Extract<ContinuityChangeInput, { type: 'session_close' }>,
): Promise<ContinuitySyncResult> {
  const [session] = await db
    .select()
    .from(focusSessions)
    .where(
      and(
        eq(focusSessions.id, input.entityId),
        eq(focusSessions.ownerId, ownerId),
        isNull(focusSessions.deletedAt),
      ),
    )
    .limit(1)
  if (!session) {
    await markFailed(mutation.id, ownerId, 'That Focus session could not be found.')
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'That Focus session could not be found. Your close draft remains available.',
    }
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, session.projectId), eq(projects.ownerId, ownerId)))
    .limit(1)
  if (!project) {
    await markFailed(mutation.id, ownerId, 'That Project could not be found.')
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'That Project could not be found. Your close draft remains available.',
    }
  }

  if (session.revision !== input.baseRevision) {
    return openMismatch(ownerId, mutation, input, {
      kind: 'stale',
      scope: 'Focus session close and Project next action',
      serverRevision: session.revision,
      serverUpdatedAt: session.updatedAt,
      localVersion: input.payload,
      serverVersion: {
        state: session.state,
        projectRevision: project.revision,
        nextAction: await currentNextActionForProject(project.id),
        updatedAt: session.updatedAt.toISOString(),
      },
    })
  }
  if (project.revision !== input.baseProjectRevision) {
    return openMismatch(ownerId, mutation, input, {
      kind: 'stale',
      baseRevision: input.baseProjectRevision,
      scope: 'Focus session close and Project next action',
      serverRevision: project.revision,
      serverUpdatedAt: project.updatedAt,
      localVersion: input.payload,
      serverVersion: {
        state: session.state,
        projectRevision: project.revision,
        nextAction: await currentNextActionForProject(project.id),
        updatedAt: project.updatedAt.toISOString(),
      },
    })
  }
  if (session.state !== 'active' && session.state !== 'blocked' && session.state !== 'paused') {
    const existingClose = await db
      .select({ id: sessionCloses.id })
      .from(sessionCloses)
      .where(
        and(
          eq(sessionCloses.focusSessionId, session.id),
          eq(sessionCloses.ownerId, ownerId),
        ),
      )
      .limit(1)
    if (existingClose[0]) {
      await db
        .update(continuityMutations)
        .set({
          status: 'duplicate',
          serverRevision: session.revision,
          appliedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(continuityMutations.id, mutation.id))
      return duplicateOutcome({
        idempotencyKey: input.idempotencyKey,
        entityId: input.entityId,
        serverRevision: session.revision,
      })
    }
    await markFailed(mutation.id, ownerId, 'That Focus session is no longer active.')
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: 'That Focus session is no longer active. Review the saved close.',
    }
  }

  const close = validateSessionClose({
    result: input.payload.result,
    progressSummary: input.payload.progressSummary,
    remainingIssue: input.payload.remainingIssue,
    nextAction: input.payload.nextAction,
    restartSummary: input.payload.restartSummary,
    projectStatus: project.status,
  })
  if (!close.ok) {
    await markFailed(mutation.id, ownerId, close.message)
    return {
      status: 'failed',
      idempotencyKey: input.idempotencyKey,
      entityId: input.entityId,
      message: close.message,
    }
  }

  const priorAction = await currentNextActionForProject(project.id)
  const closedAt = new Date()
  const nextRevision = session.revision + 1
  await db.transaction(async (tx) => {
    await tx.insert(sessionCloses).values({
      id: input.payload.closeId,
      ownerId,
      focusSessionId: session.id,
      result: close.close.result,
      progressSummary: close.close.progressSummary,
      remainingIssue: close.close.remainingIssue || null,
      nextAction: close.close.nextAction || null,
      restartSummary: close.close.restartSummary || null,
    })

    await tx
      .update(focusSessions)
      .set({ state: 'closed', endedAt: closedAt, revision: nextRevision, updatedAt: closedAt })
      .where(and(eq(focusSessions.id, session.id), eq(focusSessions.ownerId, ownerId)))

    if (close.close.nextAction && close.close.nextAction !== priorAction) {
      await tx
        .update(nextActions)
        .set({ validity: 'invalidated', updatedAt: closedAt })
        .where(eq(nextActions.projectId, project.id))
      await tx.insert(nextActions).values({
        projectId: project.id,
        action: close.close.nextAction,
      })
      await tx
        .update(projects)
        .set({ revision: sql`${projects.revision} + 1`, updatedAt: closedAt })
        .where(eq(projects.id, project.id))
    }

    if (close.close.result === 'meaningful_progress' || close.close.result === 'completed') {
      await recordProgressEvent(tx, {
        ownerId,
        eventType: 'meaningful_focus',
        sourceType: 'focus_session',
        sourceId: session.id,
        occurredAt: closedAt,
      })
      await recordProgressEvent(tx, {
        ownerId,
        eventType: 'project_advancement',
        sourceType: 'focus_session',
        sourceId: session.id,
        occurredAt: closedAt,
      })
    }
  })
  await markSynchronized(mutation.id, ownerId, nextRevision)
  return synchronizedResult(input, nextRevision)
}

async function applyMutation(
  ownerId: string,
  mutation: typeof continuityMutations.$inferSelect,
  input: ContinuityChangeInput,
): Promise<ContinuitySyncResult> {
  switch (input.type) {
    case 'capture_create':
      return applyCaptureCreate(ownerId, mutation, input)
    case 'note_create':
      return applyNoteCreate(ownerId, mutation, input)
    case 'note_update':
      return applyNoteUpdate(ownerId, mutation, input)
    case 'focus_update_notes':
      return applyFocusNotes(ownerId, mutation, input)
    case 'focus_transition':
      return applyFocusTransition(ownerId, mutation, input)
    case 'session_close':
      return applySessionClose(ownerId, mutation, input)
  }
}

function inputTypeForOperation(operation: string): ContinuityChangeInput['type'] | null {
  switch (operation) {
    case 'capture_create':
      return 'capture_create'
    case 'note_create':
      return 'note_create'
    case 'note_update':
      return 'note_update'
    case 'focus_update_notes':
      return 'focus_update_notes'
    case 'focus_transition':
      return 'focus_transition'
    case 'session_close':
      return 'session_close'
    default:
      return null
  }
}

export const continuityRouter = t.router({
  /**
   * Replays one locally persisted mutation. The receipt is owner-scoped and
   * idempotent; stale/conflict results are data, not transport failures, so a
   * browser can explain and recover them without claiming the edit was saved.
   */
  syncChange: protectedProcedure
    .input(continuityChangeInput)
    .mutation(async ({ ctx, input }): Promise<ContinuitySyncResult> => {
      const ownerId = ctx.auth.user.id
      const mutation = await ensureMutation(ownerId, input)
      const existing = await existingMutationResult(mutation, input)
      if (existing) return existing

      try {
        return await applyMutation(ownerId, mutation, input)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Synchronization failed.'
        await markFailed(mutation.id, ownerId, message)
        return {
          status: 'failed',
          idempotencyKey: input.idempotencyKey,
          entityId: input.entityId,
          message: 'Synchronization failed. The local change remains available for retry.',
        }
      }
    }),

  /** Server-side view of unresolved replay receipts, always owner-scoped. */
  getState: protectedProcedure.query(async ({ ctx }) => {
    const ownerId = ctx.auth.user.id
    const [mutations, conflicts] = await Promise.all([
      db
        .select({
          id: continuityMutations.id,
          entityType: continuityMutations.entityType,
          entityId: continuityMutations.entityId,
          status: continuityMutations.status,
          failureMessage: continuityMutations.failureMessage,
          updatedAt: continuityMutations.updatedAt,
        })
        .from(continuityMutations)
        .where(
          and(
            eq(continuityMutations.ownerId, ownerId),
            eq(continuityMutations.status, 'failed'),
          ),
        )
        .orderBy(desc(continuityMutations.updatedAt))
        .limit(20),
      db
        .select({
          id: continuityConflicts.id,
          entityType: continuityConflicts.entityType,
          entityId: continuityConflicts.entityId,
          scope: continuityConflicts.scope,
          serverRevision: continuityConflicts.serverRevision,
          serverUpdatedAt: continuityConflicts.serverUpdatedAt,
          localVersion: continuityConflicts.localVersion,
          serverVersion: continuityConflicts.serverVersion,
        })
        .from(continuityConflicts)
        .where(
          and(
            eq(continuityConflicts.ownerId, ownerId),
            eq(continuityConflicts.status, 'open'),
            isNull(continuityConflicts.deletedAt),
          ),
        )
        .orderBy(desc(continuityConflicts.updatedAt))
        .limit(20),
    ])

    return {
      failed: mutations.map((mutation) => ({
        ...mutation,
        updatedAt: mutation.updatedAt.toISOString(),
      })),
      conflicts: conflicts.map((conflict) => ({
        ...conflict,
        serverUpdatedAt: conflict.serverUpdatedAt.toISOString(),
      })),
    }
  }),

  /**
   * Resolves an open stale/conflict record only after an explicit user choice.
   * Applying the local version uses the current server revision as its new
   * base; it is never an implicit last-write-wins retry.
   */
  resolveConflict: protectedProcedure
    .input(
      z.object({
        conflictId: z.string().uuid(),
        resolution: z.enum(['keep_server', 'apply_local']),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<ResolutionResult> => {
      const ownerId = ctx.auth.user.id
      const [conflict] = await db
        .select()
        .from(continuityConflicts)
        .where(
          and(
            eq(continuityConflicts.id, input.conflictId),
            eq(continuityConflicts.ownerId, ownerId),
            eq(continuityConflicts.status, 'open'),
          ),
        )
        .limit(1)
      if (!conflict) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That synchronization conflict is no longer open.',
        })
      }

      const [mutation] = await db
        .select()
        .from(continuityMutations)
        .where(
          and(
            eq(continuityMutations.id, conflict.mutationId),
            eq(continuityMutations.ownerId, ownerId),
          ),
        )
        .limit(1)
      if (!mutation) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'The local synchronization receipt could not be found.',
        })
      }

      if (input.resolution === 'keep_server') {
        await db.transaction(async (tx) => {
          await tx
            .update(continuityConflicts)
            .set({
              status: 'resolved',
              resolution: 'keep_server',
              resolvedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(continuityConflicts.id, conflict.id))
          await tx
            .update(continuityMutations)
            .set({ status: 'synchronized', updatedAt: new Date() })
            .where(eq(continuityMutations.id, mutation.id))
        })
        return {
          status: 'discarded',
          conflictId: conflict.id,
          entityId: conflict.entityId,
          serverRevision: conflict.serverRevision,
        }
      }

      const type = inputTypeForOperation(mutation.operation)
      if (!type) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That synchronization operation cannot be resolved.',
        })
      }
      const replayBaseProjectRevision = conflict.serverVersion.projectRevision
      const replayInput =
        type === 'session_close'
          ? {
              type,
              idempotencyKey: mutation.idempotencyKey,
              entityId: mutation.entityId,
              baseRevision: conflict.serverRevision,
              baseProjectRevision: replayBaseProjectRevision,
              payload: mutation.payload,
            }
          : {
              type,
              idempotencyKey: mutation.idempotencyKey,
              entityId: mutation.entityId,
              baseRevision: conflict.serverRevision,
              payload: mutation.payload,
            }
      const parsed = continuityChangeInput.safeParse(replayInput)
      if (!parsed.success) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'The saved local change is no longer valid for resolution.',
        })
      }

      // The displayed server revision is the user's explicit comparison base.
      // Recheck it during resolution so a second server edit cannot be
      // overwritten between opening the conflict and choosing "Apply".
      const applied = await applyMutation(ownerId, mutation, parsed.data)
      if (applied.status !== 'synchronized' && applied.status !== 'duplicate') {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'The server changed again. Review the latest versions before retrying.',
        })
      }

      await db
        .update(continuityConflicts)
        .set({
          status: 'resolved',
          resolution: 'apply_local',
          resolvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(continuityConflicts.id, conflict.id))
      return {
        status: 'resolved',
        conflictId: conflict.id,
        entityId: conflict.entityId,
        serverRevision:
          applied.status === 'synchronized'
            ? applied.serverRevision
            : conflict.serverRevision,
      }
    }),
})
