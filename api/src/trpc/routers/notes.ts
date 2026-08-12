import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  decisions,
  fileReferences,
  nextActions,
  notes,
  projectFiles,
  projectNotes,
  projects,
  sourceRecords,
  tasks,
} from '../../db/schema.ts'
import type { NoteContentBlockMetadata } from '../../db/schema.ts'
import {
  changeFileAvailabilityRules,
  linkFileToProjectRules,
  linkNoteToProjectRules,
  validateNoteContentBlocks,
  validateFileReferenceDraft,
  validateNoteDraft,
  validateSourceRecordDraft,
} from '../../domain/notes.ts'
import {
  resolveCreationStatus,
  resolveStatusReason,
  validateNextAction,
  validateProjectDraft,
} from '../../domain/project.ts'
import { validateTaskDraft } from '../../domain/tasks.ts'
import { validateDecisionDraft } from '../../domain/questions.ts'
import { protectedProcedure, t } from '../procedures.ts'
import {
  projectSharingFields,
  requireProjectAccess,
  sharedProjectIdFor,
} from '../shared-project-access.ts'

export type NoteResult = { ok: true; noteId: string }

export type NoteConversionResult = {
  ok: true
  sourceNoteId: string
  destinationType: 'task' | 'project' | 'decision' | 'draft'
  destinationId: string
}

export type FileReferenceResult = { ok: true; fileId: string }

export type NoteView = {
  id: string
  revision: number
  title: string | null
  content: string
  sourceIntegrity: string | null
  sourceNoteId: string | null
  blocks: Array<{
    id: string
    text: string
    integrity: string | null
    sourceRecordId: string | null
  }>
  sourceRecords: Array<SourceRecordView>
  origin: string
  status: string
  createdAt: string
}

export type SourceRecordView = {
  id: string
  reference: string
  integrityType: string | null
  author: string | null
  publicationDate: string | null
  accessDate: string | null
  locator: string | null
  excerpt: string | null
  createdAt: string
}

export type FileReferenceView = {
  id: string
  name: string
  source: string | null
  availability: string
  origin: string
  createdAt: string
}

function toSourceRecordView(row: typeof sourceRecords.$inferSelect): SourceRecordView {
  return {
    id: row.id,
    reference: row.reference,
    integrityType: row.integrityType,
    author: row.author,
    publicationDate: row.publicationDate,
    accessDate: row.accessDate,
    locator: row.locator,
    excerpt: row.excerpt,
    createdAt: row.createdAt.toISOString(),
  }
}

function noteBlocks(row: typeof notes.$inferSelect): Array<NoteContentBlockMetadata> {
  if (row.contentBlocks.length > 0) return row.contentBlocks
  return [
    {
      id: 'legacy',
      text: row.content,
      integrity: row.sourceIntegrity,
      sourceRecordId: null,
    },
  ]
}

function toNoteView(
  row: typeof notes.$inferSelect,
  records: Array<typeof sourceRecords.$inferSelect> = [],
): NoteView {
  return {
    id: row.id,
    revision: row.revision,
    title: row.title,
    content: row.content,
    sourceIntegrity: row.sourceIntegrity,
    sourceNoteId: row.sourceNoteId,
    blocks: noteBlocks(row),
    sourceRecords: records.map(toSourceRecordView),
    origin: row.origin,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  }
}

function toFileReferenceView(
  row: typeof fileReferences.$inferSelect,
): FileReferenceView {
  return {
    id: row.id,
    name: row.name,
    source: row.source,
    availability: row.availability,
    origin: row.origin,
    createdAt: row.createdAt.toISOString(),
  }
}

const noteBlockInput = z.object({
  id: z.string().optional(),
  text: z.string(),
  integrity: z.string().optional(),
  sourceRecordId: z.string().nullable().optional(),
})

const sourceRecordInput = z.object({
  id: z.string().optional(),
  /** Stable only for one editor session; lets new blocks link to new sources before save. */
  clientId: z.string().optional(),
  reference: z.string(),
  integrityType: z.string().optional(),
  author: z.string().optional(),
  publicationDate: z.string().optional(),
  accessDate: z.string().optional(),
  locator: z.string().optional(),
  excerpt: z.string().optional(),
})

const noteBlocksOrLegacy = (input: {
  blocks?: Array<z.infer<typeof noteBlockInput>>
  content: string
  sourceIntegrity?: string
}) => {
  if (input.blocks) return validateNoteContentBlocks(input.blocks)
  return validateNoteContentBlocks([
    {
      id: 'legacy',
      text: input.content,
      integrity: input.sourceIntegrity,
    },
  ])
}

async function loadOwnedNote(noteId: string, ownerId: string) {
  const note = await db.query.notes.findFirst({
    where: (row, { eq, and: all, isNull: none }) =>
      all(eq(row.id, noteId), eq(row.ownerId, ownerId), none(row.deletedAt)),
  })
  if (!note) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Note could not be found.',
    })
  }
  return note
}

async function loadReadableNote(noteId: string, actorId: string) {
  const note = await db.query.notes.findFirst({
    where: (row, { eq, isNull }) => and(eq(row.id, noteId), isNull(row.deletedAt)),
  })
  if (!note) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Note could not be found.',
    })
  }
  if (note.ownerId === actorId) return note
  if (note.visibility !== 'shared' || !note.sharedProjectId) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Note could not be found.',
    })
  }
  await requireProjectAccess(note.sharedProjectId, actorId)
  return note
}

async function loadNoteRecords(noteId: string) {
  return db.query.sourceRecords.findMany({
    where: (row, { eq, and, isNull }) =>
      and(eq(row.noteId, noteId), isNull(row.deletedAt)),
    orderBy: (row, { asc }) => [asc(row.createdAt), asc(row.id)],
  })
}

function validateSourceRecords(
  inputs: Array<z.infer<typeof sourceRecordInput>> | undefined,
) {
  const records = inputs ?? []
  const validated = records.map((record) => ({
    id: record.id,
    clientId: record.clientId,
    validation: validateSourceRecordDraft(record),
  }))
  const invalid = validated.find((record) => !record.validation.ok)
  if (invalid && !invalid.validation.ok) {
    const message = Object.values(invalid.validation.errors)[0] ?? 'Complete the source record.'
    throw new TRPCError({ code: 'BAD_REQUEST', message })
  }
  return validated.map((record) => ({
    id: record.id ?? crypto.randomUUID(),
    clientId: record.clientId ?? record.id,
    existing: Boolean(record.id),
    draft: record.validation.ok ? record.validation.draft : null,
  })).filter((record): record is {
    id: string
    clientId: string | undefined
    existing: boolean
    draft: NonNullable<typeof record.draft>
  } => record.draft !== null)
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

export const notesRouter = t.router({
  /**
   * Creates a standalone Note (M06 §5.2). Title and source-integrity
   * classification may stay absent (M13 §12.1: capture before classification);
   * content is required. Linking to a Project happens through
   * `linkNoteToProject` — creating never implies linking.
   */
  createNote: protectedProcedure
    .input(
      z.object({
        title: z.string().optional(),
        content: z.string(),
        sourceIntegrity: z.string().optional(),
        blocks: z.array(noteBlockInput).optional(),
        sourceRecords: z.array(sourceRecordInput).optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<NoteResult> => {
      const blocks = noteBlocksOrLegacy(input)
      if (!blocks.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: blocks.errors.blocks })
      }
      const validation = validateNoteDraft({
        title: input.title,
        content: blocks.content,
        sourceIntegrity: blocks.sourceIntegrity ?? undefined,
      })
      if (!validation.ok) {
        const message =
          validation.errors.content ?? validation.errors.title ?? validation.errors.sourceIntegrity
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const sourceDrafts = validateSourceRecords(input.sourceRecords)
      ensureSourceRecordsBelongToNote(sourceDrafts, new Set())
      const contentBlocks = resolveBlockSourceRecords(blocks.blocks, sourceDrafts)
      ensureIntegrityBlockSourceRequirements(
        contentBlocks,
        sourceDrafts.map(({ id, draft }) => ({ id, locator: draft.locator, author: draft.author })),
      )
      const created = await db.transaction(async (tx) => {
        const [note] = await tx
          .insert(notes)
          .values({
            ownerId: ctx.auth.user.id,
            title: validation.draft.title,
            content: validation.draft.content,
            sourceIntegrity: validation.draft.sourceIntegrity,
            contentBlocks,
          })
          .returning({ id: notes.id })

        if (sourceDrafts.length > 0) {
          await tx.insert(sourceRecords).values(
            sourceDrafts.map(({ id, draft }) => ({
              id,
              ownerId: ctx.auth.user.id,
              noteId: note.id,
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

        return note
      })

      return { ok: true, noteId: created.id }
    }),

  /** Loads the full editable Note, including mixed-integrity blocks and sources. */
  getNote: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<NoteView> => {
      const note = await loadReadableNote(input, ctx.auth.user.id)
      return toNoteView(note, await loadNoteRecords(note.id))
    }),

  /** Saves the Note editor projection without requiring classification fields. */
  updateNote: protectedProcedure
    .input(
      z.object({
        noteId: z.string(),
        expectedRevision: z.number().int().positive().optional(),
        title: z.string().nullable().optional(),
        content: z.string().optional(),
        blocks: z.array(noteBlockInput).optional(),
        sourceRecords: z.array(sourceRecordInput).optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<NoteResult> => {
      const note = await loadOwnedNote(input.noteId, ctx.auth.user.id)
      if (
        input.expectedRevision !== undefined &&
        note.revision !== input.expectedRevision
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message:
            'This Note is stale. The latest server version is newer; review it before retrying your draft.',
        })
      }
      const blocks = noteBlocksOrLegacy({
        blocks: input.blocks,
        content: input.content ?? '',
      })
      if (!blocks.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: blocks.errors.blocks })
      }
      const titleValidation = validateNoteDraft({
        title: input.title ?? note.title ?? undefined,
        content: blocks.content,
        sourceIntegrity: blocks.sourceIntegrity ?? undefined,
      })
      if (!titleValidation.ok) {
        const message =
          titleValidation.errors.content ??
          titleValidation.errors.title ??
          titleValidation.errors.sourceIntegrity
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }
      const sourceDrafts = validateSourceRecords(input.sourceRecords)
      const existingSourceRecords = await loadNoteRecords(note.id)
      ensureSourceRecordsBelongToNote(
        sourceDrafts,
        new Set(existingSourceRecords.map((record) => record.id)),
      )
      const contentBlocks = resolveBlockSourceRecords(blocks.blocks, sourceDrafts)
      ensureIntegrityBlockSourceRequirements(
        contentBlocks,
        sourceDrafts.map(({ id, draft }) => ({ id, locator: draft.locator, author: draft.author })),
      )
      const updatedAt = new Date()

      await db.transaction(async (tx) => {
        await tx
          .update(notes)
          .set({
            title: titleValidation.draft.title,
            content: contentBlocks.map((block) => block.text).join('\n\n'),
            sourceIntegrity: blocks.sourceIntegrity,
            contentBlocks,
            revision: note.revision + 1,
            updatedAt,
          })
          .where(eq(notes.id, note.id))

        for (const { id, existing, draft } of sourceDrafts) {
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
                revision: note.revision + 1,
                updatedAt,
              })
              .where(
                and(
                  eq(sourceRecords.id, id),
                  eq(sourceRecords.noteId, note.id),
                  eq(sourceRecords.ownerId, ctx.auth.user.id),
                ),
              )
          } else {
            await tx.insert(sourceRecords).values({
              id,
              ownerId: ctx.auth.user.id,
              noteId: note.id,
              reference: draft.reference,
              integrityType: draft.integrityType,
              author: draft.author,
              publicationDate: draft.publicationDate,
              accessDate: draft.accessDate,
              locator: draft.locator,
              excerpt: draft.excerpt,
            })
          }
        }
      })

      return { ok: true, noteId: note.id }
    }),

  /** Converts a Note into a Project Task while retaining explicit provenance. */
  convertNoteToTask: protectedProcedure
    .input(
      z.object({
        noteId: z.string(),
        projectId: z.string(),
        action: z.string(),
        definitionOfDone: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<NoteConversionResult> => {
      const note = await loadOwnedNote(input.noteId, ctx.auth.user.id)
      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access
      const validation = validateTaskDraft({
        action: input.action,
        definitionOfDone: input.definitionOfDone,
      })
      if (!validation.ok) {
        const message =
          validation.errors.action ?? validation.errors.definitionOfDone ?? 'Complete the Task.'
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const existing = await db.query.tasks.findMany({
        where: (row, { eq, and, isNull }) =>
          and(
            eq(row.projectId, project.id),
            isNull(row.deletedAt),
            access.role === 'member'
              ? and(
                  eq(row.visibility, 'shared'),
                  eq(row.sharedProjectId, sharedProjectIdFor(project)),
                )
              : or(
                  eq(row.ownerId, ctx.auth.user.id),
                  and(
                    eq(row.visibility, 'shared'),
                    eq(row.sharedProjectId, sharedProjectIdFor(project)),
                  ),
                ),
          ),
        columns: { position: true },
      })
      const position = existing.reduce((max, task) => Math.max(max, task.position), -1) + 1
      const [created] = await db
        .insert(tasks)
        .values({
          ownerId: ctx.auth.user.id,
          ...projectSharingFields(project),
          projectId: project.id,
          action: validation.draft.action,
          definitionOfDone: validation.draft.definitionOfDone,
          position,
          sourceNoteId: note.id,
        })
        .returning({ id: tasks.id })

      return {
        ok: true,
        sourceNoteId: note.id,
        destinationType: 'task',
        destinationId: created.id,
      }
    }),

  /** Converts a Note into a planned Project; activation remains governed. */
  convertNoteToProject: protectedProcedure
    .input(
      z.object({
        noteId: z.string(),
        name: z.string(),
        purpose: z.string(),
        desiredResult: z.string(),
        definitionOfDone: z.string(),
        nextAction: z.string().optional(),
        requestedStatus: z.string().default('planned'),
        statusReason: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<NoteConversionResult> => {
      const note = await loadOwnedNote(input.noteId, ctx.auth.user.id)
      const draft = validateProjectDraft({
        name: input.name,
        purpose: input.purpose,
        desiredResult: input.desiredResult,
        definitionOfDone: input.definitionOfDone,
      })
      if (!draft.ok) {
        const message =
          draft.errors.name ??
          draft.errors.purpose ??
          draft.errors.desiredResult ??
          draft.errors.definitionOfDone ??
          'Complete the Project definition.'
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }
      const nextAction = input.nextAction?.trim()
        ? validateNextAction(input.nextAction)
        : null
      if (nextAction && !nextAction.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: nextAction.message })
      }
      const status = resolveCreationStatus({
        requestedStatus: input.requestedStatus,
        nextAction: input.nextAction ?? '',
        hasUnresolved: false,
      })
      if (!status.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: status.message })
      }

      const created = await db.transaction(async (tx) => {
        const [project] = await tx
          .insert(projects)
          .values({
            ownerId: ctx.auth.user.id,
            name: draft.draft.name,
            purpose: draft.draft.purpose,
            desiredResult: draft.draft.desiredResult,
            definitionOfDone: draft.draft.definitionOfDone,
            status: status.status,
            statusReason: resolveStatusReason(status.status, input.statusReason ?? ''),
            sourceNoteId: note.id,
          })
          .returning({ id: projects.id })

        if (nextAction?.ok) {
          await tx.insert(nextActions).values({
            projectId: project.id,
            action: nextAction.action,
          })
        }
        return project
      })

      return {
        ok: true,
        sourceNoteId: note.id,
        destinationType: 'project',
        destinationId: created.id,
      }
    }),

  /** Converts a Note into a recorded Decision inside an existing Project. */
  convertNoteToDecision: protectedProcedure
    .input(
      z.object({
        noteId: z.string(),
        projectId: z.string(),
        statement: z.string(),
        context: z.string(),
        rationale: z.string(),
        alternatives: z.string().optional(),
        evidence: z.string().optional(),
        assumptions: z.string().optional(),
        consequences: z.string().optional(),
        reversalConditions: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<NoteConversionResult> => {
      const note = await loadOwnedNote(input.noteId, ctx.auth.user.id)
      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access
      ensureIntegrityBlockSourceRequirements(
        noteBlocks(note),
        await loadNoteRecords(note.id),
      )
      const validation = validateDecisionDraft(input)
      if (!validation.ok) {
        const message =
          validation.errors.statement ??
          validation.errors.context ??
          validation.errors.rationale ??
          'Complete the Decision.'
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const [created] = await db
        .insert(decisions)
        .values({
          ownerId: ctx.auth.user.id,
          ...projectSharingFields(project),
          projectId: project.id,
          statement: validation.draft.statement,
          context: validation.draft.context,
          rationale: validation.draft.rationale,
          alternatives: validation.draft.alternatives,
          evidence: validation.draft.evidence,
          assumptions: validation.draft.assumptions,
          consequences: validation.draft.consequences,
          reversalConditions: validation.draft.reversalConditions,
          status: 'recorded',
          sourceNoteId: note.id,
        })
        .returning({ id: decisions.id })

      return {
        ok: true,
        sourceNoteId: note.id,
        destinationType: 'decision',
        destinationId: created.id,
      }
    }),

  /** Creates a second editable draft Note with a backlink to the source Note. */
  convertNoteToDraft: protectedProcedure
    .input(z.object({ noteId: z.string(), title: z.string().optional() }))
    .mutation(async ({ ctx, input }): Promise<NoteConversionResult> => {
      const note = await loadOwnedNote(input.noteId, ctx.auth.user.id)
      const records = await loadNoteRecords(note.id)
      const copiedRecordIds = new Map(
        records.map((record) => [record.id, crypto.randomUUID()]),
      )
      const copiedBlocks = noteBlocks(note).map((block) => {
        if (!block.sourceRecordId) return block
        const sourceRecordId = copiedRecordIds.get(block.sourceRecordId)
        if (!sourceRecordId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'The source Note contains an unavailable source link.',
          })
        }
        return { ...block, sourceRecordId }
      })
      const created = await db.transaction(async (tx) => {
        const [draft] = await tx
          .insert(notes)
          .values({
            ownerId: ctx.auth.user.id,
            title: input.title?.trim() || note.title,
            content: note.content,
            contentBlocks: copiedBlocks,
            sourceIntegrity: note.sourceIntegrity,
            status: 'draft',
            sourceNoteId: note.id,
          })
          .returning({ id: notes.id })

        if (records.length > 0) {
          await tx.insert(sourceRecords).values(
            records.map((record) => ({
              id: copiedRecordIds.get(record.id)!,
              ownerId: ctx.auth.user.id,
              noteId: draft.id,
              reference: record.reference,
              integrityType: record.integrityType,
              author: record.author,
              publicationDate: record.publicationDate,
              accessDate: record.accessDate,
              locator: record.locator,
              excerpt: record.excerpt,
            })),
          )
        }
        return draft
      })

      return {
        ok: true,
        sourceNoteId: note.id,
        destinationType: 'draft',
        destinationId: created.id,
      }
    }),

  /**
   * Links an existing Note to a Project (M06 §5.3: many-to-many). The link is
   * not ownership — unlinking never touches the Note itself.
   */
  linkNoteToProject: protectedProcedure
    .input(z.object({ projectId: z.string(), noteId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<NoteResult> => {
      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      const note = await db.query.notes.findFirst({
        where: (row, { eq, and: all, isNull: none }) =>
          all(eq(row.id, input.noteId), eq(row.ownerId, ctx.auth.user.id), none(row.deletedAt)),
      })
      if (!note) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Note could not be found.',
        })
      }

      const alreadyLinked =
        (await db.query.projectNotes.findFirst({
          where: (row, { eq, and: all }) =>
            all(eq(row.projectId, project.id), eq(row.noteId, note.id)),
        })) !== undefined

      const check = linkNoteToProjectRules({
        noteDeleted: false,
        alreadyLinked,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      await db.transaction(async (tx) => {
        const updatedAt = new Date()
        await tx.insert(projectNotes).values({
          projectId: project.id,
          noteId: note.id,
        })
        if (project.visibility === 'shared') {
          const sharedProjectId = sharedProjectIdFor(project)
          await tx
            .update(notes)
            .set({
              visibility: 'shared',
              sharedProjectId,
              revision: sql`${notes.revision} + 1`,
              updatedAt,
            })
            .where(eq(notes.id, note.id))
          await tx
            .update(sourceRecords)
            .set({
              visibility: 'shared',
              sharedProjectId,
              revision: sql`${sourceRecords.revision} + 1`,
              updatedAt,
            })
            .where(and(eq(sourceRecords.noteId, note.id), isNull(sourceRecords.deletedAt)))
        }
      })

      return { ok: true, noteId: note.id }
    }),

  /**
   * Unlinks a Note from a Project. Deletes only the junction row — the
   * underlying Note record and its provenance are preserved (checkbox 3).
   */
  unlinkNoteFromProject: protectedProcedure
    .input(z.object({ projectId: z.string(), noteId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<NoteResult> => {
      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      const link = await db.query.projectNotes.findFirst({
        where: (row, { eq, and: all }) =>
          all(eq(row.projectId, project.id), eq(row.noteId, input.noteId)),
      })
      if (!link) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Note is not linked to this Project.',
        })
      }

      await db.delete(projectNotes).where(eq(projectNotes.id, link.id))

      return { ok: true, noteId: input.noteId }
    }),

  /** All Notes linked to one Project, newest first (M05 §4.12). */
  listProjectNotes: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<Array<NoteView>> => {
      const access = await requireProjectAccess(input, ctx.auth.user.id)
      const { project } = access

      const rows = await db
        .select({ note: notes })
        .from(projectNotes)
        .innerJoin(notes, eq(notes.id, projectNotes.noteId))
        .where(
          and(
            eq(projectNotes.projectId, project.id),
            isNull(notes.deletedAt),
            access.role === 'member'
              ? and(
                  eq(notes.visibility, 'shared'),
                  eq(notes.sharedProjectId, sharedProjectIdFor(project)),
                )
              : or(
                  eq(notes.ownerId, ctx.auth.user.id),
                  and(
                    eq(notes.visibility, 'shared'),
                    eq(notes.sharedProjectId, sharedProjectIdFor(project)),
                  ),
                ),
          ),
        )
        .orderBy(desc(notes.createdAt), desc(notes.id))

      return Promise.all(
        rows.map(async ({ note }) =>
          toNoteView(note, await loadNoteRecords(note.id)),
        ),
      )
    }),

  /** Every live Note the caller owns, newest first (for linking). */
  listNotes: protectedProcedure
    .query(async ({ ctx }): Promise<Array<NoteView>> => {
      const rows = await db
        .select()
        .from(notes)
        .where(
          and(eq(notes.ownerId, ctx.auth.user.id), isNull(notes.deletedAt)),
        )
        .orderBy(desc(notes.createdAt), desc(notes.id))

      return Promise.all(
        rows.map(async (note) =>
          toNoteView(note, await loadNoteRecords(note.id)),
        ),
      )
    }),

  /**
   * Creates a File reference (Ticket 11): the name and where it lives, not an
   * upload. Availability starts as `available` and is a recoverable state.
   */
  createFileReference: protectedProcedure
    .input(z.object({ name: z.string(), source: z.string().optional() }))
    .mutation(async ({ ctx, input }): Promise<FileReferenceResult> => {
      const validation = validateFileReferenceDraft({
        name: input.name,
        source: input.source,
      })
      if (!validation.ok) {
        const message = validation.errors.name ?? validation.errors.source
        throw new TRPCError({ code: 'BAD_REQUEST', message })
      }

      const [created] = await db
        .insert(fileReferences)
        .values({
          ownerId: ctx.auth.user.id,
          name: validation.draft.name,
          source: validation.draft.source,
          availability: 'available',
        })
        .returning({ id: fileReferences.id })

      return { ok: true, fileId: created.id }
    }),

  /** Links an existing File reference to a Project (many-to-many, non-destructive). */
  linkFileToProject: protectedProcedure
    .input(z.object({ projectId: z.string(), fileId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<FileReferenceResult> => {
      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      const file = await db.query.fileReferences.findFirst({
        where: (row, { eq, and: all, isNull: none }) =>
          all(eq(row.id, input.fileId), eq(row.ownerId, ctx.auth.user.id), none(row.deletedAt)),
      })
      if (!file) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That file reference could not be found.',
        })
      }

      const alreadyLinked =
        (await db.query.projectFiles.findFirst({
          where: (row, { eq, and: all }) =>
            all(eq(row.projectId, project.id), eq(row.fileId, file.id)),
        })) !== undefined

      const check = linkFileToProjectRules({ fileDeleted: false, alreadyLinked })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      await db.transaction(async (tx) => {
        const updatedAt = new Date()
        await tx.insert(projectFiles).values({
          projectId: project.id,
          fileId: file.id,
        })
        if (project.visibility === 'shared') {
          await tx
            .update(fileReferences)
            .set({
              visibility: 'shared',
              sharedProjectId: sharedProjectIdFor(project),
              revision: sql`${fileReferences.revision} + 1`,
              updatedAt,
            })
            .where(eq(fileReferences.id, file.id))
        }
      })

      return { ok: true, fileId: file.id }
    }),

  /** Unlinks a File reference from a Project — the reference record survives. */
  unlinkFileFromProject: protectedProcedure
    .input(z.object({ projectId: z.string(), fileId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<FileReferenceResult> => {
      const access = await requireProjectAccess(input.projectId, ctx.auth.user.id)
      const { project } = access

      const link = await db.query.projectFiles.findFirst({
        where: (row, { eq, and: all }) =>
          all(eq(row.projectId, project.id), eq(row.fileId, input.fileId)),
      })
      if (!link) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That file reference is not linked to this Project.',
        })
      }

      await db.delete(projectFiles).where(eq(projectFiles.id, link.id))

      return { ok: true, fileId: input.fileId }
    }),

  /** All File references linked to one Project, newest first (M05 §4.12). */
  listProjectFiles: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<Array<FileReferenceView>> => {
      const access = await requireProjectAccess(input, ctx.auth.user.id)
      const { project } = access

      const rows = await db
        .select({ file: fileReferences })
        .from(projectFiles)
        .innerJoin(fileReferences, eq(fileReferences.id, projectFiles.fileId))
        .where(
          and(
            eq(projectFiles.projectId, project.id),
            isNull(fileReferences.deletedAt),
            access.role === 'member'
              ? and(
                  eq(fileReferences.visibility, 'shared'),
                  eq(fileReferences.sharedProjectId, sharedProjectIdFor(project)),
                )
              : or(
                  eq(fileReferences.ownerId, ctx.auth.user.id),
                  and(
                    eq(fileReferences.visibility, 'shared'),
                    eq(fileReferences.sharedProjectId, sharedProjectIdFor(project)),
                  ),
                ),
          ),
        )
        .orderBy(desc(fileReferences.createdAt), desc(fileReferences.id))

      return rows.map(({ file }) => toFileReferenceView(file))
    }),

  /** Every live File reference the caller owns, newest first (for linking). */
  listFileReferences: protectedProcedure
    .query(async ({ ctx }): Promise<Array<FileReferenceView>> => {
      const rows = await db
        .select()
        .from(fileReferences)
        .where(
          and(
            eq(fileReferences.ownerId, ctx.auth.user.id),
            isNull(fileReferences.deletedAt),
          ),
        )
        .orderBy(desc(fileReferences.createdAt), desc(fileReferences.id))

      return rows.map(toFileReferenceView)
    }),

  /**
   * Changes a File reference's availability (checkbox 4). `unavailable` is a
   * recoverable state: the record and its Project links stay in place and can
   * be marked available again once the file can be reached.
   */
  setFileAvailability: protectedProcedure
    .input(z.object({ fileId: z.string(), availability: z.string() }))
    .mutation(async ({ ctx, input }): Promise<FileReferenceResult> => {
      const check = changeFileAvailabilityRules({ availability: input.availability })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const file = await db.query.fileReferences.findFirst({
        where: (row, { eq, and: all, isNull: none }) =>
          all(eq(row.id, input.fileId), eq(row.ownerId, ctx.auth.user.id), none(row.deletedAt)),
      })
      if (!file) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That file reference could not be found.',
        })
      }

      await db
        .update(fileReferences)
        .set({
          availability: check.availability,
          revision: file.revision + 1,
          updatedAt: new Date(),
        })
        .where(eq(fileReferences.id, file.id))

      return { ok: true, fileId: file.id }
    }),
})
