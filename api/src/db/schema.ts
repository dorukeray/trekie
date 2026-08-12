import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import type { ManualPlanSnapshot } from '../domain/calendar-plan.ts'
import type { ImportProvenance } from '../domain/import.ts'
import type { OnboardingAnswers } from '../domain/onboarding.ts'
import type { ExplainablePlanRecommendation } from '../domain/plan-explainability.ts'
import type { AiAffectedObject } from '../domain/ai-activity.ts'
import type { SharedCommitmentState } from '../domain/shared-commitments.ts'
import type {
  WorkReportBody,
  WorkReportSourceMetadata,
} from '../domain/agent-work-report.ts'

/**
 * Shared vocabulary from M06 §5.1. Every Trekie object carries visibility and
 * origin, so these enums are reused by every table added in later tickets.
 */
export const visibilityEnum = pgEnum('visibility', ['private', 'shared'])
export const originEnum = pgEnum('origin', [
  'user',
  'import',
  'integration',
  'ai_draft',
])

/** Ticket 28: plain-language AI permission scopes. */
export const aiScopeEnum = pgEnum('ai_scope', [
  'planning',
  'inbox',
  'knowledge',
  'focus',
  'reviews',
])

/** M06 §5.2 AI proposal lifecycle, retained as inspectable history. */
export const aiProposalStatusEnum = pgEnum('ai_proposal_status', [
  'draft',
  'presented',
  'accepted',
  'rejected',
  'expired',
  'reversed',
])

export const aiAuditEventTypeEnum = pgEnum('ai_audit_event_type', [
  'automated_use',
  'proposal_presented',
  'proposal_accepted',
  'proposal_rejected',
  'proposal_expired',
  'proposal_reversed',
  'permission_changed',
])

/** Capture lifecycle from M06 §5.2. Ticket 01 only ever creates `inbox`. */
export const captureStatusEnum = pgEnum('capture_status', [
  'inbox',
  'processing',
  'routed',
  'archived',
  'deleted',
])

/** Capture type from M06 §5.2. Ticket 14 adds shared content. */
export const captureTypeEnum = pgEnum('capture_type', [
  'text',
  'voice',
  'link',
  'image',
  'file',
  'shared',
])

/** Honest extraction state: original media is never replaced by guesses. */
export const captureExtractionStatusEnum = pgEnum('capture_extraction_status', [
  'not_attempted',
  'available',
  'failed',
  'unavailable',
])

/** Ticket 41: the private, owner-scoped replay ledger for local-first work. */
export const continuityEntityEnum = pgEnum('continuity_entity', [
  'capture',
  'note',
  'focus_session',
  'session_close',
])

export const continuityMutationStatusEnum = pgEnum('continuity_mutation_status', [
  'pending',
  'synchronized',
  'duplicate',
  'stale',
  'conflict',
  'failed',
])

export const continuityConflictStatusEnum = pgEnum('continuity_conflict_status', [
  'open',
  'resolved',
])

export const continuityConflictResolutionEnum = pgEnum(
  'continuity_conflict_resolution',
  ['keep_server', 'apply_local'],
)

/** Project lifecycle from M06 §5.3 and the Constitution §8.3. */
export const projectStatusEnum = pgEnum('project_status', [
  'planned',
  'active',
  'waiting',
  'blocked',
  'paused',
  'completed',
  'abandoned',
])

/** Shared-Project membership lifecycle (M06 §5.1; Ticket 31). */
export const projectMembershipStatusEnum = pgEnum('project_membership_status', [
  'invited',
  'active',
  'removed',
])

export const projectMembershipRoleEnum = pgEnum('project_membership_role', [
  'owner',
  'member',
])

/** Shared consequential Task planning changes (Ticket 32). */
export const sharedCommitmentKindEnum = pgEnum('shared_commitment_kind', [
  'assignment',
  'commitment',
  'deadline',
  'priority',
  'protected',
])

export const sharedCommitmentProposalStatusEnum = pgEnum(
  'shared_commitment_proposal_status',
  ['proposed', 'approved', 'rejected', 'withdrawn', 'conflict'],
)

export const sharedCommitmentConflictResolutionEnum = pgEnum(
  'shared_commitment_conflict_resolution',
  ['keep_current', 'apply_proposed'],
)

export const sharedCommitmentAuditEventTypeEnum = pgEnum(
  'shared_commitment_audit_event_type',
  [
    'proposal_created',
    'proposal_approved',
    'proposal_rejected',
    'proposal_withdrawn',
    'proposal_conflict',
    'conflict_resolved_current',
    'conflict_resolved_proposed',
  ],
)

/** Ticket 33: local coding-agent connection identity and lifecycle. */
export const agentClientEnum = pgEnum('agent_client', [
  'codex',
  'claude',
  'opencode',
  'other',
])

export const agentConnectionStatusEnum = pgEnum('agent_connection_status', [
  'active',
  'disabled',
  'revoked',
  'expired',
])

export const workReportStatusEnum = pgEnum('work_report_status', [
  'accepted',
  'pending_interpretation',
  'interpreted',
  'archived',
])

export const agentAuditEventTypeEnum = pgEnum('agent_audit_event_type', [
  'pairing_created',
  'receipt_accepted',
  'receipt_duplicate',
  'submission_denied',
  'connection_disabled',
  'connection_enabled',
  'connection_revoked',
  'connection_expired',
  'correlation_created',
  'interpretation_created',
  'low_risk_applied',
  'proposal_created',
  'future_item_resolved',
  'automation_rule_changed',
  'unmatched_recovered',
  'queue_cancelled',
  'interpretation_failed',
])

export const agentAutomationRuleEnum = pgEnum('agent_automation_rule', [
  'append_activity',
  'update_last_progress',
  'link_evidence',
  'create_draft',
])

export const agentCorrelationKindEnum = pgEnum('agent_correlation_kind', [
  'matched',
  'candidates',
  'unmatched',
])

export const agentInterpretationKindEnum = pgEnum('agent_interpretation_kind', [
  'pending',
  'unmatched',
  'applied',
  'proposed',
  'draft',
  'preserved',
])

export const agentDraftStatusEnum = pgEnum('agent_draft_status', [
  'draft',
  'discarded',
])

export const agentFutureItemKindEnum = pgEnum('agent_future_item_kind', [
  'todo',
  'expectation',
  'risk',
  'opportunity',
  'technical_debt',
  'investigation',
])

export const agentFutureItemUrgencyEnum = pgEnum('agent_future_item_urgency', [
  'now',
  'next',
  'soon',
  'later',
  'unspecified',
])

export const agentFutureItemEffortEnum = pgEnum('agent_future_item_effort', [
  'minutes',
  'hours',
  'days',
  'weeks',
  'unknown',
])

export const agentFutureItemConfidenceEnum = pgEnum('agent_future_item_confidence', [
  'low',
  'medium',
  'high',
])

export const agentFutureItemStatusEnum = pgEnum('agent_future_item_status', [
  'reported',
  'correlated',
  'proposed',
  'accepted',
  'dismissed',
])

export const agentFutureItemResolutionEnum = pgEnum('agent_future_item_resolution', [
  'none',
  'ignored_duplicate',
  'ignored_irrelevant',
  'draft',
  'notification',
  'proposal',
  'proposal_rejected',
  'proposal_accepted',
  'proposal_reversed',
])

/** Persistent responsibility/domain lifecycle from Constitution §8.1. */
export const areaStatusEnum = pgEnum('area_status', ['active', 'archived'])

/** Goal lifecycle from M06 §5.2. Areas do not have a completion state. */
export const goalStatusEnum = pgEnum('goal_status', [
  'active',
  'achieved',
  'paused',
  'abandoned',
])

/** The user's explicit definition-of-done check recorded at completion. */
export const projectCompletionCheckEnum = pgEnum('project_completion_check', [
  'yes',
  'partially',
])

/** Artifact lifecycle from M06 §5.2. */
export const artifactStatusEnum = pgEnum('artifact_status', [
  'draft',
  'complete',
  'published',
  'archived',
])

/** Next-action lifecycle from M06 §5.1: a Project has at most one current one. */
export const nextActionValidityEnum = pgEnum('next_action_validity', [
  'valid',
  'invalidated',
  'completed',
])

/** Declared capacity from M12 §11.2. Recovery is a later ticket. */
export const planCapacityEnum = pgEnum('plan_capacity', [
  'high',
  'normal',
  'reduced',
])

/** Plan lifecycle from M06 §5.2. Only proposed → accepted exists in Ticket 03. */
export const planStatusEnum = pgEnum('plan_status', [
  'proposed',
  'accepted',
  'superseded',
  'closed',
])

/** Ticket 30 notification contract (M06 §5.2; M17 NOTIFY-01..04). */
export const notificationTypeEnum = pgEnum('notification_type', [
  'fixed_event',
  'required_departure',
  'plan_conflict',
  'impossible_plan',
  'low_priority',
  'agent_future_item',
])

export const notificationPriorityEnum = pgEnum('notification_priority', [
  'consequential',
  'low',
])

export const notificationStatusEnum = pgEnum('notification_status', [
  'scheduled',
  'delivered',
  'acted',
  'dismissed',
  'expired',
])

export const notificationDeliveryModeEnum = pgEnum('notification_delivery_mode', [
  'contextual',
  'batched',
])

export const notificationActionTypeEnum = pgEnum('notification_action_type', [
  'open_today',
  'review_conflict',
  'rebuild_today',
  'open_agent_inbox',
])

export const notificationEventTypeEnum = pgEnum('notification_event_type', [
  'scheduled',
  'delivered',
  'suppressed',
  'acted',
  'dismissed',
  'expired',
])

/** Daily Review lifecycle. A review is private and resumable until closed. */
export const dailyReviewStatusEnum = pgEnum('daily_review_status', [
  'in_progress',
  'closed',
])

export const dailyReviewStepEnum = pgEnum('daily_review_step', [
  'summary',
  'open_loops',
  'tomorrow',
  'complete',
])

export const dailyReviewMainOutcomeDispositionEnum = pgEnum(
  'daily_review_main_outcome_disposition',
  ['preserve', 'move', 'drop', 'none'],
)

export const dailyReviewLoopDispositionEnum = pgEnum(
  'daily_review_loop_disposition',
  ['resolve', 'carry_forward'],
)

/** Weekly Review lifecycle. A review is private and resumable until committed. */
export const weeklyReviewStatusEnum = pgEnum('weekly_review_status', [
  'in_progress',
  'committed',
])

export const weeklyReviewStepEnum = pgEnum('weekly_review_step', [
  'process',
  'understand',
  'decide',
  'plan',
  'improve',
  'complete',
])

export const weeklyReviewProcessDecisionEnum = pgEnum(
  'weekly_review_process_decision',
  ['resolve', 'defer'],
)

export const weeklyReviewCommitmentDispositionEnum = pgEnum(
  'weekly_review_commitment_disposition',
  ['active', 'paused', 'dropped', 'waiting', 'blocked', 'at_risk'],
)

/** Project Review lifecycle: a saved review stays resumable until finalized. */
export const projectReviewStatusEnum = pgEnum('project_review_status', [
  'in_progress',
  'completed',
])

export const projectReviewDecisionEnum = pgEnum('project_review_decision', [
  'continue',
  'pause',
  'end',
])

export const projectReviewTriggerEnum = pgEnum('project_review_trigger', [
  'scope',
  'assumptions',
  'deadline',
  'health',
  'decision',
  'next_action',
])

export const projectReviewEndOutcomeEnum = pgEnum('project_review_end_outcome', [
  'completed',
  'abandoned',
])

/** Evidence-bearing Progress event vocabulary (M14 §13.4; Ticket 23). */
export const progressEventTypeEnum = pgEnum('progress_event_type', [
  'meaningful_focus',
  'project_advancement',
  'project_completion',
  'return_after_disruption',
  'scope_reduction',
  'decision',
  'artifact',
  'review',
  'recovery_progress',
])

export const skillStatusEnum = pgEnum('skill_status', ['active', 'archived'])

/** Commercial lifecycle for the one complete individual plan (M11 §10.1). */
export const commercialEntitlementStatusEnum = pgEnum(
  'commercial_entitlement_status',
  ['trial_active', 'trial_expired', 'subscription_active', 'subscription_cancelled'],
)
export const commercialPlanIntervalEnum = pgEnum('commercial_plan_interval', [
  'monthly',
  'annual',
])
export const checkoutStatusEnum = pgEnum('checkout_status', [
  'created',
  'failed',
  'succeeded',
  'cancelled',
])

/** Durable export job state (Ticket 29). */
export const dataExportStatusEnum = pgEnum('data_export_status', [
  'running',
  'completed',
  'failed',
])

/** Content/account deletion scope is explicit in durable history. */
export const dataDeletionScopeEnum = pgEnum('data_deletion_scope', [
  'content',
  'account',
])
export const dataDeletionStatusEnum = pgEnum('data_deletion_status', [
  'pending',
  'cancelled',
  'completed',
  'failed',
])
export const dataDeletionActionEnum = pgEnum('data_deletion_action', [
  'content_soft_deleted',
  'content_restored',
  'content_permanently_deleted',
  'account_deletion_requested',
  'account_deletion_cancelled',
  'account_deletion_completed',
  'account_deletion_failed',
  'shared_history_retained',
])

export type DailyReviewTomorrowProposal = {
  outcome: string
  firstTask: string
  capacity: 'high' | 'normal' | 'reduced'
  fixedCommitments: string
}

export type WeeklyReviewPlan = {
  mainDirection: string
  capacity: 'high' | 'normal' | 'reduced'
  fixedConstraints: string
  protectedCommitments: string
  administration: string
  nextWorkdayFirstTask: string
}

export type WeeklyReviewExperiment = {
  title: string
  hypothesis: string
  measure: string
}

export type AiProposalAffectedObject = AiAffectedObject

/**
 * Better Auth tables (generated by `bunx @better-auth/cli generate` into
 * `./auth-schema.ts` — do not edit by hand). Accounts and sessions replace the
 * hand-rolled `users`/`sessions` tables removed in migration 0002.
 */
import { account, session, user, verification } from './auth-schema.ts'
export { account, session, user, verification }

export type CaptureAttachmentMetadata = {
  kind: 'voice' | 'link' | 'image' | 'file' | 'shared'
  name: string
  mediaType: string
  size: number
  reference: string
  dataUrl?: string
}

/** A durable attempt to bring existing work into ordinary Capture governance. */
export const importRunStatusEnum = pgEnum('import_run_status', [
  'processing',
  'completed',
  'partial',
  'failed',
])

export const importItemStatusEnum = pgEnum('import_item_status', [
  'imported',
  'failed',
])

export const importRuns = pgTable(
  'import_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('import'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    source: text('source').notNull(),
    format: text('format').notNull(),
    status: importRunStatusEnum('status').notNull().default('processing'),
    totalItems: integer('total_items').notNull(),
    importedItems: integer('imported_items').notNull().default(0),
    failedItems: integer('failed_items').notNull().default(0),
    error: text('error'),
  },
  (table) => [index('import_runs_owner_idx').on(table.ownerId)],
)

/** Note lifecycle from M06 §5.2 (Ticket 11). */
export const noteStatusEnum = pgEnum('note_status', [
  'draft',
  'active',
  'archived',
])

/** Source-integrity classification from M13 §12.2 (Ticket 15). */
export const noteSourceIntegrityEnum = pgEnum('note_source_integrity', [
  'direct_quotation',
  'source_summary',
  'user_interpretation',
  'user_claim',
  'ai_generated',
])

/** Topic lifecycle from M06 §5.2. Topics are knowledge, not executable work. */
export const topicStatusEnum = pgEnum('topic_status', ['active', 'archived'])

export type NoteContentBlockMetadata = {
  id: string
  text: string
  integrity:
    | 'direct_quotation'
    | 'source_summary'
    | 'user_interpretation'
    | 'user_claim'
    | 'ai_generated'
    | null
  sourceRecordId: string | null
}

export const captures = pgTable('captures', {
  id: uuid('id').primaryKey().defaultRandom(),
  /**
   * The owning user (Better Auth `user` table). Ownership always comes from
   * the session, never from client-supplied data.
   */
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),

  // --- M06 §5.1 universal object fields ---
  visibility: visibilityEnum('visibility').notNull().default('private'),
  /**
   * Null until an object is explicitly promoted into a shared Project. No
   * foreign key yet because Projects arrive in Ticket 02.
   */
  sharedProjectId: uuid('shared_project_id'),
  origin: originEnum('origin').notNull().default('user'),
  /** Bumped on every consequential edit; the seam RESILIENCE-03 will build on. */
  revision: integer('revision').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  /** Soft deletion; M09 §7.3 requires 30-day recoverability. */
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  archivedAt: timestamp('archived_at', { withTimezone: true }),

  // --- Capture-specific fields (M06 §5.2) ---
  /** The raw thought, preserved verbatim. Never rewritten by classification. */
  content: text('content').notNull(),
  captureType: captureTypeEnum('capture_type').notNull().default('text'),
  /** Provenance: which surface the thought entered through. */
  source: text('source').notNull(),
  /** Original media/reference metadata, retained without invented extraction. */
  attachment: jsonb('attachment').$type<CaptureAttachmentMetadata>(),
  /** Import source, item position, original content, and available timestamps. */
  importProvenance: jsonb('import_provenance').$type<ImportProvenance>(),
  extractionStatus: captureExtractionStatusEnum('extraction_status')
    .notNull()
    .default('not_attempted'),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
  status: captureStatusEnum('status').notNull().default('inbox'),
  /** Set when the Capture is routed into a Project. Plain column, not an FK:
   * the provenance FK lives on projects.captureId, and a mutual FK between
   * the two tables would make drizzle's column types circular. */
  routedToProjectId: uuid('routed_to_project_id'),
})

/**
 * Durable server-side record of a browser mutation. The browser owns the
 * offline queue; this ledger owns replay identity and the result of every
 * accepted, rejected, or conflicting replay. It is private by construction.
 */
export const continuityMutations = pgTable(
  'continuity_mutations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    idempotencyKey: text('idempotency_key').notNull(),
    entityType: continuityEntityEnum('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    operation: text('operation').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: continuityMutationStatusEnum('status').notNull().default('pending'),
    serverRevision: integer('server_revision'),
    failureMessage: text('failure_message'),
    appliedAt: timestamp('applied_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('continuity_mutations_owner_idempotency_unique').on(
      table.ownerId,
      table.idempotencyKey,
    ),
    index('continuity_mutations_owner_status_idx').on(table.ownerId, table.status),
    index('continuity_mutations_entity_idx').on(
      table.ownerId,
      table.entityType,
      table.entityId,
    ),
  ],
)

/**
 * Both versions of a stale or conflicting consequential edit. Resolution is
 * explicit and auditable; neither side is discarded when the conflict opens.
 */
export const continuityConflicts = pgTable(
  'continuity_conflicts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    mutationId: uuid('mutation_id')
      .notNull()
      .references(() => continuityMutations.id, { onDelete: 'cascade' }),
    entityType: continuityEntityEnum('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    scope: text('scope').notNull(),
    baseRevision: integer('base_revision').notNull(),
    serverRevision: integer('server_revision').notNull(),
    serverUpdatedAt: timestamp('server_updated_at', { withTimezone: true })
      .notNull(),
    localVersion: jsonb('local_version')
      .$type<Record<string, unknown>>()
      .notNull(),
    serverVersion: jsonb('server_version')
      .$type<Record<string, unknown>>()
      .notNull(),
    status: continuityConflictStatusEnum('status').notNull().default('open'),
    resolution: continuityConflictResolutionEnum('resolution'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('continuity_conflicts_owner_status_idx').on(table.ownerId, table.status),
    index('continuity_conflicts_mutation_idx').on(table.mutationId),
    index('continuity_conflicts_entity_idx').on(
      table.ownerId,
      table.entityType,
      table.entityId,
    ),
  ],
)

export const importRunItems = pgTable(
  'import_run_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    runId: uuid('run_id')
      .notNull()
      .references(() => importRuns.id, { onDelete: 'cascade' }),
    itemIndex: integer('item_index').notNull(),
    rawPayload: jsonb('raw_payload').$type<Record<string, unknown>>().notNull(),
    status: importItemStatusEnum('status').notNull(),
    error: text('error'),
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('import_run_items_run_idx').on(table.runId, table.itemIndex),
    index('import_run_items_owner_idx').on(table.ownerId),
  ],
)

/** Inbox destination vocabulary (M04 §3.2 step 6; Ticket 13). */
export const suggestionDestinationEnum = pgEnum('suggestion_destination', [
  'task',
  'note',
  'idea',
  'question',
  'source',
  'decision',
  'project',
])

/** Suggestion lifecycle (Ticket 13; M06 §5.2 AI proposal lifecycle). */
export const suggestionStatusEnum = pgEnum('suggestion_status', [
  'pending',
  'accepted',
  'rejected',
])

/**
 * One AI classification suggestion for one Capture (Ticket 13). The record is
 * deliberately SEPARATE from the Capture: the original content is never
 * rewritten by classification (INBOX-01). The suggestion carries the full
 * M07 §6.2 proposal contract — recommendation, reason, evidence, effect,
 * reversal — and the editable per-destination payload. It is applied only
 * when the user explicitly confirms the destination (US-34); the status then
 * records what happened to the suggestion.
 */
export const captureSuggestions = pgTable(
  'capture_suggestions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    /** The suggestion is an AI draft; only the user's confirm creates work. */
    origin: originEnum('origin').notNull().default('ai_draft'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Suggestion fields (Ticket 13) ---
    captureId: uuid('capture_id')
      .notNull()
      .references(() => captures.id, { onDelete: 'cascade' }),
    destinationType: suggestionDestinationEnum('destination_type').notNull(),
    /** The editable per-destination payload, e.g. Task action + definition. */
    payload: jsonb('payload').$type<Record<string, string>>().notNull(),
    /** M07 §6.2: the exact proposed change. */
    recommendation: text('recommendation').notNull(),
    /** M07 §6.2: why Trekie recommends it now. */
    reason: text('reason').notNull(),
    /** M07 §6.2: the user data or constraint supporting it. */
    evidence: text('evidence').notNull(),
    /** M07 §6.2: what will move, change, or become unavailable. */
    effect: text('effect').notNull(),
    /** M07 §6.2: how the user can undo the accepted change. */
    reversal: text('reversal').notNull(),
    status: suggestionStatusEnum('status').notNull().default('pending'),
    /** Suggestions stay editable until accepted (M07 §6.3). */
    editable: integer('editable').notNull().default(1),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (table) => [
    index('capture_suggestions_capture_idx').on(table.captureId),
    index('capture_suggestions_owner_idx').on(table.ownerId),
  ],
)

/**
 * The owner-scoped, inspectable proposal ledger (Ticket 28). Feature tables
 * remain the source of operational state; this record preserves the proposal
 * contract and outcome even when a pending operational draft is discarded.
 */
export const aiProposals = pgTable(
  'ai_proposals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('ai_draft'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    scope: aiScopeEnum('scope').notNull(),
    actionType: text('action_type').notNull(),
    status: aiProposalStatusEnum('status').notNull().default('draft'),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    /** Revision of the affected consequential object when accepted. */
    targetRevision: integer('target_revision'),
    targetLabel: text('target_label').notNull(),
    affectedObjects: jsonb('affected_objects')
      .$type<AiProposalAffectedObject[]>()
      .notNull()
      .default([]),
    recommendation: text('recommendation').notNull(),
    reason: text('reason').notNull(),
    evidence: text('evidence').notNull(),
    effect: text('effect').notNull(),
    reversal: text('reversal').notNull(),
    /** Provenance: an agent Report can be reviewed in Agent Inbox. */
    sourceReportId: text('source_report_id'),
    diff: jsonb('diff').$type<Record<string, unknown>>(),
    inputFingerprint: text('input_fingerprint'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    reversedAt: timestamp('reversed_at', { withTimezone: true }),
    reversalOfId: uuid('reversal_of_id'),
  },
  (table) => [
    index('ai_proposals_owner_status_idx').on(table.ownerId, table.status),
    index('ai_proposals_owner_created_idx').on(table.ownerId, table.createdAt),
    index('ai_proposals_target_idx').on(table.targetType, table.targetId),
    index('ai_proposals_source_report_idx').on(table.sourceReportId),
  ],
)

/** One row per owner and plain-language scope; absent rows mean enabled. */
export const aiPermissionScopes = pgTable(
  'ai_permission_scopes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    scope: aiScopeEnum('scope').notNull(),
    enabled: integer('enabled').notNull().default(1),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('ai_permission_scopes_owner_scope_unique').on(
      table.ownerId,
      table.scope,
    ),
    index('ai_permission_scopes_owner_idx').on(table.ownerId),
  ],
)

/** Append-only trust/audit history for automated uses and governance actions. */
export const aiAuditEvents = pgTable(
  'ai_audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    eventType: aiAuditEventTypeEnum('event_type').notNull(),
    scope: aiScopeEnum('scope'),
    proposalId: uuid('proposal_id').references(() => aiProposals.id, {
      onDelete: 'set null',
    }),
    targetType: text('target_type'),
    targetId: text('target_id'),
    summary: text('summary').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('ai_audit_events_owner_created_idx').on(table.ownerId, table.createdAt),
    index('ai_audit_events_owner_scope_idx').on(table.ownerId, table.scope),
  ],
)

/**
 * A Source record (M06 §5.2, Ticket 13): the canonical reference a capture
 * pointed at, kept as a knowledge object rather than a commitment. Ticket 15
 * adds the integrity metadata (author, publication, access, locator); this
 * slice stores the reference itself with provenance back to the Capture.
 */
export const sourceRecords = pgTable(
  'source_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Source record fields (M06 §5.2) ---
    /** The canonical source reference (URL, citation, locator). */
    reference: text('reference').notNull(),
    /** The Note this source was inspected from, when applicable. */
    noteId: uuid('note_id'),
    /** Which integrity classification this source supports. */
    integrityType: noteSourceIntegrityEnum('integrity_type'),
    author: text('author'),
    publicationDate: text('publication_date'),
    accessDate: text('access_date'),
    locator: text('locator'),
    excerpt: text('excerpt'),
    /** Provenance: the unchanged Capture this record was created from. */
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    index('source_records_owner_idx').on(table.ownerId),
    index('source_records_note_idx').on(table.noteId),
  ],
)

/**
 * A persistent responsibility or domain. Areas group Goals and Projects but
 * never become executable work or acquire a completion state.
 */
export const areas = pgTable(
  'areas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    name: text('name').notNull(),
    description: text('description'),
    status: areaStatusEnum('status').notNull().default('active'),
  },
  (table) => [
    index('areas_owner_idx').on(table.ownerId),
    index('areas_status_idx').on(table.status),
  ],
)

/** A desired outcome that can be advanced by explicit Project evidence. */
export const goals = pgTable(
  'goals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    desiredResult: text('desired_result').notNull(),
    reason: text('reason').notNull(),
    timeHorizon: text('time_horizon').notNull(),
    successCriteria: text('success_criteria').notNull(),
    status: goalStatusEnum('status').notNull().default('active'),
    areaId: uuid('area_id').references(() => areas.id, { onDelete: 'set null' }),
  },
  (table) => [
    index('goals_owner_idx').on(table.ownerId),
    index('goals_area_idx').on(table.areaId),
    index('goals_status_idx').on(table.status),
  ],
)

/**
 * A finite effort intended to produce a concrete result (Constitution §8.3).
 * Ticket 02 creates Projects from Captures; hierarchy links are explicit and
 * remain separate from executable Project work.
 */
export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Project fields (M06 §5.1; M05 §4.13) ---
    name: text('name').notNull(),
    /** Why the result matters. */
    purpose: text('purpose').notNull(),
    desiredResult: text('desired_result').notNull(),
    definitionOfDone: text('definition_of_done').notNull(),
    status: projectStatusEnum('status').notNull().default('planned'),
    /** Human reason when Blocked, Waiting, or Paused (PROJECT-03). */
    statusReason: text('status_reason'),
    /** Low-risk continuity signal; never changes Project status or priority. */
    lastProgressAt: timestamp('last_progress_at', { withTimezone: true }),
    lastProgressSummary: text('last_progress_summary'),
    /** Completion record (Ticket 12). These fields remain inspectable forever. */
    completionCheck: projectCompletionCheckEnum('completion_check'),
    completionResult: text('completion_result'),
    finalSummary: text('final_summary'),
    lessons: text('lessons'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    /** Explicit hierarchy relation; Goal and direct Area are independent. */
    goalId: uuid('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    areaId: uuid('area_id').references(() => areas.id, { onDelete: 'set null' }),
    /** Provenance: the unchanged Capture this Project was created from. */
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
    /** Provenance: a Note conversion retains its source Note backlink. */
    sourceNoteId: uuid('source_note_id'),
  },
  (table) => [
    index('projects_goal_idx').on(table.goalId),
    index('projects_area_idx').on(table.areaId),
  ],
)

/**
 * Explicit membership is the only bridge between personal workspaces and a
 * shared Project. An invitation is durable but grants no Project access until
 * the invited member accepts it. Removed memberships remain as provenance.
 */
export const projectMemberships = pgTable(
  'project_memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: projectMembershipRoleEnum('role').notNull().default('member'),
    status: projectMembershipStatusEnum('status').notNull().default('invited'),
    invitedBy: text('invited_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    invitationSource: text('invitation_source')
      .notNull()
      .default('project_owner'),
    revision: integer('revision').notNull().default(1),
    invitedAt: timestamp('invited_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    joinedAt: timestamp('joined_at', { withTimezone: true }),
    removedAt: timestamp('removed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('project_memberships_project_member_unique').on(
      table.projectId,
      table.memberId,
    ),
    index('project_memberships_project_status_idx').on(
      table.projectId,
      table.status,
    ),
    index('project_memberships_member_status_idx').on(
      table.memberId,
      table.status,
    ),
  ],
)

/**
 * A paired local coding agent. The raw credential is never stored; only its
 * hash and a short fingerprint remain for inspection and revocation.
 */
export const agentConnections = pgTable(
  'agent_connections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    client: agentClientEnum('client').notNull(),
    device: text('device').notNull(),
    allowedRepositoryRoots: jsonb('allowed_repository_roots')
      .$type<readonly string[]>()
      .notNull(),
    credentialHash: text('credential_hash').notNull(),
    credentialFingerprint: text('credential_fingerprint').notNull(),
    status: agentConnectionStatusEnum('status').notNull().default('active'),
    revision: integer('revision').notNull().default(1),
    issuedAt: timestamp('issued_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastReceiptAt: timestamp('last_receipt_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('agent_connections_owner_idx').on(table.ownerId),
    index('agent_connections_status_idx').on(table.status),
    index('agent_connections_expiry_idx').on(table.expiresAt),
    uniqueIndex('agent_connections_credential_hash_unique').on(table.credentialHash),
  ],
)

/** Immutable receipt-bearing Work Report provenance. */
export const agentWorkReports = pgTable(
  'agent_work_reports',
  {
    id: text('id').primaryKey(),
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => agentConnections.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // M06 §5.1 universal object fields.
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('integration'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    format: text('format').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    sourceMetadata: jsonb('source_metadata')
      .$type<WorkReportSourceMetadata>()
      .notNull(),
    body: jsonb('body').$type<WorkReportBody>().notNull(),
    status: workReportStatusEnum('status')
      .notNull()
      .default('pending_interpretation'),
    submittedAt: timestamp('submitted_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('agent_work_reports_connection_idempotency_unique').on(
      table.connectionId,
      table.idempotencyKey,
    ),
    index('agent_work_reports_owner_submitted_idx').on(
      table.ownerId,
      table.submittedAt,
    ),
    index('agent_work_reports_connection_submitted_idx').on(
      table.connectionId,
      table.submittedAt,
    ),
  ],
)

/** Append-only trust and security events; credentials and hidden reasoning never enter it. */
export const agentAuditEvents = pgTable(
  'agent_audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'cascade' }),
    connectionId: uuid('connection_id').references(() => agentConnections.id, {
      onDelete: 'cascade',
    }),
    reportId: text('report_id').references(() => agentWorkReports.id, {
      onDelete: 'cascade',
    }),
    eventType: agentAuditEventTypeEnum('event_type').notNull(),
    result: text('result').notNull(),
    reason: text('reason'),
    metadata: jsonb('metadata').$type<Readonly<Record<string, unknown>>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('agent_audit_owner_created_idx').on(table.ownerId, table.createdAt),
    index('agent_audit_connection_created_idx').on(table.connectionId, table.createdAt),
    index('agent_audit_report_idx').on(table.reportId),
  ],
)

/**
 * The concrete result produced by a Project (M06 §5.2; Ticket 12). An
 * Artifact is never inferred: it is created only from the completion record.
 */
export const artifacts = pgTable(
  'artifacts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Artifact fields (M06 §5.2; Ticket 12) ---
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    type: text('type').notNull(),
    completionDate: timestamp('completion_date', { withTimezone: true })
      .notNull()
      .defaultNow(),
    description: text('description'),
    version: text('version'),
    link: text('link'),
    file: text('file'),
    lessons: text('lessons'),
    status: artifactStatusEnum('status').notNull().default('complete'),
  },
  (table) => [
    uniqueIndex('artifacts_project_unique').on(table.projectId),
    index('artifacts_owner_idx').on(table.ownerId),
  ],
)

/** The Project's current next action (M06 §5.1: at most one current one). */
export const nextActions = pgTable('next_actions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  action: text('action').notNull(),
  validity: nextActionValidityEnum('validity').notNull().default('valid'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

/**
 * One day's Today plan (M06 §5.2). A proposal becomes the plan only when
 * accepted; accepting supersedes — never destroys — the prior accepted plan.
 */
export const plans = pgTable(
  'plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Soft deletion; M09 §7.3 requires 30-day recoverability. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Plan fields (M06 §5.2; M05 §4.2) ---
    /** Local calendar day this plan governs, 'YYYY-MM-DD' from the client. */
    date: text('date').notNull(),
    /** Declared capacity (M12 §11.2); no justification is ever required. */
    capacity: planCapacityEnum('capacity').notNull(),
    status: planStatusEnum('status').notNull().default('proposed'),
    /** The chosen Main outcome (M12 §11.3). */
    mainProjectId: uuid('main_project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** Snapshot of the Project's next action at proposal time (M06 §5.4). */
    currentTaskText: text('current_task_text').notNull(),
    /** explainFit lines, newline-joined (M12 §11.7). */
    reasoning: text('reasoning').notNull(),
    /** Manual calendar/routine/capacity schedule snapshot (Ticket 17). */
    schedule: jsonb('schedule').$type<ManualPlanSnapshot>(),
    /** Explainable recommendation contract and stale-input basis (Ticket 18). */
    proposal: jsonb('proposal').$type<ExplainablePlanRecommendation>(),
  },
  (table) => [index('plans_owner_date_idx').on(table.ownerId, table.date)],
)

/**
 * A private, owner-scoped notification record. The row is the current
 * inspectable lifecycle; notification_events is the append-only audit trail.
 * Plan revision is retained so a stale action can never silently target a new
 * schedule (M06 §5.1; M09 §7.4).
 */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    type: notificationTypeEnum('type').notNull(),
    priority: notificationPriorityEnum('priority').notNull(),
    status: notificationStatusEnum('status').notNull().default('scheduled'),
    title: text('title').notNull(),
    reason: text('reason').notNull(),
    sourceType: text('source_type').notNull(),
    sourceId: text('source_id').notNull(),
    sourceLabel: text('source_label').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    targetLabel: text('target_label').notNull(),
    actionType: notificationActionTypeEnum('action_type').notNull(),
    actionLabel: text('action_label').notNull(),
    actionHref: text('action_href').notNull(),
    deliveryMode: notificationDeliveryModeEnum('delivery_mode')
      .notNull()
      .default('contextual'),
    deliveryNote: text('delivery_note').notNull(),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    actedAt: timestamp('acted_at', { withTimezone: true }),
    dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
    dismissalReason: text('dismissal_reason'),
    dismissalCount: integer('dismissal_count').notNull().default(0),
    equivalentGroupKey: text('equivalent_group_key').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    batchKey: text('batch_key'),
    planId: uuid('plan_id').references(() => plans.id, { onDelete: 'set null' }),
    planRevision: integer('plan_revision').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    expiredAt: timestamp('expired_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('notifications_owner_dedupe_unique').on(
      table.ownerId,
      table.dedupeKey,
    ),
    index('notifications_owner_status_idx').on(table.ownerId, table.status),
    index('notifications_owner_scheduled_idx').on(
      table.ownerId,
      table.scheduledFor,
    ),
    index('notifications_owner_group_idx').on(
      table.ownerId,
      table.equivalentGroupKey,
    ),
    index('notifications_plan_idx').on(table.planId),
  ],
)

/** Append-only notification delivery/action history (M06 provenance). */
export const notificationEvents = pgTable(
  'notification_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    notificationId: uuid('notification_id')
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    eventType: notificationEventTypeEnum('event_type').notNull(),
    detail: text('detail').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('notification_events_owner_created_idx').on(
      table.ownerId,
      table.createdAt,
    ),
    index('notification_events_notification_idx').on(table.notificationId),
  ],
)

/** Durable first-value progress; private and never shared with Projects. */
export const onboardingStatusEnum = pgEnum('onboarding_status', [
  'in_progress',
  'deferred',
  'complete',
])

export const onboardingStepEnum = pgEnum('onboarding_step', [
  'result',
  'definition',
  'commitments',
  'direction',
  'reality',
  'import',
  'plan',
  'complete',
])

export const onboardingStates = pgTable(
  'onboarding_states',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // Onboarding is private personal context, never a shared Project record.
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    status: onboardingStatusEnum('status').notNull().default('in_progress'),
    step: onboardingStepEnum('step').notNull().default('result'),
    answers: jsonb('answers').$type<Partial<OnboardingAnswers>>().notNull().default({}),
    projectId: uuid('project_id').references(() => projects.id, {
      onDelete: 'set null',
    }),
    planId: uuid('plan_id').references(() => plans.id, {
      onDelete: 'set null',
    }),
    importRunId: uuid('import_run_id').references(() => importRuns.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    uniqueIndex('onboarding_states_owner_unique').on(table.ownerId),
    index('onboarding_states_owner_idx').on(table.ownerId),
  ],
)

/** Focus session lifecycle from M06 §5.2. Ticket 04 only ever creates `active`. */
export const focusSessionStateEnum = pgEnum('focus_session_state', [
  'preparing',
  'active',
  'paused',
  'blocked',
  'closing',
  'closed',
])

/** Session close result from M05 §4.7. Only meaningful_progress is exercised here. */
export const sessionCloseResultEnum = pgEnum('session_close_result', [
  'completed',
  'meaningful_progress',
  'blocked',
  'interrupted',
  'stopped_intentionally',
])

/** Blocker type from the ticket 05 binding list (M05 §4.5). */
export const blockerTypeEnum = pgEnum('blocker_type', [
  'dependency',
  'missing-information',
  'technical',
  'decision',
  'access',
  'environment',
  'unclear-scope',
])

/** Blocker lifecycle from M06 §5.6. */
export const blockerStatusEnum = pgEnum('blocker_status', [
  'open',
  'resolved',
  'accepted_as_limitation',
])

/**
 * One Focus session (M06 §5.2). A session is created when preparation is
 * accepted (PREP-06) and reaches Closed exactly once, via its Session close
 * (M06 §5.3: FOCUS_SESSION ||--|| SESSION_CLOSE).
 */
export const focusSessions = pgTable('focus_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** The owning user (Better Auth `user` table). See captures.ownerId. */
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),

  // --- M06 §5.1 universal object fields ---
  visibility: visibilityEnum('visibility').notNull().default('private'),
  sharedProjectId: uuid('shared_project_id'),
  origin: originEnum('origin').notNull().default('user'),
  revision: integer('revision').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  archivedAt: timestamp('archived_at', { withTimezone: true }),

  // --- Focus session fields (M06 §5.2; M05 §4.3/§4.4) ---
  /** The Project this session advances (PROJECT ||--o{ FOCUS_SESSION). */
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  /** The concrete result the session is meant to produce (PREP-01). */
  intendedOutput: text('intended_output').notNull(),
  /** The first action the user commits to (PREP-01). */
  firstAction: text('first_action').notNull(),
  /** Chosen preset duration in minutes (M05 §4.4). */
  durationMinutes: integer('duration_minutes').notNull(),
  /** Declared capacity at session start (M06 §5.2). */
  startCapacity: planCapacityEnum('start_capacity').notNull(),
  state: focusSessionStateEnum('state').notNull().default('active'),
  /** The currently active action; starts as firstAction, updated on intervention (BLOCK-07). */
  currentAction: text('current_action').notNull().default(''),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  /** FOCUS-05 / M05 §4.6: non-null while the session is paused. */
  pausedAt: timestamp('paused_at', { withTimezone: true }),
  /** Accumulated pause wall-clock time in ms (M05 §4.6: elapsed excludes this). */
  accumulatedPauseMs: integer('accumulated_pause_ms').notNull().default(0),
  /** M05 §4.4: progress notes that survive pause/resume/reload. */
  notes: text('notes'),
})

/**
 * The immutable record of how a Focus session ended (M06 §5.2: Session close).
 * A session has exactly one close after it reaches Closed (M06 §5.3). The
 * record is created only when the user saves — the close drafts live in the
 * client until then (CLOSE-02).
 */
export const sessionCloses = pgTable('session_closes', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** The owning user (Better Auth `user` table). See captures.ownerId. */
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),

  // --- M06 §5.1 universal object fields ---
  visibility: visibilityEnum('visibility').notNull().default('private'),
  sharedProjectId: uuid('shared_project_id'),
  origin: originEnum('origin').notNull().default('user'),
  revision: integer('revision').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  archivedAt: timestamp('archived_at', { withTimezone: true }),

  // --- Session close fields (M06 §5.2; M05 §4.7) ---
  /** Exactly one close per session (M06 §5.3). */
  focusSessionId: uuid('focus_session_id')
    .notNull()
    .unique()
    .references(() => focusSessions.id, { onDelete: 'cascade' }),
  result: sessionCloseResultEnum('result').notNull(),
  /** What the session accomplished (CLOSE-02). */
  progressSummary: text('progress_summary').notNull(),
  /** What remains unresolved (M05 §4.7). */
  remainingIssue: text('remaining_issue'),
  /** The next action for an unfinished Active Project (CLOSE-03). */
  nextAction: text('next_action'),
  /** How to pick the work back up (M05 §4.7). */
  restartSummary: text('restart_summary'),
})

/**
 * One private Daily Review per owner and local calendar date (Ticket 20).
 * The review stores decisions and a tomorrow proposal only; it never mutates
 * Projects, Tasks, or accepted Plans implicitly.
 */
export const dailyReviews = pgTable(
  'daily_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    date: text('date').notNull(),
    status: dailyReviewStatusEnum('status').notNull().default('in_progress'),
    step: dailyReviewStepEnum('step').notNull().default('summary'),
    mainOutcomeDisposition: dailyReviewMainOutcomeDispositionEnum(
      'main_outcome_disposition',
    ),
    tomorrowProposal: jsonb('tomorrow_proposal').$type<DailyReviewTomorrowProposal>(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('daily_reviews_owner_date_unique').on(table.ownerId, table.date),
    index('daily_reviews_owner_idx').on(table.ownerId),
  ],
)

/** A review's explicit, immutable-in-source open-loop decision snapshot. */
export const dailyReviewOpenLoops = pgTable(
  'daily_review_open_loops',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => dailyReviews.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, {
      onDelete: 'set null',
    }),
    sourceId: text('source_id').notNull(),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    detail: text('detail').notNull(),
    disposition: dailyReviewLoopDispositionEnum('disposition'),
    resolution: text('resolution'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('daily_review_open_loops_review_idx').on(table.reviewId),
    index('daily_review_open_loops_owner_idx').on(table.ownerId),
  ],
)

/**
 * One private Weekly Review per owner and local week (Ticket 21). The record
 * stores reviewed snapshots and an accepted weekly proposal; it does not
 * silently mutate Projects, Inbox Captures, or daily Plans.
 */
export const weeklyReviews = pgTable(
  'weekly_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    weekStart: text('week_start').notNull(),
    status: weeklyReviewStatusEnum('status').notNull().default('in_progress'),
    step: weeklyReviewStepEnum('step').notNull().default('process'),
    plan: jsonb('plan').$type<WeeklyReviewPlan>(),
    experiment: jsonb('experiment').$type<WeeklyReviewExperiment>(),
    committedAt: timestamp('committed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('weekly_reviews_owner_week_unique').on(
      table.ownerId,
      table.weekStart,
    ),
    index('weekly_reviews_owner_idx').on(table.ownerId),
  ],
)

/** Process decisions retain the source item and the user's explicit outcome. */
export const weeklyReviewProcessItems = pgTable(
  'weekly_review_process_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => weeklyReviews.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    sourceId: text('source_id').notNull(),
    sourceType: text('source_type').notNull(),
    projectId: uuid('project_id').references(() => projects.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    detail: text('detail').notNull(),
    decision: weeklyReviewProcessDecisionEnum('decision'),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('weekly_review_process_items_review_idx').on(table.reviewId),
    index('weekly_review_process_items_owner_idx').on(table.ownerId),
  ],
)

/** Commitment decisions are review snapshots; Project history remains intact. */
export const weeklyReviewCommitments = pgTable(
  'weekly_review_commitments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => weeklyReviews.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    projectRevision: integer('project_revision').notNull(),
    projectName: text('project_name').notNull(),
    currentStatus: text('current_status').notNull(),
    nextAction: text('next_action'),
    disposition: weeklyReviewCommitmentDispositionEnum('disposition'),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('weekly_review_commitments_review_idx').on(table.reviewId),
    index('weekly_review_commitments_owner_idx').on(table.ownerId),
    index('weekly_review_commitments_project_idx').on(table.projectId),
  ],
)

/**
 * A durable, owner-scoped Project Review. It stores the user's reassessment
 * before applying a lifecycle transition; Project status changes happen only
 * when the review is explicitly finalized.
 */
export const projectReviews = pgTable(
  'project_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** Project revision observed when this review was entered. */
    projectRevision: integer('project_revision').notNull(),
    trigger: projectReviewTriggerEnum('trigger').notNull(),
    status: projectReviewStatusEnum('status').notNull().default('in_progress'),
    decision: projectReviewDecisionEnum('decision'),
    revisedResult: text('revised_result'),
    centralBlocker: text('central_blocker'),
    removedScope: text('removed_scope'),
    nextAction: text('next_action'),
    restartCondition: text('restart_condition'),
    reviewDate: text('review_date'),
    endOutcome: projectReviewEndOutcomeEnum('end_outcome'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    index('project_reviews_project_idx').on(table.projectId),
    index('project_reviews_owner_idx').on(table.ownerId),
    index('project_reviews_status_idx').on(table.status),
  ],
)

/**
 * A blocker encountered during a Focus session (M06 §5.6). Each blocker
 * records the type, optional description, and the intervention applied when
 * the user chooses to continue with a revised action.
 */
export const blockers = pgTable(
  'blockers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Blocker fields (M06 §5.6) ---
    focusSessionId: uuid('focus_session_id')
      .notNull()
      .references(() => focusSessions.id, { onDelete: 'cascade' }),
    type: blockerTypeEnum('type').notNull(),
    description: text('description'),
    /** The applied intervention text (editable before adoption, BLOCK-04). */
    intervention: text('intervention'),
    /** Bounded expected result from the intervention defaults table. */
    expectedEffect: text('expected_effect'),
    /** The action this intervention replaced, preserving provenance. */
    priorAction: text('prior_action'),
    status: blockerStatusEnum('status').notNull().default('open'),
  },
  (table) => [
    index('blockers_session_idx').on(table.focusSessionId),
    index('blockers_owner_idx').on(table.ownerId),
  ],
)

/**
 * Task lifecycle from M06 §5.2 (Ticket 08). A Task has a concrete action and
 * a definition of done; it may live directly in a Project or under a
 * Workstream.
 */
export const taskStatusEnum = pgEnum('task_status', [
  'inbox',
  'planned',
  'ready',
  'in_progress',
  'waiting',
  'blocked',
  'completed',
  'cancelled',
])

/** Workstream lifecycle from M06 §5.2 (Ticket 08). */
export const workstreamStatusEnum = pgEnum('workstream_status', [
  'active',
  'completed',
  'archived',
])

/**
 * Activity log entry type (Ticket 08). Append-only from the user's perspective
 * (M05 §4.12): corrections are recorded, history never silently replaced.
 */
export const activityEntryTypeEnum = pgEnum('activity_entry_type', [
  'session_close',
  'status_change',
  'task_completed',
  'task_created',
  'next_action_changed',
  'project_completed',
  'membership_invited',
  'membership_accepted',
  'membership_removed',
  'shared_proposal_created',
  'shared_proposal_approved',
  'shared_proposal_rejected',
  'shared_proposal_withdrawn',
  'shared_proposal_conflict',
  'shared_conflict_resolved',
  'agent_report',
])

/**
 * Whether a linked File reference can currently be reached (Ticket 11).
 * `unavailable` is a recoverable state: the historical reference survives
 * and can be marked available again.
 */
export const fileAvailabilityEnum = pgEnum('file_availability', [
  'available',
  'unavailable',
])

/**
 * A Workstream is an optional grouping within a Project (M06 §5.2).
 * It carries a name, an order for explicit sorting, and a lifecycle status.
 */
export const workstreams = pgTable(
  'workstreams',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Workstream fields (M06 §5.2) ---
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    status: workstreamStatusEnum('status').notNull().default('active'),
    /** Explicit sort position within the Project (M05 §4.14). */
    position: integer('position').notNull().default(0),
  },
  (table) => [
    index('workstreams_project_idx').on(table.projectId),
    index('workstreams_owner_idx').on(table.ownerId),
  ],
)

/**
 * A Task is a concrete action with a definition of done (M06 §5.2).
 * It may live directly in a Project or under a Workstream.
 * Ordering persists across reordering (Ticket 08 checkbox 2).
 */
export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Task fields (M06 §5.2; M05 §4.14) ---
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** Optional grouping. Null means the Task is directly in the Project. */
    workstreamId: uuid('workstream_id').references(() => workstreams.id, {
      onDelete: 'set null',
    }),
    /** The concrete action. */
    action: text('action').notNull(),
    /** What done means for this task. */
    definitionOfDone: text('definition_of_done').notNull(),
    status: taskStatusEnum('status').notNull().default('planned'),
    /** Shared coordination fields; personal Today and Focus data never live here. */
    assigneeId: text('assignee_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    commitment: text('commitment'),
    deadline: timestamp('deadline', { withTimezone: true }),
    priority: integer('priority'),
    isProtected: boolean('is_protected').notNull().default(false),
    /** Explicit sort position within its group (M05 §4.14). */
    position: integer('position').notNull().default(0),
    /** Provenance: the unchanged Capture this Task was created from (Ticket 13). */
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
    /** Provenance: a Note conversion retains its source Note backlink. */
    sourceNoteId: uuid('source_note_id'),
  },
  (table) => [
    index('tasks_project_idx').on(table.projectId),
    index('tasks_workstream_idx').on(table.workstreamId),
    index('tasks_owner_idx').on(table.ownerId),
  ],
)

/**
 * A pending, inspectable proposal for one shared Task planning field. The
 * accepted Task remains unchanged until the affected member approves it.
 */
export const sharedCommitmentProposals = pgTable(
  'shared_commitment_proposals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('shared'),
    sharedProjectId: uuid('shared_project_id').notNull(),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    targetType: text('target_type').notNull().default('task'),
    targetId: uuid('target_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    kind: sharedCommitmentKindEnum('kind').notNull(),
    proposerId: text('proposer_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    affectedMemberId: text('affected_member_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    approverId: text('approver_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    baseProjectRevision: integer('base_project_revision').notNull(),
    baseTargetRevision: integer('base_target_revision').notNull(),
    currentState: jsonb('current_state').$type<SharedCommitmentState>().notNull(),
    proposedState: jsonb('proposed_state').$type<SharedCommitmentState>().notNull(),
    conflictState: jsonb('conflict_state').$type<SharedCommitmentState>(),
    conflictRevision: integer('conflict_revision'),
    status: sharedCommitmentProposalStatusEnum('status')
      .notNull()
      .default('proposed'),
    conflictResolution: sharedCommitmentConflictResolutionEnum(
      'conflict_resolution',
    ),
    recommendation: text('recommendation').notNull(),
    reason: text('reason').notNull(),
    effect: text('effect').notNull(),
    reversal: text('reversal').notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('shared_commitment_proposals_project_idx').on(table.projectId),
    index('shared_commitment_proposals_target_idx').on(table.targetId),
    index('shared_commitment_proposals_status_idx').on(table.projectId, table.status),
  ],
)

/** Append-only actor-attributed history for every proposal transition. */
export const sharedCommitmentAuditEvents = pgTable(
  'shared_commitment_audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    proposalId: uuid('proposal_id').references(() => sharedCommitmentProposals.id, {
      onDelete: 'cascade',
    }),
    eventType: sharedCommitmentAuditEventTypeEnum('event_type').notNull(),
    targetType: text('target_type').notNull().default('task'),
    targetId: uuid('target_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    fromState: jsonb('from_state').$type<SharedCommitmentState>(),
    toState: jsonb('to_state').$type<SharedCommitmentState>(),
    summary: text('summary').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('shared_commitment_audit_project_idx').on(table.projectId, table.createdAt),
    index('shared_commitment_audit_proposal_idx').on(table.proposalId),
  ],
)

/** Explicit disposition for each unfinished Task when a Project closes. */
export const taskCompletionDispositionEnum = pgEnum(
  'task_completion_disposition',
  ['moved', 'cancelled', 'follow_on'],
)

export const projectTaskDispositions = pgTable(
  'project_task_dispositions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    disposition: taskCompletionDispositionEnum('disposition').notNull(),
    followOnWork: text('follow_on_work'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('project_task_dispositions_project_task_unique').on(
      table.projectId,
      table.taskId,
    ),
    index('project_task_dispositions_project_idx').on(table.projectId),
    index('project_task_dispositions_task_idx').on(table.taskId),
  ],
)

/**
 * Append-only activity log for a Project (M05 §4.12). Records status
 * changes, task completions, focus session closes with provenance, and
 * next-action changes. Corrections are recorded; history is never silently
 * replaced.
 */
export const projectActivity = pgTable(
  'project_activity',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    type: activityEntryTypeEnum('type').notNull(),
    description: text('description').notNull(),
    /** Provenance: source focus session, when relevant. */
    sourceSessionId: uuid('source_session_id').references(
      () => focusSessions.id,
      { onDelete: 'set null' },
    ),
    /** Provenance: low-risk agent Activity entries link back to the Report. */
    sourceReportId: text('source_report_id').references(() => agentWorkReports.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('project_activity_project_idx').on(table.projectId),
    index('project_activity_owner_idx').on(table.ownerId),
    index('project_activity_source_report_idx').on(table.sourceReportId),
  ],
)

/** Owner-controlled low-risk agent automation. Missing rows mean disabled. */
export const agentAutomationSettings = pgTable(
  'agent_automation_settings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    rule: agentAutomationRuleEnum('rule').notNull(),
    enabled: integer('enabled').notNull().default(0),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('agent_automation_settings_owner_rule_unique').on(table.ownerId, table.rule),
    index('agent_automation_settings_owner_idx').on(table.ownerId),
  ],
)

/** Append-only correlation decisions; recovery supersedes, never edits. */
export const agentReportCorrelations = pgTable(
  'agent_report_correlations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: text('report_id')
      .notNull()
      .references(() => agentWorkReports.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('integration'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    kind: agentCorrelationKindEnum('kind').notNull(),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    candidateProjectIds: jsonb('candidate_project_ids')
      .$type<readonly string[]>()
      .notNull()
      .default([]),
    score: integer('score').notNull().default(0),
    reason: text('reason').notNull(),
    supersedesId: uuid('supersedes_id'),
  },
  (table) => [
    index('agent_report_correlations_report_idx').on(table.reportId, table.createdAt),
    index('agent_report_correlations_owner_idx').on(table.ownerId, table.createdAt),
    index('agent_report_correlations_project_idx').on(table.projectId),
  ],
)

/** Append-only interpretations, shared only when the source Report is shared. */
export const agentReportInterpretations = pgTable(
  'agent_report_interpretations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: text('report_id')
      .notNull()
      .references(() => agentWorkReports.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('integration'),
    revision: integer('revision').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    correlationId: uuid('correlation_id').references(() => agentReportCorrelations.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    kind: agentInterpretationKindEnum('kind').notNull(),
    automationRule: agentAutomationRuleEnum('automation_rule'),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    recommendation: text('recommendation').notNull(),
    reason: text('reason').notNull(),
    evidence: text('evidence').notNull(),
    effect: text('effect').notNull(),
    reversal: text('reversal').notNull(),
    evidenceRefs: jsonb('evidence_refs')
      .$type<readonly string[]>()
      .notNull()
      .default([]),
    payload: jsonb('payload').$type<Readonly<Record<string, unknown>>>(),
    proposalId: uuid('proposal_id').references(() => aiProposals.id, { onDelete: 'set null' }),
    activityId: uuid('activity_id').references(() => projectActivity.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('agent_report_interpretations_report_idx').on(table.reportId, table.createdAt),
    index('agent_report_interpretations_owner_idx').on(table.ownerId, table.createdAt),
    index('agent_report_interpretations_project_idx').on(table.projectId),
  ],
)

/** Evidence links are separate records so Report input remains immutable. */
export const agentReportEvidenceLinks = pgTable(
  'agent_report_evidence_links',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: text('report_id')
      .notNull()
      .references(() => agentWorkReports.id, { onDelete: 'cascade' }),
    interpretationId: uuid('interpretation_id')
      .notNull()
      .references(() => agentReportInterpretations.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    reference: text('reference').notNull(),
    evidenceType: text('evidence_type').notNull(),
    summary: text('summary').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('agent_report_evidence_links_report_idx').on(table.reportId),
    index('agent_report_evidence_links_project_idx').on(table.projectId),
  ],
)

/** Editable but uncommitted continuity drafts created by an enabled rule. */
export const agentReportDrafts = pgTable(
  'agent_report_drafts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: text('report_id')
      .notNull()
      .references(() => agentWorkReports.id, { onDelete: 'cascade' }),
    interpretationId: uuid('interpretation_id')
      .notNull()
      .references(() => agentReportInterpretations.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    content: text('content').notNull(),
    status: agentDraftStatusEnum('status').notNull().default('draft'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('agent_report_drafts_owner_idx').on(table.ownerId, table.createdAt),
    index('agent_report_drafts_project_idx').on(table.projectId),
  ],
)

/**
 * A durable copy of each validated future item in an immutable Work Report.
 * The copy is owner-private evidence; resolution and proposal links preserve
 * every later interpretation without modifying the original Report body.
 */
export const agentFutureItems = pgTable(
  'agent_future_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: text('report_id')
      .notNull()
      .references(() => agentWorkReports.id, { onDelete: 'cascade' }),
    correlationId: uuid('correlation_id').references(() => agentReportCorrelations.id, { onDelete: 'set null' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),

    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('integration'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    kind: agentFutureItemKindEnum('kind').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    agentPriority: integer('agent_priority').notNull(),
    priorityRationale: text('priority_rationale').notNull(),
    expectedValue: text('expected_value').notNull(),
    consequenceIfIgnored: text('consequence_if_ignored').notNull(),
    urgency: agentFutureItemUrgencyEnum('urgency').notNull(),
    estimatedEffort: agentFutureItemEffortEnum('estimated_effort').notNull(),
    confidence: agentFutureItemConfidenceEnum('confidence').notNull(),
    status: agentFutureItemStatusEnum('status').notNull().default('reported'),
    resolution: agentFutureItemResolutionEnum('resolution').notNull().default('none'),
    resolutionReason: text('resolution_reason'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    draftId: uuid('draft_id').references(() => agentReportDrafts.id, { onDelete: 'set null' }),
    proposalId: uuid('proposal_id').references(() => aiProposals.id, { onDelete: 'set null' }),
    notificationId: uuid('notification_id').references(() => notifications.id, { onDelete: 'set null' }),
  },
  (table) => [
    index('agent_future_items_report_idx').on(table.reportId, table.createdAt),
    index('agent_future_items_owner_status_idx').on(table.ownerId, table.status, table.createdAt),
    index('agent_future_items_project_idx').on(table.projectId),
    index('agent_future_items_proposal_idx').on(table.proposalId),
  ],
)

/** Question lifecycle from M06 §5.2 (Ticket 09). Only open → answered exists here. */
export const questionStatusEnum = pgEnum('question_status', [
  'open',
  'researching',
  'answered',
  'dropped',
])

/** Decision lifecycle from M06 §5.2 (Ticket 09). Decisions are immutable records. */
export const decisionStatusEnum = pgEnum('decision_status', [
  'proposed',
  'recorded',
  'superseded',
  'reversed',
])

/**
 * An open Question (M06 §5.2, M05 §4.15). Uncertainty is recorded separately
 * from Tasks: the question text and why it matters. Recording a Decision may
 * answer the Question — the status moves to Answered and the resolution link
 * (resolvedDecisionId) points at the Decision, while BOTH records are kept.
 */
export const questions = pgTable(
  'questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Question fields (M06 §5.2; M05 §4.15) ---
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** The open question itself. */
    text: text('text').notNull(),
    /** Why the answer matters — what the uncertainty costs (M05 §4.15). */
    whyItMatters: text('why_it_matters').notNull(),
    status: questionStatusEnum('status').notNull().default('open'),
    /** Provenance: the unchanged Capture this Question came from (Ticket 13). */
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
    /**
     * The Decision that answered this Question (M05 §4.15: a resolved Question
     * links to the resulting Decision). Null until resolved.
     */
    resolvedDecisionId: uuid('resolved_decision_id').references(
      () => decisions.id,
      { onDelete: 'set null' },
    ),
  },
  (table) => [
    index('questions_project_idx').on(table.projectId),
    index('questions_owner_idx').on(table.ownerId),
  ],
)

/**
 * An immutable Decision record (M06 §5.2, M05 §4.16). Correction, supersession,
 * or reversal NEVER rewrites a prior Decision: the change is a NEW record whose
 * supersedesId links back to the prior one, and the prior status moves to
 * Superseded or Reversed (M06 §5.3, PROJECT-09).
 */
export const decisions = pgTable(
  'decisions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Decision fields (M06 §5.2; M05 §4.16) ---
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** The consequential judgment, in the user's own words. */
    statement: text('statement').notNull(),
    /** The situation being decided. */
    context: text('context').notNull(),
    /** Why this way rather than the alternatives. */
    rationale: text('rationale').notNull(),
    alternatives: text('alternatives'),
    evidence: text('evidence'),
    assumptions: text('assumptions'),
    consequences: text('consequences'),
    reversalConditions: text('reversal_conditions'),
    status: decisionStatusEnum('status').notNull().default('recorded'),
    /** Provenance: the unchanged Capture this Decision came from (Ticket 13). */
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
    /** Provenance: a Note conversion retains its source Note backlink. */
    sourceNoteId: uuid('source_note_id'),
    /**
     * The prior Decision this record corrects, supersedes, or reverses
     * (M06 §5.3). Null for a first record; chains form the Decision history.
     */
    supersedesId: uuid('supersedes_id').references((): AnyPgColumn => decisions.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    index('decisions_project_idx').on(table.projectId),
    index('decisions_owner_idx').on(table.ownerId),
    index('decisions_supersedes_idx').on(table.supersedesId),
  ],
)

/** Dependency lifecycle from M06 §5.2 (Ticket 10). */
export const dependencyStatusEnum = pgEnum('dependency_status', [
  'open',
  'resolved',
  'cancelled',
])

/** Honest status applied to affected Tasks while a Dependency is open (M05 §4.17). */
export const dependencyAffectedStatusEnum = pgEnum(
  'dependency_affected_status',
  ['blocked', 'waiting'],
)

/** Unblock proposal lifecycle (PROJECT-10): persisted until decided. */
export const unblockProposalStatusEnum = pgEnum('unblock_proposal_status', [
  'proposed',
  'accepted',
  'rejected',
])

/**
 * A Dependency (M06 §5.2, M05 §4.17): why work cannot proceed and what remains
 * possible. The required item and affected Tasks are the core; owner or
 * source, follow-up, and alternative work are recorded verbatim when present.
 * While open, affected Tasks are honestly marked Blocked or Waiting — never
 * silently. Resolving produces unblock proposals the user must confirm
 * (PROJECT-10) instead of silently changing consequential status.
 */
export const dependencies = pgTable(
  'dependencies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Soft deletion; M09 §7.3 requires 30-day recoverability. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Dependency fields (M06 §5.2; M05 §4.17) ---
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** The required item — what must arrive for the work to proceed. */
    whatIsRequired: text('what_is_required').notNull(),
    /** Who or what owns or sources the required item. */
    ownerOrSource: text('owner_or_source'),
    /** Follow-up note (e.g. when to check in on the required item). */
    followUp: text('follow_up'),
    /** Available alternative work that can proceed while this is open. */
    alternativeWork: text('alternative_work'),
    /** The honest status applied to affected Tasks while this is open. */
    affectedTaskStatus: dependencyAffectedStatusEnum('affected_task_status')
      .notNull(),
    status: dependencyStatusEnum('status').notNull().default('open'),
  },
  (table) => [
    index('dependencies_project_idx').on(table.projectId),
    index('dependencies_owner_idx').on(table.ownerId),
  ],
)

/** Affected-work link (M06 §5.2: DEPENDENCY }o--o{ TASK). */
export const dependencyAffectedTasks = pgTable(
  'dependency_affected_tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dependencyId: uuid('dependency_id')
      .notNull()
      .references(() => dependencies.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('dependency_affected_tasks_dependency_idx').on(table.dependencyId),
    index('dependency_affected_tasks_task_idx').on(table.taskId),
  ],
)

/**
 * A durable unblock proposal (PROJECT-10): resolving a Dependency proposes
 * moving an affected Task from Blocked/Waiting to ready. The proposal is
 * persisted until the user accepts (Task status changes) or rejects (Task
 * stays) — the status is never changed silently.
 */
export const dependencyUnblockProposals = pgTable(
  'dependency_unblock_proposals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dependencyId: uuid('dependency_id')
      .notNull()
      .references(() => dependencies.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    /** Where the Task was when the proposal was created. */
    fromStatus: dependencyAffectedStatusEnum('from_status').notNull(),
    /** The proposed destination; always 'ready' in this ticket. */
    toStatus: taskStatusEnum('to_status').notNull(),
    reason: text('reason').notNull(),
    effect: text('effect').notNull(),
    reversal: text('reversal').notNull(),
    status: unblockProposalStatusEnum('status').notNull().default('proposed'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (table) => [
    index('dependency_unblock_proposals_dependency_idx').on(table.dependencyId),
    index('dependency_unblock_proposals_task_idx').on(table.taskId),
  ],
)

/**
 * A working Note (M06 §5.2, Ticket 11). Notes are standalone objects linked
 * to Projects many-to-many via `projectNotes`; unlinking never deletes the
 * Note itself. Source-integrity classification (M13 §12.2) may be absent
 * until the Note is used as evidence (M13 §12.1: capture before classification).
 */
export const notes = pgTable(
  'notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- Note fields (M06 §5.2; M13 §12.1–§12.2) ---
    title: text('title'),
    content: text('content').notNull(),
    sourceIntegrity: noteSourceIntegrityEnum('source_integrity'),
    status: noteStatusEnum('status').notNull().default('draft'),
    /** Provenance: the unchanged Capture this Note came from (Ticket 13). */
    captureId: uuid('capture_id').references(() => captures.id, {
      onDelete: 'set null',
    }),
    /** Provenance: a draft or other conversion retains its source Note. */
    sourceNoteId: uuid('source_note_id'),
    /** Ordered blocks retain mixed integrity labels without flattening them. */
    contentBlocks: jsonb('content_blocks')
      .$type<Array<NoteContentBlockMetadata>>()
      .notNull()
      .default([]),
  },
  (table) => [
    index('notes_owner_idx').on(table.ownerId),
  ],
)

/**
 * A File reference (Ticket 11): the name and where it lives, not an upload.
 * Availability is a recoverable state — an unavailable reference is still a
 * historical record and can be marked available again.
 */
export const fileReferences = pgTable(
  'file_references',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The owning user (Better Auth `user` table). See captures.ownerId. */
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    // --- File reference fields (Ticket 11) ---
    name: text('name').notNull(),
    /** Where the file lives (path, URL, or other locator). */
    source: text('source'),
    availability: fileAvailabilityEnum('availability')
      .notNull()
      .default('available'),
  },
  (table) => [
    index('file_references_owner_idx').on(table.ownerId),
  ],
)

/** Project↔Note link (M06 §5.2: PROJECT }o--o{ NOTE). Unlinking deletes only this row. */
export const projectNotes = pgTable(
  'project_notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    noteId: uuid('note_id')
      .notNull()
      .references(() => notes.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('project_notes_project_note_unique').on(
      table.projectId,
      table.noteId,
    ),
    index('project_notes_project_idx').on(table.projectId),
    index('project_notes_note_idx').on(table.noteId),
  ],
)

/** Project↔File-reference link (Ticket 11). Unlinking deletes only this row. */
export const projectFiles = pgTable(
  'project_files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id')
      .notNull()
      .references(() => fileReferences.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('project_files_project_file_unique').on(
      table.projectId,
      table.fileId,
    ),
    index('project_files_project_idx').on(table.projectId),
    index('project_files_file_idx').on(table.fileId),
  ],
)

/**
 * A Topic organizes a long-running field of inquiry without becoming a
 * Project (M05 §4.23). It has no completion state and is never eligible Today
 * work unless represented by a separate Task or active Project.
 */
export const topics = pgTable(
  'topics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // --- M06 §5.1 universal object fields ---
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),

    name: text('name').notNull(),
    summary: text('summary'),
    status: topicStatusEnum('status').notNull().default('active'),
  },
  (table) => [
    index('topics_owner_idx').on(table.ownerId),
    index('topics_status_idx').on(table.status),
  ],
)

/**
 * Read-only resurfacing feedback (NOTE-07). Dismissal reduces similar future
 * suggestions; it never deletes, unlinks, archives, or rewrites the Note.
 */
export const contextSuggestionDismissals = pgTable(
  'context_suggestion_dismissals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, {
      onDelete: 'cascade',
    }),
    noteId: uuid('note_id')
      .notNull()
      .references(() => notes.id, { onDelete: 'cascade' }),
    contextTerms: jsonb('context_terms').$type<Array<string>>().notNull(),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('context_suggestion_dismissals_owner_idx').on(table.ownerId),
    index('context_suggestion_dismissals_project_idx').on(table.projectId),
    index('context_suggestion_dismissals_note_idx').on(table.noteId),
  ],
)

/**
 * Owner-scoped Progress totals. Momentum is deliberately a bounded, gradual
 * signal, not a streak or a prerequisite for any product capability.
 */
export const progressProfiles = pgTable(
  'progress_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    xp: integer('xp').notNull().default(0),
    momentum: integer('momentum').notNull().default(50),
    lastMeaningfulAt: timestamp('last_meaningful_at', { withTimezone: true }),
  },
  (table) => [index('progress_profiles_owner_idx').on(table.ownerId)],
)

/**
 * Explainable, idempotent Progress evidence. The source is always visible so
 * XP cannot become an unexplained counter or be earned by opening the app.
 */
export const progressEvents = pgTable(
  'progress_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    eventType: progressEventTypeEnum('event_type').notNull(),
    sourceType: text('source_type').notNull(),
    sourceId: text('source_id').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    explanation: text('explanation').notNull(),
    xp: integer('xp').notNull(),
    momentumBefore: integer('momentum_before').notNull(),
    momentumAfter: integer('momentum_after').notNull(),
    momentumChange: integer('momentum_change').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('progress_events_owner_idempotency_unique').on(
      table.ownerId,
      table.idempotencyKey,
    ),
    index('progress_events_owner_occurred_idx').on(
      table.ownerId,
      table.occurredAt,
    ),
  ],
)

/** A user-defined Skill whose detail is backed by linked evidence records. */
export const skills = pgTable(
  'skills',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sharedProjectId: uuid('shared_project_id'),
    origin: originEnum('origin').notNull().default('user'),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    name: text('name').notNull(),
    description: text('description'),
    evidenceSummary: text('evidence_summary'),
    status: skillStatusEnum('status').notNull().default('active'),
  },
  (table) => [
    uniqueIndex('skills_owner_name_unique').on(table.ownerId, table.name),
    index('skills_owner_idx').on(table.ownerId),
  ],
)

/** A concrete Project, Artifact, Decision, Focus, or Review supporting a Skill. */
export const skillEvidence = pgTable(
  'skill_evidence',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    skillId: uuid('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    evidenceType: text('evidence_type').notNull(),
    evidenceId: text('evidence_id').notNull(),
    summary: text('summary').notNull(),
    strength: text('strength').notNull().default('observed'),
    occurredAt: timestamp('occurred_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('skill_evidence_unique').on(
      table.ownerId,
      table.skillId,
      table.evidenceType,
      table.evidenceId,
    ),
    index('skill_evidence_skill_idx').on(table.skillId),
    index('skill_evidence_owner_idx').on(table.ownerId),
  ],
)

/**
 * One owner-scoped commercial record. V1 intentionally has no payment
 * provider: successful test checkout records access and a receipt without
 * pretending that money moved.
 */
export const commercialEntitlements = pgTable(
  'commercial_entitlements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    eligible: integer('eligible').notNull().default(1),
    status: commercialEntitlementStatusEnum('status')
      .notNull()
      .default('trial_active'),
    trialStartedAt: timestamp('trial_started_at', { withTimezone: true }),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    planInterval: commercialPlanIntervalEnum('plan_interval'),
    amountCents: integer('amount_cents'),
    currency: text('currency').notNull().default('USD'),
    subscriptionStartedAt: timestamp('subscription_started_at', {
      withTimezone: true,
    }),
    currentPeriodEndsAt: timestamp('current_period_ends_at', {
      withTimezone: true,
    }),
    cancelAtPeriodEnd: integer('cancel_at_period_end').notNull().default(0),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex('commercial_entitlements_owner_unique').on(table.ownerId)],
)

/** Every checkout attempt is inspectable and retryable without duplication. */
export const checkoutSessions = pgTable(
  'checkout_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    entitlementId: uuid('entitlement_id')
      .notNull()
      .references(() => commercialEntitlements.id, { onDelete: 'cascade' }),
    planInterval: commercialPlanIntervalEnum('plan_interval').notNull(),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull().default('USD'),
    status: checkoutStatusEnum('status').notNull().default('created'),
    idempotencyKey: text('idempotency_key').notNull(),
    returnTo: text('return_to').notNull().default('/today'),
    failureMessage: text('failure_message'),
    receiptNumber: text('receipt_number'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('checkout_sessions_owner_idempotency_unique').on(
      table.ownerId,
      table.idempotencyKey,
    ),
    index('checkout_sessions_owner_idx').on(table.ownerId, table.createdAt),
  ],
)

/**
 * A complete, owner-scoped export artifact. V1 keeps the generated JSON in
 * Postgres because no external storage provider is selected; a completed row
 * is therefore retryable and attributable after a page reload.
 */
export const dataExports = pgTable(
  'data_exports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    format: text('format').notNull(),
    status: dataExportStatusEnum('status').notNull().default('running'),
    includedObjectTypes: jsonb('included_object_types')
      .$type<readonly string[]>()
      .notNull(),
    objectCounts: jsonb('object_counts')
      .$type<Readonly<Record<string, number>>>()
      .notNull(),
    scope: jsonb('scope')
      .$type<Readonly<{ ownerId: string; sharedProjectIds: readonly string[] }>>()
      .notNull(),
    payload: jsonb('payload').$type<Readonly<Record<string, unknown>>>(),
    error: text('error'),
    requestedAt: timestamp('requested_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('data_exports_owner_requested_idx').on(table.ownerId, table.requestedAt),
  ],
)

/**
 * A recoverable content deletion or account deletion request. Target fields
 * are snapshots rather than foreign keys so the audit survives permanent
 * deletion and never causes a shared Project cascade.
 */
export const dataDeletionRequests = pgTable(
  'data_deletion_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    scope: dataDeletionScopeEnum('scope').notNull(),
    status: dataDeletionStatusEnum('status').notNull().default('pending'),
    contentType: text('content_type'),
    contentId: text('content_id'),
    targetLabel: text('target_label').notNull(),
    targetOwnerId: text('target_owner_id').notNull(),
    targetVisibility: visibilityEnum('target_visibility'),
    sharedProjectId: uuid('shared_project_id'),
    previousStatus: text('previous_status'),
    recoverableUntil: timestamp('recoverable_until', { withTimezone: true }),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
    progress: integer('progress').notNull().default(0),
    error: text('error'),
    requestedAt: timestamp('requested_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('data_deletion_requests_owner_requested_idx').on(
      table.ownerId,
      table.requestedAt,
    ),
    index('data_deletion_requests_target_idx').on(
      table.contentType,
      table.contentId,
    ),
  ],
)

/** Append-only provenance for every destructive-data transition. */
export const dataDeletionAuditEvents = pgTable(
  'data_deletion_audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    requestId: uuid('request_id').references(() => dataDeletionRequests.id, {
      onDelete: 'set null',
    }),
    action: dataDeletionActionEnum('action').notNull(),
    contentType: text('content_type'),
    contentId: text('content_id'),
    targetOwnerId: text('target_owner_id'),
    visibility: visibilityEnum('visibility'),
    sharedProjectId: uuid('shared_project_id'),
    summary: text('summary').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('data_deletion_audit_owner_created_idx').on(table.ownerId, table.createdAt),
    index('data_deletion_audit_request_idx').on(table.requestId),
    index('data_deletion_audit_target_idx').on(table.contentType, table.contentId),
  ],
)

export type User = typeof user.$inferSelect
export type Session = typeof session.$inferSelect
export type Capture = typeof captures.$inferSelect
export type ContinuityMutation = typeof continuityMutations.$inferSelect
export type ContinuityConflict = typeof continuityConflicts.$inferSelect
export type CaptureSuggestion = typeof captureSuggestions.$inferSelect
export type SourceRecord = typeof sourceRecords.$inferSelect
export type Area = typeof areas.$inferSelect
export type Goal = typeof goals.$inferSelect
export type Project = typeof projects.$inferSelect
export type ProjectMembership = typeof projectMemberships.$inferSelect
export type AgentConnection = typeof agentConnections.$inferSelect
export type AgentWorkReport = typeof agentWorkReports.$inferSelect
export type AgentAuditEvent = typeof agentAuditEvents.$inferSelect
export type AgentAutomationSetting = typeof agentAutomationSettings.$inferSelect
export type AgentReportCorrelation = typeof agentReportCorrelations.$inferSelect
export type AgentReportInterpretation = typeof agentReportInterpretations.$inferSelect
export type AgentReportEvidenceLink = typeof agentReportEvidenceLinks.$inferSelect
export type AgentReportDraft = typeof agentReportDrafts.$inferSelect
export type AgentFutureItem = typeof agentFutureItems.$inferSelect
export type Artifact = typeof artifacts.$inferSelect
export type NextAction = typeof nextActions.$inferSelect
export type Plan = typeof plans.$inferSelect
export type Notification = typeof notifications.$inferSelect
export type NotificationEvent = typeof notificationEvents.$inferSelect
export type FocusSession = typeof focusSessions.$inferSelect
export type SessionClose = typeof sessionCloses.$inferSelect
export type DailyReview = typeof dailyReviews.$inferSelect
export type DailyReviewOpenLoop = typeof dailyReviewOpenLoops.$inferSelect
export type WeeklyReview = typeof weeklyReviews.$inferSelect
export type WeeklyReviewProcessItem = typeof weeklyReviewProcessItems.$inferSelect
export type WeeklyReviewCommitment = typeof weeklyReviewCommitments.$inferSelect
export type ProjectReview = typeof projectReviews.$inferSelect
export type Blocker = typeof blockers.$inferSelect
export type Workstream = typeof workstreams.$inferSelect
export type Task = typeof tasks.$inferSelect
export type SharedCommitmentProposal = typeof sharedCommitmentProposals.$inferSelect
export type SharedCommitmentAuditEvent = typeof sharedCommitmentAuditEvents.$inferSelect
export type ProjectTaskDisposition = typeof projectTaskDispositions.$inferSelect
export type ProjectActivity = typeof projectActivity.$inferSelect
export type Dependency = typeof dependencies.$inferSelect
export type DependencyAffectedTask = typeof dependencyAffectedTasks.$inferSelect
export type DependencyUnblockProposal = typeof dependencyUnblockProposals.$inferSelect
export type Note = typeof notes.$inferSelect
export type FileReference = typeof fileReferences.$inferSelect
export type ProjectNote = typeof projectNotes.$inferSelect
export type ProjectFile = typeof projectFiles.$inferSelect
export type Topic = typeof topics.$inferSelect
export type ContextSuggestionDismissal =
  typeof contextSuggestionDismissals.$inferSelect
export type ProgressProfile = typeof progressProfiles.$inferSelect
export type ProgressEvent = typeof progressEvents.$inferSelect
export type Skill = typeof skills.$inferSelect
export type SkillEvidence = typeof skillEvidence.$inferSelect
export type CommercialEntitlement = typeof commercialEntitlements.$inferSelect
export type CheckoutSession = typeof checkoutSessions.$inferSelect
export type DataExport = typeof dataExports.$inferSelect
export type DataDeletionRequest = typeof dataDeletionRequests.$inferSelect
export type DataDeletionAuditEvent = typeof dataDeletionAuditEvents.$inferSelect
