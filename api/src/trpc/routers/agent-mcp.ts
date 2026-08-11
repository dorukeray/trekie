import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import {
  AGENT_CREDENTIAL_LIFETIMES,
  WORK_REPORT_CLIENTS,
} from '../../domain/agent-work-report.ts'
import {
  AgentConnectionError,
  createAgentConnection,
  setAgentConnectionStatus,
} from '../../mcp/intake.ts'
import {
  AGENT_AUTOMATION_RULES,
} from '../../domain/agent-report-continuity.ts'
import {
  AgentContinuityError,
} from '../agent-report-continuity-errors.ts'
import { setAgentAutomationRule } from '../agent-report-continuity-automation.ts'
import { recoverAgentReport } from '../agent-report-continuity-recovery.ts'
import { loadAgentCenter } from '../agent-report-continuity-view.ts'
import { protectedProcedure, t } from '../procedures.ts'

const connectionId = z.string().uuid()
const client = z.enum(WORK_REPORT_CLIENTS)
const lifetime = z.enum(AGENT_CREDENTIAL_LIFETIMES)

const pairInput = z
  .object({
    client,
    device: z.string().min(1).max(200),
    allowedRoots: z.array(z.string().min(1).max(1000)).min(1).max(10),
    lifetime,
  })
  .strict()

function connectionView(connection: Awaited<ReturnType<typeof createAgentConnection>>['connection']) {
  return {
    id: connection.id,
    client: connection.client,
    device: connection.device,
    allowedRoots: connection.allowedRepositoryRoots,
    status: connection.status,
    credentialFingerprint: connection.credentialFingerprint,
    issuedAt: connection.issuedAt.toISOString(),
    expiresAt: connection.expiresAt.toISOString(),
    revision: connection.revision,
    lastReceiptAt: connection.lastReceiptAt?.toISOString() ?? null,
  }
}

function connectionError(cause: unknown): never {
  if (cause instanceof AgentConnectionError) {
    throw new TRPCError({
      code: cause.code === 'not_found' ? 'NOT_FOUND' : cause.code === 'conflict' ? 'CONFLICT' : 'BAD_REQUEST',
      message: cause.message,
    })
  }
  throw cause
}

function continuityError(cause: unknown): never {
  if (cause instanceof AgentContinuityError) {
    throw new TRPCError({
      code: cause.code === 'not_found' ? 'NOT_FOUND' : cause.code === 'conflict' ? 'CONFLICT' : 'BAD_REQUEST',
      message: cause.message,
    })
  }
  throw cause
}

export const agentMcpRouter = t.router({
  getCenter: protectedProcedure.query(({ ctx }) => loadAgentCenter(ctx.auth.user.id)),

  setAutomationRule: protectedProcedure
    .input(z.object({
      rule: z.enum(AGENT_AUTOMATION_RULES),
      enabled: z.boolean(),
      expectedRevision: z.number().int().positive(),
    }).strict())
    .mutation(async ({ ctx, input }) => {
      try {
        return await setAgentAutomationRule({
          ownerId: ctx.auth.user.id,
          rule: input.rule,
          enabled: input.enabled,
          expectedRevision: input.expectedRevision,
        })
      } catch (cause) {
        return continuityError(cause)
      }
    }),

  recoverReport: protectedProcedure
    .input(z.object({
      reportId: z.string().min(1).max(200),
      projectId: z.string().uuid(),
      expectedCorrelationRevision: z.number().int().positive(),
      expectedProjectRevision: z.number().int().positive(),
    }).strict())
    .mutation(async ({ ctx, input }) => {
      try {
        return await recoverAgentReport({ ownerId: ctx.auth.user.id, ...input })
      } catch (cause) {
        return continuityError(cause)
      }
    }),

  pair: protectedProcedure.input(pairInput).mutation(async ({ ctx, input }) => {
    try {
      const result = await createAgentConnection({
        ownerId: ctx.auth.user.id,
        client: input.client,
        device: input.device,
        allowedRoots: input.allowedRoots,
        lifetime: input.lifetime,
      })
      return {
        connection: connectionView(result.connection),
        credential: result.credential,
        instructions: {
          command: 'bun run mcp',
          environmentVariable: 'TREKIE_MCP_CREDENTIAL',
          note: 'Store this credential in the operating-system credential store. It will not be shown again.',
        },
      }
    } catch (cause) {
      return connectionError(cause)
    }
  }),

  setStatus: protectedProcedure
    .input(
      z
        .object({
          connectionId,
          action: z.enum(['disable', 'enable', 'revoke']),
          expectedRevision: z.number().int().positive(),
        })
        .strict(),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const connection = await setAgentConnectionStatus({
          ownerId: ctx.auth.user.id,
          connectionId: input.connectionId,
          action: input.action,
          expectedRevision: input.expectedRevision,
        })
        return connectionView(connection)
      } catch (cause) {
        return connectionError(cause)
      }
    }),
})
