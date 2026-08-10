import { eq } from 'drizzle-orm'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { dataExports } from '../../db/schema.ts'
import {
  ACCOUNT_DELETION_CONFIRMATION,
  ACCOUNT_DELETION_NOW_CONFIRMATION,
  EXPORT_FORMAT,
  EXPORT_OBJECT_TYPES,
  PERMANENT_DELETION_CONFIRMATION,
  RECOVERABLE_DELETION_CONFIRMATION,
} from '../../domain/data-management.ts'
import {
  cancelAccountDeletion,
  executeAccountDeletion,
  requestAccountDeletion,
} from '../account-deletion-store.ts'
import {
  CONTENT_TYPES,
  deleteContent,
  getAccountDeletion,
  listContentTargets,
  listRecentlyDeleted,
  permanentlyDeleteContent,
  restoreContent,
} from '../data-deletion-store.ts'
import { createExportSnapshot, exportPlanForOwner } from '../data-export-store.ts'
import { protectedProcedure, t } from '../procedures.ts'

const contentType = z.enum(CONTENT_TYPES)

function messageFrom(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback
}

function exportView(row: typeof dataExports.$inferSelect) {
  return {
    id: row.id,
    format: row.format,
    status: row.status,
    includedObjectTypes: row.includedObjectTypes,
    objectCounts: row.objectCounts,
    scope: row.scope,
    requestedAt: row.requestedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    error: row.error,
  }
}

async function runExport(ownerId: string, exportId: string) {
  try {
    const snapshot = await createExportSnapshot(ownerId, exportId)
    const [completed] = await db
      .update(dataExports)
      .set({
        status: 'completed',
        objectCounts: snapshot.manifest.objectCounts,
        scope: snapshot.manifest.scope,
        payload: snapshot,
        completedAt: new Date(snapshot.exportedAt),
        updatedAt: new Date(snapshot.exportedAt),
        error: null,
      })
      .where(eq(dataExports.id, exportId))
      .returning()
    if (!completed) throw new Error('The export result could not be saved. Retry is available.')
    return { job: exportView(completed), payload: snapshot }
  } catch (cause) {
    const message = messageFrom(cause, 'The export could not be completed. Nothing in the workspace was changed.')
    await db.update(dataExports).set({ status: 'failed', error: message, updatedAt: new Date() }).where(eq(dataExports.id, exportId))
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: `${message} Retry the export.` })
  }
}

export const dataManagementRouter = t.router({
  getExportPlan: protectedProcedure.query(async ({ ctx }) => exportPlanForOwner(ctx.auth.user.id)),

  listExports: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db.query.dataExports.findMany({
      where: (row, operators) => operators.eq(row.ownerId, ctx.auth.user.id),
      orderBy: (row, operators) => [operators.desc(row.requestedAt), operators.desc(row.id)],
    })
    return rows.map(exportView)
  }),

  startExport: protectedProcedure.mutation(async ({ ctx }) => {
    const [created] = await db.insert(dataExports).values({
      ownerId: ctx.auth.user.id,
      format: EXPORT_FORMAT,
      status: 'running',
      includedObjectTypes: EXPORT_OBJECT_TYPES,
      objectCounts: {},
      scope: { ownerId: ctx.auth.user.id, sharedProjectIds: [] },
      requestedAt: new Date(),
      updatedAt: new Date(),
    }).returning()
    if (!created) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'The export could not start. Retry without changing your data.' })
    return runExport(ctx.auth.user.id, created.id)
  }),

  retryExport: protectedProcedure
    .input(z.object({ exportId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const row = await db.query.dataExports.findFirst({ where: (item, operators) => operators.and(operators.eq(item.id, input.exportId), operators.eq(item.ownerId, ctx.auth.user.id)) })
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'That export attempt is not available.' })
      if (row.status === 'completed') return { job: exportView(row), payload: row.payload }
      const [running] = await db.update(dataExports).set({ status: 'running', error: null, updatedAt: new Date() }).where(eq(dataExports.id, row.id)).returning()
      if (!running) throw new TRPCError({ code: 'CONFLICT', message: 'The export attempt changed. Reload and retry.' })
      return runExport(ctx.auth.user.id, row.id)
    }),

  downloadExport: protectedProcedure
    .input(z.object({ exportId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const row = await db.query.dataExports.findFirst({ where: (item, operators) => operators.and(operators.eq(item.id, input.exportId), operators.eq(item.ownerId, ctx.auth.user.id)) })
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'That export result is not available.' })
      if (row.status !== 'completed' || !row.payload) throw new TRPCError({ code: 'BAD_REQUEST', message: 'That export is not ready. Retry the export.' })
      return { job: exportView(row), payload: row.payload }
    }),

  listContentTargets: protectedProcedure.query(({ ctx }) => listContentTargets(ctx.auth.user.id)),
  listRecentlyDeleted: protectedProcedure.query(({ ctx }) => listRecentlyDeleted(ctx.auth.user.id)),

  deleteContent: protectedProcedure
    .input(z.object({ contentType, contentId: z.string().uuid(), confirmation: z.literal(RECOVERABLE_DELETION_CONFIRMATION) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await deleteContent({ ownerId: ctx.auth.user.id, ...input })
      } catch (cause) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: messageFrom(cause, 'That content was not changed. Retry after reloading.') })
      }
    }),

  restoreContent: protectedProcedure
    .input(z.object({ requestId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await restoreContent(ctx.auth.user.id, input.requestId)
      } catch (cause) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: messageFrom(cause, 'That content could not be restored. Reload and try again.') })
      }
    }),

  permanentlyDeleteContent: protectedProcedure
    .input(z.object({ requestId: z.string().uuid(), confirmation: z.literal(PERMANENT_DELETION_CONFIRMATION) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await permanentlyDeleteContent({ ownerId: ctx.auth.user.id, ...input })
      } catch (cause) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: messageFrom(cause, 'Permanent deletion was not completed. Nothing else was changed.') })
      }
    }),

  getAccountDeletion: protectedProcedure.query(({ ctx }) => getAccountDeletion(ctx.auth.user.id)),

  requestAccountDeletion: protectedProcedure
    .input(z.object({ scope: z.literal('account_and_private_content'), confirmation: z.literal(ACCOUNT_DELETION_CONFIRMATION) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await requestAccountDeletion(ctx.auth.user.id, input.confirmation)
      } catch (cause) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: messageFrom(cause, 'Account deletion was not scheduled. Nothing was changed; retry is available.') })
      }
    }),

  cancelAccountDeletion: protectedProcedure
    .input(z.object({ requestId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await cancelAccountDeletion(ctx.auth.user.id, input.requestId)
      } catch (cause) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: messageFrom(cause, 'Account deletion could not be cancelled. Reload and try again.') })
      }
    }),

  executeAccountDeletion: protectedProcedure
    .input(z.object({ requestId: z.string().uuid(), confirmation: z.literal(ACCOUNT_DELETION_NOW_CONFIRMATION) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await executeAccountDeletion(ctx.auth.user.id, input.requestId, input.confirmation)
      } catch (cause) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: messageFrom(cause, 'Account deletion failed. The request remains retryable and shared history was not removed.') })
      }
    }),
})

export { ACCOUNT_DELETION_CONFIRMATION, ACCOUNT_DELETION_NOW_CONFIRMATION, PERMANENT_DELETION_CONFIRMATION, RECOVERABLE_DELETION_CONFIRMATION }
