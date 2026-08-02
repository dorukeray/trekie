import {
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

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

/** Capture lifecycle from M06 §5.2. Ticket 01 only ever creates `inbox`. */
export const captureStatusEnum = pgEnum('capture_status', [
  'inbox',
  'processing',
  'routed',
  'archived',
  'deleted',
])

/** Capture type from M06 §5.2. Ticket 01 only ever creates `text`. */
export const captureTypeEnum = pgEnum('capture_type', [
  'text',
  'voice',
  'link',
  'image',
  'file',
])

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

/** Next-action lifecycle from M06 §5.1: a Project has at most one current one. */
export const nextActionValidityEnum = pgEnum('next_action_validity', [
  'valid',
  'invalidated',
  'completed',
])

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Stored lower-cased so uniqueness is case-insensitive without citext. */
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const sessions = pgTable('sessions', {
  /**
   * SHA-256 of the cookie token, never the token itself, so a database leak
   * cannot be replayed as a live session.
   */
  id: text('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const captures = pgTable('captures', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),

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
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
  status: captureStatusEnum('status').notNull().default('inbox'),
  /** Set when the Capture is routed into a Project. Plain column, not an FK:
   * the provenance FK lives on projects.captureId, and a mutual FK between
   * the two tables would make drizzle's column types circular. */
  routedToProjectId: uuid('routed_to_project_id'),
})

/**
 * A finite effort intended to produce a concrete result (Constitution §8.3).
 * Ticket 02 creates Projects from Captures; direct creation is a later ticket.
 */
export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),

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
  /** Provenance: the unchanged Capture this Project was created from. */
  captureId: uuid('capture_id').references(() => captures.id, {
    onDelete: 'set null',
  }),
})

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

export type User = typeof users.$inferSelect
export type Session = typeof sessions.$inferSelect
export type Capture = typeof captures.$inferSelect
export type Project = typeof projects.$inferSelect
export type NextAction = typeof nextActions.$inferSelect
