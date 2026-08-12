import { createHash, randomBytes } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { and, eq } from 'drizzle-orm'
import { db } from '../db/client.ts'
import {
  agentAuditEvents,
  agentConnections,
  agentWorkReports,
  type AgentConnection,
} from '../db/schema.ts'
import {
  AGENT_CREDENTIAL_LIFETIME_MS,
  WORK_REPORT_FORMAT,
  deriveWorkReportIdempotencyKey,
  isPathWithinAllowedRoot,
  type AgentCredentialLifetime,
  type WorkReportBody,
  type WorkReportClient,
  type WorkReportReceipt,
  type WorkReportSourceMetadata,
  validateAgentPairing,
  validateWorkReportBody,
} from '../domain/agent-work-report.ts'
import {
  workReportQueue,
  type QueuedWorkReportRecord,
  type WorkReportQueueInput,
} from './queue.ts'

const BRIDGE_VERSION = 'trekie-mcp/1'
const TEMPORARY_DATABASE_CODES = new Set([
  '08000',
  '08001',
  '08003',
  '08006',
  '57P01',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
])
const simulatedIntakeFailures = new Set<string>()

export class AgentSubmissionError extends Error {
  readonly code: 'unauthorized' | 'forbidden' | 'invalid_argument' | 'unavailable'
  readonly category: string
  readonly field: string | null
  readonly supported: readonly string[] | null

  constructor(input: {
    code: AgentSubmissionError['code']
    category: string
    message: string
    field?: string | null
    supported?: readonly string[]
  }) {
    super(input.message)
    this.name = 'AgentSubmissionError'
    this.code = input.code
    this.category = input.category
    this.field = input.field ?? null
    this.supported = input.supported ?? null
  }
}

export class AgentConnectionError extends Error {
  readonly code: 'not_found' | 'conflict' | 'invalid'

  constructor(code: AgentConnectionError['code'], message: string) {
    super(message)
    this.name = 'AgentConnectionError'
    this.code = code
  }
}

function hashCredential(credential: string): string {
  return createHash('sha256').update(credential).digest('hex')
}

function newCredential(): string {
  return `trekie_${randomBytes(32).toString('base64url')}`
}

function newReportId(): string {
  return `report_${randomBytes(16).toString('base64url')}`
}

function newConnectionFingerprint(hash: string): string {
  return hash.slice(0, 16)
}

function canonicalPath(value: string): string {
  try {
    return realpathSync(value)
  } catch {
    return resolve(value)
  }
}

function gitValue(cwd: string, args: string[]): string | null {
  try {
    const result = Bun.spawnSync(['git', ...args], {
      cwd,
      stdout: 'pipe',
      stderr: 'ignore',
    })
    if (result.exitCode !== 0) return null
    const value = result.stdout.toString().trim()
    return value || null
  } catch {
    return null
  }
}

function bridgeMetadata(input: {
  readonly connection: AgentConnection
  readonly body: WorkReportBody
  readonly cwd: string
  readonly now: Date
  readonly clientVersion?: string | null
  readonly idempotencyKey?: string | null
}): WorkReportSourceMetadata {
  const requestedCwd = canonicalPath(input.cwd)
  const allowedRoot = input.connection.allowedRepositoryRoots.find((root) =>
    isPathWithinAllowedRoot(canonicalPath(root), requestedCwd),
  )
  if (!allowedRoot) {
    throw new AgentSubmissionError({
      code: 'forbidden',
      category: 'repository',
      message: 'This repository is not paired for Work Report submission.',
    })
  }

  const workspaceRoot = canonicalPath(allowedRoot)
  let worktree = requestedCwd
  const gitRoot = gitValue(requestedCwd, ['rev-parse', '--show-toplevel'])
  if (gitRoot && isPathWithinAllowedRoot(workspaceRoot, gitRoot)) {
    worktree = canonicalPath(gitRoot)
  }
  const branch = gitValue(requestedCwd, ['branch', '--show-current'])
  const commit = gitValue(requestedCwd, ['rev-parse', 'HEAD'])
  const normalizedClientVersion = input.clientVersion?.trim().slice(0, 200) || null
  const suppliedKey = input.idempotencyKey?.trim()
  const idempotencyKey =
    suppliedKey && /^[A-Za-z0-9._:-]{1,200}$/.test(suppliedKey)
      ? suppliedKey
      : deriveWorkReportIdempotencyKey({
          connectionId: input.connection.credentialFingerprint,
          repositoryRoot: workspaceRoot,
          commit,
          body: input.body,
        })

  return {
    format: WORK_REPORT_FORMAT,
    connectionId: input.connection.id,
    ownerId: input.connection.ownerId,
    client: input.connection.client as WorkReportClient,
    device: input.connection.device,
    repository: workspaceRoot,
    workspace: workspaceRoot,
    repositoryRoot: workspaceRoot,
    workspaceRoot,
    worktree,
    branch,
    commit,
    clientVersion: normalizedClientVersion,
    bridgeVersion: BRIDGE_VERSION,
    version: normalizedClientVersion ?? BRIDGE_VERSION,
    timestamp: input.now.toISOString(),
    idempotencyKey,
  }
}

async function recordAudit(input: {
  readonly ownerId?: string | null
  readonly connectionId?: string | null
  readonly reportId?: string | null
  readonly eventType: (typeof agentAuditEvents)['eventType']['enumValues'][number]
  readonly result: string
  readonly reason?: string | null
  readonly metadata?: Readonly<Record<string, unknown>>
}) {
  await db.insert(agentAuditEvents).values({
    ownerId: input.ownerId ?? null,
    connectionId: input.connectionId ?? null,
    reportId: input.reportId ?? null,
    eventType: input.eventType,
    result: input.result,
    reason: input.reason ?? null,
    metadata: input.metadata,
  })
}

export async function deny(input: {
  readonly connection?: AgentConnection | null
  readonly category: string
  readonly message: string
  readonly code: AgentSubmissionError['code']
  readonly field?: string | null
  readonly reason: string
  readonly metadata?: Readonly<Record<string, unknown>>
  readonly supported?: readonly string[]
}): Promise<never> {
  await recordAudit({
    ownerId: input.connection?.ownerId,
    connectionId: input.connection?.id,
    eventType: 'submission_denied',
    result: 'denied',
    reason: input.reason,
    metadata: input.metadata,
  })
  throw new AgentSubmissionError({
    code: input.code,
    category: input.category,
    message: input.message,
    field: input.field,
    supported: input.supported,
  })
}

export async function authenticateCredential(
  credential: string,
  now: Date,
): Promise<AgentConnection> {
  if (!credential.trim() || credential.length > 300) {
    return deny({
      category: 'credential',
      code: 'unauthorized',
      message: 'The submission credential is invalid or expired.',
      reason: 'unknown_credential',
    })
  }
  const connection = await db.query.agentConnections.findFirst({
    where: (row, { eq: equals }) => equals(row.credentialHash, hashCredential(credential)),
  })
  if (!connection) {
    return deny({
      category: 'credential',
      code: 'unauthorized',
      message: 'The submission credential is invalid or expired.',
      reason: 'unknown_credential',
    })
  }

  if (connection.expiresAt <= now && connection.status === 'active') {
    await db.transaction(async (tx) => {
      await tx
        .update(agentConnections)
        .set({ status: 'expired', revision: connection.revision + 1, updatedAt: now })
        .where(and(eq(agentConnections.id, connection.id), eq(agentConnections.revision, connection.revision)))
      await tx.insert(agentAuditEvents).values({
        ownerId: connection.ownerId,
        connectionId: connection.id,
        eventType: 'connection_expired',
        result: 'denied',
        reason: 'credential_expired',
        metadata: { credentialFingerprint: connection.credentialFingerprint },
        createdAt: now,
      })
    })
    return deny({
      connection,
      category: 'credential',
      code: 'unauthorized',
      message: 'The submission credential is invalid or expired.',
      reason: 'credential_expired',
    })
  }

  if (connection.status !== 'active') {
    return deny({
      connection,
      category: 'credential',
      code: 'unauthorized',
      message: 'The submission credential is invalid or expired.',
      reason: `connection_${connection.status}`,
    })
  }
  return connection
}

function errorCode(cause: unknown): string | null {
  if (!cause || typeof cause !== 'object' || !('code' in cause)) return null
  const code = cause.code
  return typeof code === 'string' ? code : null
}

function isTemporaryIntakeFailure(cause: unknown): boolean {
  if (cause instanceof AgentSubmissionError) return cause.code === 'unavailable'
  const code = errorCode(cause)
  return code !== null && TEMPORARY_DATABASE_CODES.has(code)
}

async function maybeSimulateTemporaryIntakeFailure(idempotencyKey: string, body: WorkReportBody): Promise<void> {
  if (process.env.TREKIE_TEST_MODE !== 'true') return
  const enabled = body.summary.includes('[trekie-test:intake-timeout-once]') ||
    process.env.TREKIE_TEST_MCP_INTAKE_TIMEOUT_ONCE === 'true' ||
    process.env.TREKIE_TEST_MCP_INTAKE_UNAVAILABLE_ONCE === 'true'
  if (!enabled || simulatedIntakeFailures.has(idempotencyKey)) return
  simulatedIntakeFailures.add(idempotencyKey)
  const delayMs = Number.parseInt(process.env.TREKIE_TEST_MCP_INTAKE_DELAY_MS ?? '0', 10)
  if (Number.isFinite(delayMs) && delayMs > 0) await Bun.sleep(Math.min(delayMs, 10_000))
  throw new AgentSubmissionError({
    code: 'unavailable',
    category: 'intake',
    message: 'The Work Report intake timed out before durable acceptance. It was saved in Trekie’s encrypted local queue; retry with the same idempotency key.',
  })
}

async function persistWorkReport(input: Readonly<{
  connection: AgentConnection
  body: WorkReportBody
  metadata: WorkReportSourceMetadata
  submittedAt: Date
  now: Date
}>): Promise<WorkReportReceipt> {
  await maybeSimulateTemporaryIntakeFailure(input.metadata.idempotencyKey, input.body)
  return db.transaction(async (tx) => {
    const reportId = newReportId()
    const [created] = await tx
      .insert(agentWorkReports)
      .values({
        id: reportId,
        connectionId: input.connection.id,
        ownerId: input.connection.ownerId,
        format: WORK_REPORT_FORMAT,
        idempotencyKey: input.metadata.idempotencyKey,
        sourceMetadata: input.metadata,
        body: input.body,
        status: 'pending_interpretation',
        submittedAt: input.submittedAt,
        createdAt: input.now,
        updatedAt: input.now,
      })
      .onConflictDoNothing({
        target: [agentWorkReports.connectionId, agentWorkReports.idempotencyKey],
      })
      .returning({ id: agentWorkReports.id })

    if (created) {
      await tx
        .update(agentConnections)
        .set({ lastReceiptAt: input.now, updatedAt: input.now })
        .where(eq(agentConnections.id, input.connection.id))
      await tx.insert(agentAuditEvents).values({
        ownerId: input.connection.ownerId,
        connectionId: input.connection.id,
        reportId: created.id,
        eventType: 'receipt_accepted',
        result: 'accepted',
        metadata: {
          format: WORK_REPORT_FORMAT,
          repositoryRoot: input.metadata.repositoryRoot,
          branch: input.metadata.branch,
          commit: input.metadata.commit,
          timestamp: input.metadata.timestamp,
          idempotencyKey: input.metadata.idempotencyKey,
        },
        createdAt: input.now,
      })
      return { accepted: true, report_id: created.id, duplicate: false }
    }

    const [existing] = await tx
      .select({ id: agentWorkReports.id })
      .from(agentWorkReports)
      .where(
        and(
          eq(agentWorkReports.connectionId, input.connection.id),
          eq(agentWorkReports.idempotencyKey, input.metadata.idempotencyKey),
        ),
      )
      .limit(1)
    if (!existing) {
      throw new AgentSubmissionError({
        code: 'unavailable',
        category: 'intake',
        message: 'The Work Report could not be durably accepted. Retry with the same bridge operation.',
      })
    }
    await tx.insert(agentAuditEvents).values({
      ownerId: input.connection.ownerId,
      connectionId: input.connection.id,
      reportId: existing.id,
      eventType: 'receipt_duplicate',
      result: 'duplicate',
      metadata: { idempotencyKey: input.metadata.idempotencyKey },
      createdAt: input.now,
    })
    return { accepted: true, report_id: existing.id, duplicate: true }
  })
}

function metadataForQueuedReport(
  item: QueuedWorkReportRecord,
  connection: AgentConnection,
  now: Date,
): WorkReportSourceMetadata {
  const fresh = bridgeMetadata({
    connection,
    body: item.body,
    cwd: item.cwd,
    now,
    clientVersion: item.clientVersion,
    idempotencyKey: item.idempotencyKey,
  })
  const original = item.sourceMetadata
  if (
    original &&
    original.connectionId === connection.id &&
    original.ownerId === connection.ownerId &&
    original.idempotencyKey === item.idempotencyKey
  ) return original
  return fresh
}

async function deliverQueuedReports(input: Readonly<{
  credential: string
  connection: AgentConnection
  currentIdempotencyKey: string
  now: Date
}>): Promise<WorkReportReceipt | null> {
  const queued = await workReportQueue.listForCredential(input.credential)
  const cancelled = queued.find((item) => item.idempotencyKey === input.currentIdempotencyKey && item.status === 'cancelled')
  if (cancelled) {
    throw new AgentSubmissionError({
      code: 'unavailable',
      category: 'queue',
      message: 'This Work Report was cancelled from Trekie’s encrypted local queue. Submit it again with a new idempotency key.',
    })
  }

  const claimed = await workReportQueue.claimForCredential(input.credential)
  for (const item of claimed) {
    try {
      const metadata = metadataForQueuedReport(item, input.connection, input.now)
      const receipt = await persistWorkReport({
        connection: input.connection,
        body: item.body,
        metadata,
        submittedAt: new Date(item.queuedAt),
        now: input.now,
      })
      await workReportQueue.complete(item)
      if (item.idempotencyKey === input.currentIdempotencyKey) return receipt
    } catch (cause) {
      await workReportQueue.retry(item)
      if (item.idempotencyKey === input.currentIdempotencyKey) {
        if (cause instanceof AgentSubmissionError && cause.code === 'unavailable') throw cause
        throw new AgentSubmissionError({
          code: 'unavailable',
          category: 'queue',
          message: 'A queued Work Report is still waiting for durable delivery. Retry with the same idempotency key.',
        })
      }
    }
  }
  return null
}

async function queueUnavailableReport(input: Readonly<{
  credential: string
  connection: AgentConnection
  body: WorkReportBody
  cwd: string
  clientVersion?: string | null
  metadata: WorkReportSourceMetadata
  now: Date
}>): Promise<never> {
  const queueInput: WorkReportQueueInput = {
    credential: input.credential,
    body: input.body,
    format: WORK_REPORT_FORMAT,
    cwd: input.cwd,
    clientVersion: input.metadata.clientVersion ?? input.clientVersion ?? null,
    idempotencyKey: input.metadata.idempotencyKey,
    queuedAt: input.now,
    ownerId: input.connection.ownerId,
    connectionId: input.connection.id,
    sourceMetadata: input.metadata,
  }
  try {
    const queued = await workReportQueue.enqueue(queueInput)
    throw new AgentSubmissionError({
      code: 'unavailable',
      category: 'queue',
      message: queued.duplicate
        ? 'Trekie is temporarily unavailable. This Work Report is already in the encrypted local queue; retry with the same idempotency key.'
        : 'Trekie is temporarily unavailable. The Work Report was saved in the encrypted local queue; retry with the same idempotency key.',
    })
  } catch (cause) {
    if (cause instanceof AgentSubmissionError) throw cause
    throw new AgentSubmissionError({
      code: 'unavailable',
      category: 'queue',
      message: 'Trekie is temporarily unavailable and could not save the Work Report locally. No partial Report was persisted; retry with the same idempotency key.',
    })
  }
}

export async function submitWorkReport(input: Readonly<{
  credential: string
  body: unknown
  cwd: string
  clientVersion?: string | null
  idempotencyKey?: string | null
  now?: Date
}>): Promise<WorkReportReceipt> {
  const now = input.now ?? new Date()
  const connection = await authenticateCredential(input.credential, now)
  const validation = validateWorkReportBody(input.body)
  if (!validation.ok) {
    return deny({
      connection,
      category: validation.category ?? 'schema',
      code: 'invalid_argument',
      field: validation.field,
      message: validation.message,
      reason: validation.category === 'schema' ? 'invalid_schema' : `prohibited_${validation.category ?? 'content'}`,
      metadata: { field: validation.field, category: validation.category },
    })
  }

  let metadata: WorkReportSourceMetadata
  try {
    metadata = bridgeMetadata({
      connection,
      body: validation.value,
      cwd: input.cwd,
      now,
      clientVersion: input.clientVersion,
      idempotencyKey: input.idempotencyKey,
    })
  } catch (cause) {
    if (cause instanceof AgentSubmissionError) {
      return deny({
        connection,
        category: cause.category,
        code: cause.code,
        field: cause.field,
        message: cause.message,
        reason: 'repository_outside_grant',
      })
    }
    throw cause
  }

  let queuedReceipt: WorkReportReceipt | null
  try {
    queuedReceipt = await deliverQueuedReports({
      credential: input.credential,
      connection,
      currentIdempotencyKey: metadata.idempotencyKey,
      now,
    })
  } catch (cause) {
    if (cause instanceof AgentSubmissionError) throw cause
    throw new AgentSubmissionError({
      code: 'unavailable',
      category: 'queue',
      message: 'A queued Work Report could not be inspected safely. Retry with the same idempotency key.',
    })
  }
  if (queuedReceipt) return queuedReceipt

  try {
    return await persistWorkReport({
      connection,
      body: validation.value,
      metadata,
      submittedAt: now,
      now,
    })
  } catch (cause) {
    if (!isTemporaryIntakeFailure(cause)) throw cause
    return queueUnavailableReport({
      credential: input.credential,
      connection,
      body: validation.value,
      cwd: input.cwd,
      clientVersion: input.clientVersion,
      metadata,
      now,
    })
  }
}

export async function createAgentConnection(input: Readonly<{
  ownerId: string
  client: string
  device: string
  allowedRoots: readonly string[]
  lifetime: string
  now?: Date
}>): Promise<Readonly<{
  connection: AgentConnection
  credential: string
}>> {
  const validation = validateAgentPairing({
    client: input.client,
    device: input.device,
    allowedRoots: input.allowedRoots,
    lifetime: input.lifetime,
  })
  if (!validation.ok) throw new AgentConnectionError('invalid', validation.message)

  const now = input.now ?? new Date()
  const credential = newCredential()
  const credentialHash = hashCredential(credential)
  const expiresAt = new Date(
    now.getTime() + AGENT_CREDENTIAL_LIFETIME_MS[input.lifetime as AgentCredentialLifetime],
  )

  const created = await db.transaction(async (tx) => {
    const [connection] = await tx
      .insert(agentConnections)
      .values({
        ownerId: input.ownerId,
        client: input.client as WorkReportClient,
        device: input.device.trim(),
        allowedRepositoryRoots: input.allowedRoots.map((root) => canonicalPath(root.trim())),
        credentialHash,
        credentialFingerprint: newConnectionFingerprint(credentialHash),
        status: 'active',
        issuedAt: now,
        expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    if (!connection) throw new AgentConnectionError('invalid', 'The coding-agent connection could not be created.')
    await tx.insert(agentAuditEvents).values({
      ownerId: input.ownerId,
      connectionId: connection.id,
      eventType: 'pairing_created',
      result: 'accepted',
      metadata: {
        client: connection.client,
        device: connection.device,
        allowedRootCount: connection.allowedRepositoryRoots.length,
        expiresAt: expiresAt.toISOString(),
        credentialFingerprint: connection.credentialFingerprint,
      },
      createdAt: now,
    })
    return connection
  })
  return { connection: created, credential }
}

export async function setAgentConnectionStatus(input: Readonly<{
  ownerId: string
  connectionId: string
  action: 'disable' | 'enable' | 'revoke'
  expectedRevision: number
  now?: Date
}>): Promise<AgentConnection> {
  const current = await db.query.agentConnections.findFirst({
    where: (row, { and: all, eq: equals }) =>
      all(equals(row.id, input.connectionId), equals(row.ownerId, input.ownerId)),
  })
  if (!current) throw new AgentConnectionError('not_found', 'That coding-agent connection could not be found.')
  if (current.revision !== input.expectedRevision) {
    throw new AgentConnectionError('conflict', 'This coding-agent connection changed. Reload before updating it.')
  }
  if (input.action === 'enable' && (current.status === 'revoked' || current.status === 'expired')) {
    throw new AgentConnectionError('conflict', 'Revoked or expired credentials cannot be enabled. Pair a new connection.')
  }
  if (input.action === 'revoke' && current.status === 'revoked') return current
  if (input.action === 'disable' && current.status === 'disabled') return current
  if (input.action === 'enable' && current.status === 'active') return current

  const now = input.now ?? new Date()
  const nextStatus = input.action === 'revoke' ? 'revoked' : input.action === 'disable' ? 'disabled' : 'active'
  const eventType = input.action === 'revoke'
    ? 'connection_revoked'
    : input.action === 'disable'
      ? 'connection_disabled'
      : 'connection_enabled'
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(agentConnections)
      .set({ status: nextStatus, revision: current.revision + 1, updatedAt: now })
      .where(
        and(
          eq(agentConnections.id, current.id),
          eq(agentConnections.ownerId, input.ownerId),
          eq(agentConnections.revision, current.revision),
        ),
      )
      .returning()
    if (!updated) throw new AgentConnectionError('conflict', 'This coding-agent connection changed. Reload before updating it.')
    await tx.insert(agentAuditEvents).values({
      ownerId: input.ownerId,
      connectionId: current.id,
      eventType,
      result: 'accepted',
      reason: nextStatus,
      metadata: { previousStatus: current.status, nextStatus },
      createdAt: now,
    })
    return updated
  })
}
