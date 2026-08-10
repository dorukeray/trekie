import { TRPCError } from '@trpc/server'
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  captureSuggestions,
  captures,
  aiProposals,
  decisions,
  notes,
  projects,
  questions,
  sourceRecords,
  tasks,
} from '../../db/schema.ts'
import {
  acceptClassificationRules,
  archiveCaptureRules,
  attentionTradeOff,
  buildSuggestionContract,
  defaultPayload,
  deleteCaptureRules,
  editSuggestionRules,
  INBOX_DESTINATIONS,
  promotionApprovalCheck,
  recoverCaptureRules,
  suggestDestination,
  validateBatchItems,
  validateSuggestionPayload,
} from '../../domain/inbox.ts'
import type { InboxDestination } from '../../domain/inbox.ts'
import type { ImportProvenance } from '../../domain/import.ts'
import { deriveProjectName, validateProjectDraft } from '../../domain/project.ts'
import { validateQuestionDraft, validateDecisionDraft } from '../../domain/questions.ts'
import { validateNoteDraft } from '../../domain/notes.ts'
import { validateTaskDraft } from '../../domain/tasks.ts'
import { protectedProcedure, t } from '../procedures.ts'
import { insertAiAuditEvent, insertAiProposal, isAiScopeEnabled } from '../ai-activity-store.ts'

function isInboxDestination(value: string): value is InboxDestination {
  return INBOX_DESTINATIONS.some((destination) => destination === value)
}

export type InboxCaptureView = {
  id: string
  content: string
  receivedAt: string
  source: string
  status: string
  captureType: string
  extractionStatus: string
  attachment: (typeof captures.$inferSelect)['attachment']
  importProvenance: ImportProvenance | null
}

export type SuggestionView = {
  id: string
  captureId: string
  destinationType: string
  payload: Record<string, string>
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  status: string
}

export type TradeOffView = {
  activation: string
  planSummary: string
  attentionCost: string
  effect: string
  reversal: string
}

export type InboxItemView = {
  capture: InboxCaptureView
  suggestion: SuggestionView | null
}

export type CreatedObject = { type: string; id: string }

export type ProcessResult = {
  ok: true
  created: CreatedObject
}

const LOCAL_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a local date in YYYY-MM-DD format.')

/** Payload keys are always strings; the domain validates per destination. */
const payloadSchema = z.record(z.string(), z.string())

const suggestionInput = z.object({
  captureId: z.string(),
  destinationType: z.string(),
  payload: payloadSchema,
})

function toCaptureView(row: typeof captures.$inferSelect): InboxCaptureView {
  return {
    id: row.id,
    content: row.content,
    receivedAt: row.receivedAt.toISOString(),
    source: row.source,
    status: row.status,
    captureType: row.captureType,
    extractionStatus: row.extractionStatus,
    attachment: row.attachment,
    importProvenance: row.importProvenance ?? null,
  }
}

function toSuggestionView(
  row: typeof captureSuggestions.$inferSelect,
): SuggestionView {
  return {
    id: row.id,
    captureId: row.captureId,
    destinationType: row.destinationType,
    payload: row.payload,
    recommendation: row.recommendation,
    reason: row.reason,
    evidence: row.evidence,
    effect: row.effect,
    reversal: row.reversal,
    status: row.status,
  }
}

/** The caller's unprocessed live Capture, or the canonical not-found error. */
async function loadInboxCapture(
  captureId: string,
  ownerId: string,
  includeDeleted = false,
) {
  const capture = await db.query.captures.findFirst({
    where: (row, { eq, and: all, isNull: none }) =>
      includeDeleted
        ? all(eq(row.id, captureId), eq(row.ownerId, ownerId))
        : all(eq(row.id, captureId), eq(row.ownerId, ownerId), none(row.deletedAt)),
  })
  if (!capture) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That capture could not be found.',
    })
  }
  return capture
}

/** The pending suggestion for a capture, if any. */
async function pendingSuggestionFor(captureId: string, ownerId: string) {
  return (
    (await db.query.captureSuggestions.findFirst({
      where: (row, { eq, and: all }) =>
        all(
          eq(row.captureId, captureId),
          eq(row.ownerId, ownerId),
          eq(row.status, 'pending'),
        ),
      orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
    })) ?? null
  )
}

/**
 * The attention trade-off is judged against the ACCEPTED Today plan (M12
 * §11.5). Proposals are never the reference: only an accepted plan is a
 * commitment the new work could displace.
 */
async function acceptedPlanContext(
  date: string,
  ownerId: string,
): Promise<{ capacity: string; mainProjectName: string; currentTaskText: string } | null> {
  const plan = await db.query.plans.findFirst({
    where: (row, { eq, and: all, isNull: none }) =>
      all(
        eq(row.ownerId, ownerId),
        eq(row.date, date),
        eq(row.status, 'accepted'),
        none(row.deletedAt),
      ),
    orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
  })
  if (!plan) return null
  const project = await db.query.projects.findFirst({
    where: (row, { eq }) => eq(row.id, plan.mainProjectId),
    columns: { name: true },
  })
  return {
    capacity: plan.capacity,
    mainProjectName: project?.name ?? '',
    currentTaskText: plan.currentTaskText,
  }
}

/**
 * Creates the confirmed destination object inside the batch transaction,
 * with provenance back to the Capture (M06 §5.3: "captures retain provenance
 * after conversion"). Every object passes the SAME canonical draft validator
 * the regular creation routes use, so the Inbox route can never create an
 * object those routes would refuse.
 */
async function applyDestination(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: {
    ownerId: string
    capture: typeof captures.$inferSelect
    destinationType: string
    payload: Record<string, string>
  },
): Promise<CreatedObject> {
  const captureId = input.capture.id
  const destination = input.destinationType as InboxDestination
  switch (destination) {
    case 'task': {
      const draft = validateTaskDraft({
        action: input.payload.action ?? '',
        definitionOfDone: input.payload.definitionOfDone ?? '',
      })
      if (!draft.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            draft.errors.action ?? draft.errors.definitionOfDone ?? 'Complete the task definition.',
        })
      }
      const project = await tx.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, input.payload.projectId ?? ''),
      })
      if (!project || project.ownerId !== input.ownerId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project could not be found.',
        })
      }
      const [created] = await tx
        .insert(tasks)
        .values({
          ownerId: input.ownerId,
          projectId: project.id,
          origin: input.capture.origin,
          action: draft.draft.action,
          definitionOfDone: draft.draft.definitionOfDone,
          // M04 §3.2 step 10: a Task in an active Project becomes eligible for
          // Today but is never added automatically; elsewhere it stays planned.
          status: project.status === 'active' ? 'ready' : 'planned',
          captureId,
        })
        .returning({ id: tasks.id })
      return { type: 'task', id: created.id }
    }
    case 'note':
    case 'idea': {
      const draft = validateNoteDraft({
        title: input.payload.title ?? '',
        content: input.payload.content ?? '',
      })
      if (!draft.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: draft.errors.content ?? draft.errors.title ?? 'Write something down first.',
        })
      }
      const importedNote =
        input.capture.origin === 'import' &&
        input.payload.content === input.capture.content
          ? input.capture.importProvenance?.note
          : null
      const importedBlocks = importedNote?.blocks ?? []
      const sourceIdByImportedId = new Map<string, string>()
      const sourceRows = importedNote?.sourceRecords.map((source, index) => {
        const id = crypto.randomUUID()
        sourceIdByImportedId.set(`import-source-${index + 1}`, id)
        return {
          id,
          ownerId: input.ownerId,
          reference: source.reference,
          integrityType: source.integrityType,
          author: source.author,
          publicationDate: source.publicationDate,
          locator: source.locator,
          excerpt: source.excerpt,
          captureId,
          origin: input.capture.origin,
        }
      }) ?? []
      const contentBlocks = importedBlocks.map((block) => ({
        ...block,
        sourceRecordId: block.sourceRecordId
          ? sourceIdByImportedId.get(block.sourceRecordId) ?? null
          : null,
      }))
      const labels = new Set(
        contentBlocks
          .map((block) => block.integrity)
          .filter((value): value is NonNullable<typeof value> => value !== null),
      )
      const [created] = await tx
        .insert(notes)
        .values({
          ownerId: input.ownerId,
          origin: input.capture.origin,
          title: draft.draft.title ?? importedNote?.title ?? null,
          content: draft.draft.content,
          sourceIntegrity: labels.size === 1 && contentBlocks.every((block) => block.integrity !== null)
            ? [...labels][0]
            : null,
          contentBlocks,
          captureId,
        })
        .returning({ id: notes.id })
      if (sourceRows.length > 0) {
        await tx.insert(sourceRecords).values(
          sourceRows.map((source) => ({ ...source, noteId: created.id })),
        )
      }
      return { type: destination, id: created.id }
    }
    case 'question': {
      const draft = validateQuestionDraft({
        text: input.payload.text ?? '',
        whyItMatters: input.payload.whyItMatters ?? '',
      })
      if (!draft.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            draft.errors.text ?? draft.errors.whyItMatters ?? 'Complete the question first.',
        })
      }
      const project = await tx.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, input.payload.projectId ?? ''),
      })
      if (!project || project.ownerId !== input.ownerId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project could not be found.',
        })
      }
      const [created] = await tx
        .insert(questions)
        .values({
          ownerId: input.ownerId,
          projectId: project.id,
          origin: input.capture.origin,
          text: draft.draft.text,
          whyItMatters: draft.draft.whyItMatters,
          captureId,
        })
        .returning({ id: questions.id })
      return { type: 'question', id: created.id }
    }
    case 'source': {
      const reference = (input.payload.reference ?? '').trim()
      if (reference.length === 0) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'What is the source reference?',
        })
      }
      const [created] = await tx
        .insert(sourceRecords)
        .values({
          ownerId: input.ownerId,
          reference,
          origin: input.capture.origin,
          captureId,
        })
        .returning({ id: sourceRecords.id })
      return { type: 'source', id: created.id }
    }
    case 'decision': {
      const draft = validateDecisionDraft({
        statement: input.payload.statement ?? '',
        context: input.payload.context ?? '',
        rationale: input.payload.rationale ?? '',
      })
      if (!draft.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            draft.errors.statement ??
            draft.errors.context ??
            draft.errors.rationale ??
            'Complete the decision first.',
        })
      }
      const project = await tx.query.projects.findFirst({
        where: (row, { eq }) => eq(row.id, input.payload.projectId ?? ''),
      })
      if (!project || project.ownerId !== input.ownerId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That Project could not be found.',
        })
      }
      const [created] = await tx
        .insert(decisions)
        .values({
          ownerId: input.ownerId,
          projectId: project.id,
          origin: input.capture.origin,
          statement: draft.draft.statement,
          context: draft.draft.context,
          rationale: draft.draft.rationale,
          captureId,
        })
        .returning({ id: decisions.id })
      return { type: 'decision', id: created.id }
    }
    case 'project': {
      const draft = validateProjectDraft({
        name: input.payload.name ?? '',
        purpose: input.payload.purpose ?? '',
        desiredResult: input.payload.desiredResult ?? '',
        definitionOfDone: input.payload.definitionOfDone ?? '',
      })
      if (!draft.ok) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            draft.errors.purpose ??
            draft.errors.desiredResult ??
            draft.errors.definitionOfDone ??
            'Complete the project definition first.',
        })
      }
      const [created] = await tx
        .insert(projects)
        .values({
          ownerId: input.ownerId,
          origin: input.capture.origin,
          name: draft.draft.name || deriveProjectName(draft.draft.desiredResult),
          purpose: draft.draft.purpose,
          desiredResult: draft.draft.desiredResult,
          definitionOfDone: draft.draft.definitionOfDone,
          status: 'planned',
          captureId,
        })
        .returning({ id: projects.id })
      return { type: 'project', id: created.id }
    }
  }
}

/**
 * Marks the capture processed and records what happened to its pending
 * suggestion: accepted when the applied destination matches, rejected when
 * the user chose something else (INBOX-02: the suggestion never applies
 * silently, and its record stays honest).
 */
async function settleSuggestion(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: {
    ownerId: string
    captureId: string
    appliedDestination: string
  },
): Promise<void> {
  const suggestion = await pendingSuggestionFor(input.captureId, input.ownerId)
  if (!suggestion) return
  const decidedAt = new Date()
  await tx
    .update(captureSuggestions)
    .set({
      status: suggestion.destinationType === input.appliedDestination ? 'accepted' : 'rejected',
      decidedAt,
      updatedAt: decidedAt,
    })
    .where(eq(captureSuggestions.id, suggestion.id))

  const aiProposal = await tx.query.aiProposals.findFirst({
    where: (row, { and, eq }) =>
      and(
        eq(row.ownerId, input.ownerId),
        eq(row.targetType, 'capture_suggestion'),
        eq(row.targetId, suggestion.id),
        eq(row.status, 'presented'),
      ),
  })
  if (aiProposal) {
    const nextStatus = suggestion.destinationType === input.appliedDestination ? 'accepted' : 'rejected'
    await tx
      .update(aiProposals)
      .set({
        status: nextStatus,
        revision: aiProposal.revision + 1,
        decidedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiProposals.id, aiProposal.id))
    await insertAiAuditEvent(tx, {
      ownerId: input.ownerId,
      eventType: nextStatus === 'accepted' ? 'proposal_accepted' : 'proposal_rejected',
      scope: aiProposal.scope,
      proposalId: aiProposal.id,
      targetType: aiProposal.targetType,
      targetId: aiProposal.targetId,
      summary:
        nextStatus === 'accepted'
          ? `Accepted the Inbox suggestion for ${suggestion.destinationType}.`
          : `Rejected the Inbox suggestion for ${suggestion.destinationType}.`,
    })
  }
}

export const inboxRouter = t.router({
  /**
   * The unprocessed Inbox with each Capture's separate, editable suggestion
   * (M05 §4.20, INBOX-01). Oldest first; the suggestion is a distinct record,
   * never part of the capture content.
   */
  listInbox: protectedProcedure.query(async ({ ctx }): Promise<Array<InboxItemView>> => {
    const rows = await db
      .select()
      .from(captures)
      .where(
        and(
          eq(captures.ownerId, ctx.auth.user.id),
          eq(captures.status, 'inbox'),
          isNull(captures.deletedAt),
        ),
      )
      .orderBy(asc(captures.receivedAt), asc(captures.id))

    return Promise.all(
      rows.map(async (capture) => {
        const suggestion = await pendingSuggestionFor(capture.id, ctx.auth.user.id)
        return {
          capture: toCaptureView(capture),
          suggestion: suggestion ? toSuggestionView(suggestion) : null,
        }
      }),
    )
  }),

  /**
   * Creates (or replaces) the deterministic classification suggestion for one
   * or more captures. The suggestion is separate, editable, and never applied
   * without the user's explicit confirmation (US-35, M07 §6.3). Failing to
   * suggest never blocks the manual path: the Inbox still offers every
   * destination by hand (M07 §6.6).
   */
  suggestClassifications: protectedProcedure
    .input(z.object({ captureIds: z.array(z.string()) }))
    .mutation(async ({ ctx, input }): Promise<Array<SuggestionView>> => {
      if (!(await isAiScopeEnabled(ctx.auth.user.id, 'inbox'))) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Inbox suggestions are disabled. Choose a destination yourself.',
        })
      }
      const views: Array<SuggestionView> = []
      await db.transaction(async (tx) => {
        for (const captureId of input.captureIds) {
          const capture = await loadInboxCapture(captureId, ctx.auth.user.id)
          const check = acceptClassificationRules({
            captureStatus: capture.status,
            captureDeleted: false,
          })
          if (!check.ok) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
          }

          const hint = suggestDestination(capture.content)
          const contract = buildSuggestionContract(hint.destination, hint)
          const now = new Date()

          await tx
            .delete(captureSuggestions)
            .where(
              and(
                eq(captureSuggestions.captureId, capture.id),
                eq(captureSuggestions.ownerId, ctx.auth.user.id),
                eq(captureSuggestions.status, 'pending'),
              ),
            )

          const [created] = await tx
            .insert(captureSuggestions)
            .values({
              ownerId: ctx.auth.user.id,
              captureId: capture.id,
              destinationType: hint.destination,
              payload: defaultPayload(hint.destination, capture.content),
              recommendation: contract.recommendation,
              reason: contract.reason,
              evidence: contract.evidence,
              effect: contract.effect,
              reversal: contract.reversal,
              origin: 'ai_draft',
              createdAt: now,
              updatedAt: now,
            })
            .returning()

          const aiProposal = await insertAiProposal(tx, {
            ownerId: ctx.auth.user.id,
            scope: 'inbox',
            actionType: 'classify_capture',
            targetType: 'capture_suggestion',
            targetId: created.id,
            targetLabel: capture.content.slice(0, 120),
            affectedObjects: [
              { type: 'capture', id: capture.id, label: capture.content.slice(0, 120) },
            ],
            recommendation: contract.recommendation,
            reason: contract.reason,
            evidence: contract.evidence,
            effect: contract.effect,
            reversal: contract.reversal,
          })
          await insertAiAuditEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'automated_use',
            scope: 'inbox',
            proposalId: aiProposal.id,
            targetType: 'capture_suggestion',
            targetId: created.id,
            summary: 'Prepared an Inbox destination suggestion.',
          })
          await insertAiAuditEvent(tx, {
            ownerId: ctx.auth.user.id,
            eventType: 'proposal_presented',
            scope: 'inbox',
            proposalId: aiProposal.id,
            targetType: 'capture_suggestion',
            targetId: created.id,
            summary: 'Presented an Inbox destination suggestion.',
          })

          views.push(toSuggestionView(created))
        }
      })
      return views
    }),

  /**
   * The user edits a suggestion before accepting it (M07 §6.3: proposals stay
   * editable until accepted). Persists the user's version — payload and/or
   * destination — as a fresh pending suggestion; the capture content is never
   * touched.
   */
  overrideClassification: protectedProcedure
    .input(suggestionInput)
    .mutation(async ({ ctx, input }): Promise<SuggestionView> => {
      const capture = await loadInboxCapture(input.captureId, ctx.auth.user.id)
      const check = acceptClassificationRules({
        captureStatus: capture.status,
        captureDeleted: false,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const existing = await pendingSuggestionFor(input.captureId, ctx.auth.user.id)
      const editCheck = editSuggestionRules({
        suggestionStatus: existing?.status ?? null,
      })
      if (!editCheck.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: editCheck.message })
      }

      const validation = validateSuggestionPayload(
        input.destinationType,
        input.payload,
      )
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }
      if (!isInboxDestination(input.destinationType)) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Choose a valid destination.' })
      }

      const destination = input.destinationType
      const changedDestination = existing?.destinationType !== destination
      const reason = changedDestination
        ? 'You chose this destination.'
        : existing?.reason ?? 'You kept Trekie’s suggested destination.'
      const evidence = changedDestination
        ? "You replaced Trekie's suggestion with your own choice."
        : existing?.evidence ?? 'The suggestion remains editable until confirmation.'
      const contract = buildSuggestionContract(destination, {
        destination,
        reason,
        evidence,
      })
      const now = new Date()

      const saved = await db.transaction(async (tx) => {
        if (existing) {
          const [updated] = await tx
            .update(captureSuggestions)
            .set({
              destinationType: destination,
              payload: validation.payload,
              recommendation: contract.recommendation,
              reason: contract.reason,
              evidence: contract.evidence,
              effect: contract.effect,
              reversal: contract.reversal,
              updatedAt: now,
            })
            .where(eq(captureSuggestions.id, existing.id))
            .returning()
          return updated
        }
        const [row] = await tx
          .insert(captureSuggestions)
          .values({
            ownerId: ctx.auth.user.id,
            captureId: capture.id,
            destinationType: destination,
            payload: validation.payload,
            recommendation: contract.recommendation,
            reason: contract.reason,
            evidence: contract.evidence,
            effect: contract.effect,
            reversal: contract.reversal,
            origin: 'ai_draft',
            createdAt: now,
            updatedAt: now,
          })
          .returning()
        return row
      })

      return toSuggestionView(saved)
    }),

  /**
   * Applies an explicitly confirmed destination that creates a reference or
   * knowledge record (Note, Idea, Question, Source, Decision) — no
   * commitment is added, so no trade-off is needed (M04 §3.2). The Capture
   * keeps its original content and is marked processed with provenance on
   * the created object (US-34, INBOX-01).
   */
  acceptClassification: protectedProcedure
    .input(suggestionInput)
    .mutation(async ({ ctx, input }): Promise<ProcessResult> => {
      const destination = input.destinationType as InboxDestination
      if (['task', 'project'].includes(destination)) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            'Task and Project destinations add a commitment — confirm the attention trade-off first.',
        })
      }

      const capture = await loadInboxCapture(input.captureId, ctx.auth.user.id)
      const check = acceptClassificationRules({
        captureStatus: capture.status,
        captureDeleted: false,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const validation = validateSuggestionPayload(
        destination,
        input.payload,
      )
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      const created = await db.transaction(async (tx) => {
        const object = await applyDestination(tx, {
          ownerId: ctx.auth.user.id,
          capture,
          destinationType: destination,
          payload: validation.payload,
        })
        await settleSuggestion(tx, {
          ownerId: ctx.auth.user.id,
          captureId: capture.id,
          appliedDestination: destination,
        })
        await tx
          .update(captures)
          .set({
            status: 'routed',
            revision: capture.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(captures.id, capture.id))
        return object
      })

      return { ok: true, created }
    }),

  /**
   * Promotion into active work (Task or Project): surfaces the attention
   * trade-off against the ACCEPTED Today plan BEFORE anything is created
   * (M04 §3.2 step 8, US-36, INBOX-03). Without trade-off approval nothing
   * activates — the capture stays in the Inbox (reject = no activation).
   */
  promoteToActiveWork: protectedProcedure
    .input(
      suggestionInput.extend({
        date: LOCAL_DATE,
        tradeOffApproved: z.boolean().default(false),
      }),
    )
    .mutation(
      async ({
        ctx,
        input,
      }): Promise<{
        applied: boolean
        tradeOff: TradeOffView
        created: CreatedObject | null
      }> => {
        const destination = input.destinationType as InboxDestination
        if (!['task', 'project'].includes(destination)) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message:
              'That destination does not need promotion approval. Use its confirm action instead.',
          })
        }

        const capture = await loadInboxCapture(input.captureId, ctx.auth.user.id)
        const check = acceptClassificationRules({
          captureStatus: capture.status,
          captureDeleted: false,
        })
        if (!check.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
        }

        const validation = validateSuggestionPayload(
          destination,
          input.payload,
        )
        if (!validation.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
        }

        const plan = await acceptedPlanContext(input.date, ctx.auth.user.id)
        const tradeOff = attentionTradeOff(destination, plan)

        const approval = promotionApprovalCheck({
          destination,
          tradeOffApproved: input.tradeOffApproved,
        })
        if (!approval.ok) {
          return { applied: false, tradeOff, created: null }
        }

        const created = await db.transaction(async (tx) => {
          const object = await applyDestination(tx, {
            ownerId: ctx.auth.user.id,
            capture,
            destinationType: destination,
            payload: validation.payload,
          })
          await settleSuggestion(tx, {
            ownerId: ctx.auth.user.id,
            captureId: capture.id,
            appliedDestination: destination,
          })
          await tx
            .update(captures)
            .set({
              status: 'routed',
              revision: capture.revision + 1,
              updatedAt: new Date(),
            })
            .where(eq(captures.id, capture.id))
          return object
        })

        return { applied: true, tradeOff, created }
      },
    ),

  /**
   * US-37: applies explicitly confirmed destinations for multiple captures in
   * one action. Every item is validated before ANY is applied — a single
   * invalid item fails the whole batch so nothing is silently half-applied.
   * Provenance is preserved per item; commitment destinations inside the
   * batch still require their attention trade-off approval.
   */
  batchProcess: protectedProcedure
    .input(
      z.object({
        date: LOCAL_DATE,
        items: z.array(
          suggestionInput.extend({
            tradeOffApproved: z.boolean().default(false),
          }),
        ),
      }),
    )
    .mutation(
      async ({
        ctx,
        input,
      }): Promise<{
        results: Array<{
          captureId: string
          ok: boolean
          created: CreatedObject | null
          error: string | null
        }>
      }> => {
        const batchCheck = validateBatchItems(
          input.items.map((item) => ({
            captureId: item.captureId,
            destination: item.destinationType,
          })),
        )
        if (!batchCheck.ok) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: batchCheck.message })
        }

        const plan = await acceptedPlanContext(input.date, ctx.auth.user.id)

        const prepared: Array<{
          capture: typeof captures.$inferSelect
          destination: InboxDestination
          payload: Record<string, string>
          tradeOff: TradeOffView
        }> = []
        for (const item of input.items) {
          const capture = await loadInboxCapture(item.captureId, ctx.auth.user.id)
          const check = acceptClassificationRules({
            captureStatus: capture.status,
            captureDeleted: false,
          })
          if (!check.ok) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
          }

          const destination = item.destinationType as InboxDestination
          const validation = validateSuggestionPayload(
            destination,
            item.payload,
          )
          if (!validation.ok) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
          }

          const tradeOff = attentionTradeOff(destination, plan)
          const approval = promotionApprovalCheck({
            destination,
            tradeOffApproved: item.tradeOffApproved,
          })
          if (!approval.ok) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: approval.message })
          }

          prepared.push({ capture, destination, payload: validation.payload, tradeOff })
        }

        const results = await db.transaction(async (tx) => {
          const applied: Array<{
            captureId: string
            created: CreatedObject
          }> = []
          for (const entry of prepared) {
            const object = await applyDestination(tx, {
              ownerId: ctx.auth.user.id,
              capture: entry.capture,
              destinationType: entry.destination,
              payload: entry.payload,
            })
            await settleSuggestion(tx, {
              ownerId: ctx.auth.user.id,
              captureId: entry.capture.id,
              appliedDestination: entry.destination,
            })
            await tx
              .update(captures)
              .set({
                status: 'routed',
                revision: entry.capture.revision + 1,
                updatedAt: new Date(),
              })
              .where(eq(captures.id, entry.capture.id))
            applied.push({ captureId: entry.capture.id, created: object })
          }
          return applied
        })

        return {
          results: prepared.map((entry) => {
            const applied = results.find((r) => r.captureId === entry.capture.id)
            return {
              captureId: entry.capture.id,
              ok: applied !== undefined,
              created: applied?.created ?? null,
              error: applied ? null : 'Not applied.',
            }
          }),
        }
      },
    ),

  /**
   * INBOX-04: archive preserves the content and creates no commitment. The
   * capture stays retrievable in the archive and can be restored.
   */
  archiveCapture: protectedProcedure
    .input(z.object({ captureId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<{ ok: true }> => {
      const capture = await loadInboxCapture(input.captureId, ctx.auth.user.id)
      const check = archiveCaptureRules({
        captureStatus: capture.status,
        captureDeleted: false,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const now = new Date()
      await db
        .update(captures)
        .set({
          status: 'archived',
          archivedAt: now,
          revision: capture.revision + 1,
          updatedAt: now,
        })
        .where(eq(captures.id, capture.id))
      return { ok: true }
    }),

  /**
   * INBOX-05 / M09 §7.3: delete is a recoverable soft-delete. The capture
   * leaves the Inbox into the recently-deleted list where it can be restored
   * for 30 days; no commitment is created.
   */
  deleteCapture: protectedProcedure
    .input(z.object({ captureId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<{ ok: true }> => {
      const capture = await loadInboxCapture(input.captureId, ctx.auth.user.id)
      const check = deleteCaptureRules({
        captureStatus: capture.status,
        captureDeleted: false,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const now = new Date()
      await db
        .update(captures)
        .set({
          status: 'deleted',
          deletedAt: now,
          revision: capture.revision + 1,
          updatedAt: now,
        })
        .where(eq(captures.id, capture.id))
      return { ok: true }
    }),

  /**
   * Restores an archived or deleted capture to the Inbox queue — the content
   * was never touched, so recovery is lossless (M09 §7.3).
   */
  recoverCapture: protectedProcedure
    .input(z.object({ captureId: z.string() }))
    .mutation(async ({ ctx, input }): Promise<{ ok: true }> => {
      const capture = await loadInboxCapture(input.captureId, ctx.auth.user.id, true)
      const check = recoverCaptureRules({
        captureStatus: capture.status,
        captureDeleted: false,
      })
      if (!check.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: check.message })
      }

      const now = new Date()
      await db
        .update(captures)
        .set({
          status: 'inbox',
          archivedAt: capture.status === 'archived' ? null : capture.archivedAt,
          deletedAt: capture.status === 'deleted' ? null : capture.deletedAt,
          revision: capture.revision + 1,
          updatedAt: now,
        })
        .where(eq(captures.id, capture.id))
      return { ok: true }
    }),

  /**
   * Archived and deleted captures, newest action first — the retrievability
   * and recoverability surfaces for INBOX-04/INBOX-05.
   */
  listProcessedCaptures: protectedProcedure.query(
    async ({
      ctx,
    }): Promise<{ archived: Array<InboxCaptureView>; deleted: Array<InboxCaptureView> }> => {
      const rows = await db
        .select()
        .from(captures)
        .where(
          and(
            eq(captures.ownerId, ctx.auth.user.id),
            inArray(captures.status, ['archived', 'deleted']),
          ),
        )
        .orderBy(desc(captures.updatedAt), desc(captures.id))

      const archived: Array<InboxCaptureView> = []
      const deleted: Array<InboxCaptureView> = []
      for (const row of rows) {
        ;(row.status === 'archived' ? archived : deleted).push(toCaptureView(row))
      }
      return { archived, deleted }
    },
  ),
})
