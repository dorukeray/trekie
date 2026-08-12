import { z } from 'zod'
import {
  QUEUED_WORK_REPORT_STATUSES,
  type QueuedWorkReportStatus,
} from '../domain/agent-report-queue.ts'
import {
  WORK_REPORT_FORMAT,
  validateWorkReportBody,
  type WorkReportBody,
  type WorkReportSourceMetadata,
} from '../domain/agent-work-report.ts'

const sourceMetadataSchema = z.object({
  format: z.literal(WORK_REPORT_FORMAT),
  connectionId: z.string(),
  ownerId: z.string(),
  client: z.enum(['codex', 'claude', 'opencode', 'other']),
  device: z.string(),
  repository: z.string(),
  workspace: z.string(),
  repositoryRoot: z.string(),
  workspaceRoot: z.string(),
  worktree: z.string(),
  branch: z.string().nullable(),
  commit: z.string().nullable(),
  clientVersion: z.string().nullable(),
  bridgeVersion: z.string(),
  version: z.string(),
  timestamp: z.string(),
  idempotencyKey: z.string(),
}).strict()

export const storedQueueItemSchema = z.object({
  id: z.string(),
  status: z.enum(QUEUED_WORK_REPORT_STATUSES),
  revision: z.number().int().positive(),
  queuedAt: z.string(),
  idempotencyKey: z.string(),
  credential: z.string(),
  ownerId: z.string().nullable(),
  connectionId: z.string().nullable(),
  format: z.literal(WORK_REPORT_FORMAT),
  body: z.unknown(),
  cwd: z.string(),
  clientVersion: z.string().nullable(),
  sourceMetadata: sourceMetadataSchema.nullable(),
}).strict()

export type QueuedWorkReportRecord = z.infer<typeof storedQueueItemSchema> & Readonly<{ body: WorkReportBody }>

export type WorkReportQueueInput = Readonly<{
  credential: string
  body: WorkReportBody
  format: typeof WORK_REPORT_FORMAT
  cwd: string
  clientVersion: string | null
  idempotencyKey: string
  queuedAt: Date
  ownerId: string | null
  connectionId: string | null
  sourceMetadata: WorkReportSourceMetadata | null
}>

export type QueuedWorkReportView = Readonly<{
  id: string
  status: QueuedWorkReportStatus
  revision: number
  queuedAt: string
  idempotencyKey: string
  ownerId: string | null
  connectionId: string | null
  client: string | null
  device: string | null
  repositoryRoot: string | null
  workspaceRoot: string | null
  worktree: string | null
  branch: string | null
  commit: string | null
  summary: string
  workKinds: readonly string[]
  completion: string
}>

export class WorkReportQueueError extends Error {
  readonly name = 'WorkReportQueueError'
  constructor(
    readonly code: 'not_found' | 'conflict' | 'unavailable' | 'corrupt',
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

export function bodyFromStored(candidate: z.infer<typeof storedQueueItemSchema>): QueuedWorkReportRecord {
  const validation = validateWorkReportBody(candidate.body)
  if (!validation.ok) throw new WorkReportQueueError('corrupt', 'The local Work Report queue item could not be verified.')
  return { ...candidate, body: validation.value }
}

export function publicView(item: QueuedWorkReportRecord): QueuedWorkReportView {
  const source = item.sourceMetadata
  return {
    id: item.id,
    status: item.status,
    revision: item.revision,
    queuedAt: item.queuedAt,
    idempotencyKey: item.idempotencyKey,
    ownerId: item.ownerId,
    connectionId: item.connectionId,
    client: source?.client ?? null,
    device: source?.device ?? null,
    repositoryRoot: source?.repositoryRoot ?? null,
    workspaceRoot: source?.workspaceRoot ?? null,
    worktree: source?.worktree ?? null,
    branch: source?.branch ?? null,
    commit: source?.commit ?? null,
    summary: item.body.summary,
    workKinds: item.body.work_kinds,
    completion: item.body.completion,
  }
}
