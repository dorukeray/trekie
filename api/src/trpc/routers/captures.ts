import { TRPCError } from '@trpc/server'
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { captures } from '../../db/schema.ts'
import type { CaptureAttachmentMetadata } from '../../db/schema.ts'
import {
  CAPTURE_EXTRACTION_STATUSES,
  CAPTURE_TYPES,
  validateCaptureInput,
} from '../../domain/capture.ts'
import type { CaptureExtractionStatus, CaptureType } from '../../domain/capture.ts'
import { protectedProcedure, t } from '../procedures.ts'

export type CaptureResult = { ok: true; id: string }

const captureInput = z.object({
  /** Stable browser identity used when an offline Capture is replayed. */
  captureId: z.string().uuid().optional(),
  content: z.string(),
  captureType: z.enum(CAPTURE_TYPES).optional(),
  source: z.string().optional(),
  extractionStatus: z.enum(CAPTURE_EXTRACTION_STATUSES).optional(),
  attachment: z
    .object({
      kind: z.enum(['voice', 'link', 'image', 'file', 'shared']),
      name: z.string(),
      mediaType: z.string(),
      size: z.number().int(),
      reference: z.string(),
      dataUrl: z.string().optional(),
    })
    .optional(),
})

export type InboxCapture = {
  id: string
  content: string
  receivedAt: string
  source: string
  captureType: CaptureType
  extractionStatus: CaptureExtractionStatus
  attachment: CaptureAttachmentMetadata | null
}

/**
 * The unprocessed-Inbox predicate. Ownership is always part of it, so no query
 * can accidentally read across workspaces.
 */
function unprocessedFor(ownerId: string) {
  return and(
    eq(captures.ownerId, ownerId),
    eq(captures.status, 'inbox'),
    isNull(captures.deletedAt),
  )
}

export const capturesRouter = t.router({
  /**
   * Saves one Capture to the Inbox.
   *
   * M05 §4.19: no required type, Project, date, or priority. The raw content is
   * stored verbatim; ownership comes from the session, never from the client.
  */
  createCapture: protectedProcedure
    .input(captureInput)
    .mutation(async ({ ctx, input }): Promise<CaptureResult> => {
      const validation = validateCaptureInput(input)
      if (!validation.ok) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: validation.message })
      }

      const captureId = input.captureId
      if (captureId) {
        const existing = await db.query.captures.findFirst({
          where: (row, { eq, and }) =>
            and(eq(row.id, captureId), eq(row.ownerId, ctx.auth.user.id)),
          columns: { id: true },
        })
        if (existing) return { ok: true, id: existing.id }
      }

      const [created] = await db
        .insert(captures)
        .values({
          id: captureId,
          ownerId: ctx.auth.user.id,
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
        .returning({ id: captures.id })

      return { ok: true, id: created.id }
    }),

  /** Unprocessed Captures for the signed-in user, oldest first (M05 §4.20). */
  listInboxCaptures: protectedProcedure.query(
    async ({ ctx }): Promise<Array<InboxCapture>> => {
      const rows = await db
        .select({
          id: captures.id,
          content: captures.content,
          receivedAt: captures.receivedAt,
          source: captures.source,
          captureType: captures.captureType,
          extractionStatus: captures.extractionStatus,
          attachment: captures.attachment,
        })
        .from(captures)
        .where(unprocessedFor(ctx.auth.user.id))
        // Both keys ascend: the id tiebreak must not reverse same-instant
        // captures, because §4.20 shows the oldest unprocessed item first.
        .orderBy(asc(captures.receivedAt), asc(captures.id))

      return rows.map((row) => ({
        ...row,
        receivedAt: row.receivedAt.toISOString(),
        attachment: row.attachment ?? null,
      }))
    },
  ),

  /** Count of unprocessed Captures, for the shell's Inbox indicator. */
  countInboxCaptures: protectedProcedure.query(async ({ ctx }): Promise<number> => {
    const [row] = await db
      .select({ value: count() })
      .from(captures)
      .where(unprocessedFor(ctx.auth.user.id))

    return row?.value ?? 0
  }),
})
