import { createServerFn } from '@tanstack/react-start'
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { captures } from '../db/schema.ts'
import { validateCaptureContent } from '../domain/capture.ts'
import { requireUser } from './auth.ts'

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

export type CaptureResult =
  | { ok: true; id: string }
  | { ok: false; message: string }

export type InboxCapture = {
  id: string
  content: string
  receivedAt: string
  source: string
}

/**
 * Saves one Capture to the Inbox.
 *
 * M05 §4.19: no required type, Project, date, or priority. The raw content is
 * stored verbatim; ownership comes from the session, never from the client.
 */
export const createCapture = createServerFn({ method: 'POST' })
  .validator((data: { content: string }) => data)
  .handler(async ({ data }): Promise<CaptureResult> => {
    const user = await requireUser()

    const validation = validateCaptureContent(data.content)
    if (!validation.ok) return { ok: false, message: validation.message }

    const [created] = await db
      .insert(captures)
      .values({
        ownerId: user.id,
        content: validation.content,
        captureType: 'text',
        source: 'web_capture_dialog',
        origin: 'user',
        status: 'inbox',
        visibility: 'private',
        receivedAt: new Date(),
      })
      .returning({ id: captures.id })

    return { ok: true, id: created.id }
  })

/** Unprocessed Captures for the signed-in user, oldest first (M05 §4.20). */
export const listInboxCaptures = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<InboxCapture>> => {
    const user = await requireUser()

    const rows = await db
      .select({
        id: captures.id,
        content: captures.content,
        receivedAt: captures.receivedAt,
        source: captures.source,
      })
      .from(captures)
      .where(unprocessedFor(user.id))
      // Both keys ascend: the id tiebreak must not reverse same-instant
      // captures, because §4.20 shows the oldest unprocessed item first.
      .orderBy(asc(captures.receivedAt), asc(captures.id))

    return rows.map((row) => ({
      ...row,
      receivedAt: row.receivedAt.toISOString(),
    }))
  },
)

/** Count of unprocessed Captures, for the shell's Inbox indicator. */
export const countInboxCaptures = createServerFn({ method: 'GET' }).handler(
  async (): Promise<number> => {
    const user = await requireUser()

    const [row] = await db
      .select({ value: count() })
      .from(captures)
      .where(unprocessedFor(user.id))

    return row?.value ?? 0
  },
)
