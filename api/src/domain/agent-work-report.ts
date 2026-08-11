import { createHash } from 'node:crypto'
import { isAbsolute, relative, resolve } from 'node:path'
import { z } from 'zod'

export const WORK_REPORT_FORMAT = 'trekie.work-report/1' as const

export const WORK_REPORT_CLIENTS = ['codex', 'claude', 'opencode', 'other'] as const
export type WorkReportClient = (typeof WORK_REPORT_CLIENTS)[number]

export const AGENT_CONNECTION_STATUSES = [
  'active',
  'disabled',
  'revoked',
  'expired',
] as const
export type AgentConnectionStatus = (typeof AGENT_CONNECTION_STATUSES)[number]

export const AGENT_CREDENTIAL_LIFETIMES = [
  'one_hour',
  'one_day',
  'seven_days',
  'thirty_days',
] as const
export type AgentCredentialLifetime = (typeof AGENT_CREDENTIAL_LIFETIMES)[number]

export const AGENT_CREDENTIAL_LIFETIME_MS: Record<AgentCredentialLifetime, number> = {
  one_hour: 60 * 60 * 1000,
  one_day: 24 * 60 * 60 * 1000,
  seven_days: 7 * 24 * 60 * 60 * 1000,
  thirty_days: 30 * 24 * 60 * 60 * 1000,
}

const REPORT_WORK_KINDS = [
  'implementation',
  'bug_fix',
  'design',
  'decision',
  'research',
  'investigation',
  'review',
  'refactor',
  'documentation',
  'release',
  'maintenance',
] as const

const REPORT_COMPLETIONS = [
  'completed',
  'meaningful_progress',
  'blocked',
  'interrupted',
  'no_change',
] as const

const REPORT_CHANGE_KINDS = [
  'behavior',
  'interface',
  'data',
  'configuration',
  'documentation',
  'dependency',
  'performance',
  'security',
  'other',
] as const

const REPORT_VERIFICATION_METHODS = [
  'test',
  'build',
  'typecheck',
  'lint',
  'manual',
  'review',
  'benchmark',
  'other',
] as const

const REPORT_VERIFICATION_RESULTS = ['passed', 'failed', 'partial', 'not_run'] as const
const REPORT_FUTURE_ITEM_KINDS = [
  'todo',
  'expectation',
  'risk',
  'opportunity',
  'technical_debt',
  'investigation',
] as const
const REPORT_URGENCY = ['now', 'next', 'soon', 'later', 'unspecified'] as const
const REPORT_ESTIMATED_EFFORT = ['minutes', 'hours', 'days', 'weeks', 'unknown'] as const
const REPORT_CONFIDENCE = ['low', 'medium', 'high'] as const

const boundedText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => value.trim().length > 0, 'must not be blank')

const referencesSchema = z
  .array(boundedText(1000))
  .max(30)
  .refine((values) => new Set(values).size === values.length, 'must not contain duplicates')

const changeSchema = z
  .object({
    summary: boundedText(2000),
    kind: z.enum(REPORT_CHANGE_KINDS),
    affected_refs: referencesSchema,
    user_visible_effect: boundedText(2000).optional(),
  })
  .strict()

const decisionSchema = z
  .object({
    statement: boundedText(2000),
    rationale: boundedText(4000),
    alternatives: z.array(boundedText(1000)).max(20),
    consequences: boundedText(4000),
    reversal_conditions: boundedText(2000).optional(),
  })
  .strict()

const verificationSchema = z
  .object({
    method: z.enum(REPORT_VERIFICATION_METHODS),
    result: z.enum(REPORT_VERIFICATION_RESULTS),
    command: boundedText(2000).optional(),
    summary: boundedText(2000),
    evidence_refs: referencesSchema.optional(),
  })
  .strict()

const blockerSchema = z
  .object({
    summary: boundedText(2000),
    kind: z.enum([
      'dependency',
      'missing_information',
      'technical',
      'decision',
      'access',
      'environment',
      'other',
    ] as const),
    impact: boundedText(2000),
    evidence_refs: referencesSchema.optional(),
  })
  .strict()

const openQuestionSchema = z
  .object({
    question: boundedText(2000),
    why_it_matters: boundedText(2000),
    evidence_refs: referencesSchema.optional(),
  })
  .strict()

const artifactSchema = z
  .object({
    title: boundedText(500),
    type: boundedText(100),
    reference: boundedText(1000),
    summary: boundedText(2000),
    checksum_or_version: boundedText(500).optional(),
  })
  .strict()

const futureItemSchema = z
  .object({
    kind: z.enum(REPORT_FUTURE_ITEM_KINDS),
    title: boundedText(500),
    description: boundedText(4000),
    agent_priority: z.number().int().min(1).max(5),
    priority_rationale: boundedText(2000),
    expected_value: boundedText(2000),
    consequence_if_ignored: boundedText(2000),
    urgency: z.enum(REPORT_URGENCY),
    estimated_effort: z.enum(REPORT_ESTIMATED_EFFORT),
    confidence: z.enum(REPORT_CONFIDENCE),
    dependencies: referencesSchema.optional(),
    affected_refs: referencesSchema.optional(),
  })
  .strict()

/** The only model-filled input accepted by `trekie_submit_work_report`. */
export const workReportBodySchema = z
  .object({
    summary: boundedText(2000),
    work_kinds: z
      .array(z.enum(REPORT_WORK_KINDS))
      .min(1)
      .max(5)
      .refine((values) => new Set(values).size === values.length, 'must not contain duplicates'),
    completion: z.enum(REPORT_COMPLETIONS),
    changes: z.array(changeSchema).max(50).optional(),
    decisions: z.array(decisionSchema).max(20).optional(),
    verification: z.array(verificationSchema).max(50).optional(),
    blockers: z.array(blockerSchema).max(20).optional(),
    open_questions: z.array(openQuestionSchema).max(20).optional(),
    artifacts: z.array(artifactSchema).max(20).optional(),
    future_items: z.array(futureItemSchema).max(30).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const substantiveSections = [
      ['changes', value.changes],
      ['decisions', value.decisions],
      ['verification', value.verification],
      ['blockers', value.blockers],
      ['open_questions', value.open_questions],
      ['artifacts', value.artifacts],
      ['future_items', value.future_items],
    ] as const
    if (!substantiveSections.some(([, section]) => section && section.length > 0)) {
      context.addIssue({
        code: 'custom',
        path: [],
        message: 'include at least one substantive section such as changes or verification',
      })
    }
  })

export type WorkReportBody = z.infer<typeof workReportBodySchema>

/** Server/bridge metadata that is never accepted from the model-filled body. */
export type WorkReportSourceMetadata = Readonly<{
  format: typeof WORK_REPORT_FORMAT
  connectionId: string
  ownerId: string
  client: WorkReportClient
  device: string
  repository: string
  workspace: string
  repositoryRoot: string
  workspaceRoot: string
  worktree: string
  branch: string | null
  commit: string | null
  clientVersion: string | null
  bridgeVersion: string
  version: string
  timestamp: string
  idempotencyKey: string
}>

export const workReportReceiptSchema = z
  .object({
    accepted: z.literal(true),
    report_id: boundedText(200),
    duplicate: z.boolean(),
  })
  .strict()

export type WorkReportReceipt = z.infer<typeof workReportReceiptSchema>

export type WorkReportValidationFailure = Readonly<{
  ok: false
  message: string
  category?: 'schema' | 'credential' | 'path' | 'prompt' | 'source'
  field?: string
}>

export type WorkReportValidationResult =
  | Readonly<{ ok: true; value: WorkReportBody }>
  | WorkReportValidationFailure

function issuePath(issue: z.core.$ZodIssue): string {
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.join(', ')
  }
  return issue.path.length > 0 ? issue.path.join('.') : 'report'
}

function issueMessage(issue: z.core.$ZodIssue): string {
  if (issue.code === 'invalid_type' && 'input' in issue && issue.input === undefined) return 'is required'
  if (issue.code === 'unrecognized_keys') return 'is not supported'
  return issue.message
}

function validateReference(value: string): WorkReportValidationFailure | null {
  if (value.includes('\u0000')) {
    return { ok: false, category: 'path', field: 'reference', message: 'contains a prohibited path.' }
  }
  if (isAbsolute(value) || /^\\\\/.test(value) || /^[A-Za-z]:[\\/]/.test(value)) {
    return { ok: false, category: 'path', field: 'reference', message: 'must be relative to the paired repository root.' }
  }
  if (value.split(/[\\/]/).includes('..')) {
    return { ok: false, category: 'path', field: 'reference', message: 'must stay within the paired repository root.' }
  }
  if (/^[A-Za-z][A-Za-z\d+.-]*:\/\//.test(value)) {
    try {
      const url = new URL(value)
      if (!['http:', 'https:'].includes(url.protocol)) {
        return { ok: false, category: 'path', field: 'reference', message: 'uses an unsupported URL scheme.' }
      }
      if (url.username || url.password) {
        return { ok: false, category: 'credential', field: 'reference', message: 'contains URL credentials.' }
      }
    } catch {
      return { ok: false, category: 'path', field: 'reference', message: 'contains an invalid URL.' }
    }
  }
  return null
}

function scanText(value: string, field: string): WorkReportValidationFailure | null {
  if (
    /(?:api[_-]?key|access[_-]?token|auth(?:entication)?[_-]?token|client[_-]?secret|password|private[_-]?key)\s*[:=]\s*["']?[^\s"']{6,}/i.test(
      value,
    ) ||
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(value) ||
    /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/i.test(value) ||
    /\b(?:sk|pk)_[A-Za-z0-9]{16,}\b/.test(value)
  ) {
    return { ok: false, category: 'credential', field, message: 'contains a credential-like value.' }
  }
  const transcriptMarkers = value.match(/(?:^|\n)\s*(?:system|assistant|user)\s*:/gi)
  if (transcriptMarkers && transcriptMarkers.length >= 2) {
    return { ok: false, category: 'prompt', field, message: 'contains a raw prompt transcript.' }
  }
  if (/\b(?:hidden reasoning|chain of thought|private chain of thought)\b/i.test(value)) {
    return { ok: false, category: 'prompt', field, message: 'contains hidden reasoning.' }
  }
  if (value.includes('```') || (value.split('\n').length > 30 && /\b(?:import|export|function|const)\b/.test(value))) {
    return { ok: false, category: 'source', field, message: 'contains a source blob rather than a report summary.' }
  }
  return null
}

function scanReportValue(value: unknown, field = 'report'): WorkReportValidationFailure | null {
  if (typeof value === 'string') return scanText(value, field)
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const result = scanReportValue(item, `${field}[${index}]`)
      if (result) return result
    }
    return null
  }
  if (!value || typeof value !== 'object') return null
  for (const [key, child] of Object.entries(value)) {
    const childField = field === 'report' ? key : `${field}.${key}`
    if (key === 'affected_refs' || key === 'evidence_refs' || key === 'dependencies') {
      if (Array.isArray(child)) {
        for (const reference of child) {
          if (typeof reference !== 'string') continue
          const result = validateReference(reference)
          if (result) return { ...result, field: childField }
        }
      }
    }
    if (key === 'reference' && typeof child === 'string') {
      const result = validateReference(child)
      if (result) return { ...result, field: childField }
    }
    const result = scanReportValue(child, childField)
    if (result) return result
  }
  return null
}

export function validateWorkReportBody(input: unknown): WorkReportValidationResult {
  const parsed = workReportBodySchema.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issuePath(issue)
    return {
      ok: false,
      category: 'schema',
      field,
      message: `Work Report v1 field ${field} ${issueMessage(issue)}.`,
    }
  }
  const prohibited = scanReportValue(parsed.data)
  if (prohibited) return prohibited
  return { ok: true, value: parsed.data }
}

export type AgentPairingInput = Readonly<{
  client: string
  device: string
  allowedRoots: readonly string[]
  lifetime: string
}>

export function validateAgentPairing(
  input: AgentPairingInput,
): Readonly<{ ok: true } | { ok: false; field: string; message: string }> {
  if (!(WORK_REPORT_CLIENTS as readonly string[]).includes(input.client)) {
    return { ok: false, field: 'client', message: 'Choose a supported coding-agent client.' }
  }
  if (!input.device.trim() || input.device.length > 200) {
    return { ok: false, field: 'device', message: 'Name the paired device.' }
  }
  if (!(AGENT_CREDENTIAL_LIFETIMES as readonly string[]).includes(input.lifetime)) {
    return { ok: false, field: 'lifetime', message: 'Choose a supported credential lifetime.' }
  }
  if (input.allowedRoots.length < 1 || input.allowedRoots.length > 10) {
    return { ok: false, field: 'allowedRoots', message: 'Add one to ten explicit repository roots.' }
  }
  for (const root of input.allowedRoots) {
    const normalized = root.trim()
    if (!normalized || normalized === '*' || normalized.includes('*')) {
      return { ok: false, field: 'allowedRoots', message: 'Repository roots cannot use wildcard grants.' }
    }
    if (!isAbsolute(normalized) || resolve(normalized) === resolve('/')) {
      return { ok: false, field: 'allowedRoots', message: 'Use explicit absolute repository roots, not the filesystem root.' }
    }
  }
  return { ok: true }
}

export function isPathWithinAllowedRoot(root: string, candidate: string): boolean {
  const rootPath = resolve(root)
  const candidatePath = resolve(candidate)
  const distance = relative(rootPath, candidatePath)
  return distance === '' || (!distance.startsWith('..') && !isAbsolute(distance))
}

export function deriveWorkReportIdempotencyKey(input: Readonly<{
  connectionId: string
  repositoryRoot: string
  commit: string | null
  body: WorkReportBody
}>): string {
  const digest = createHash('sha256')
    .update(
      JSON.stringify({
        connection: input.connectionId,
        repository: resolve(input.repositoryRoot),
        commit: input.commit,
        body: input.body,
      }),
    )
    .digest('hex')
  return `bridge-${digest}`
}
