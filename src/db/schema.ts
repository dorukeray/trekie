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
})

export type User = typeof users.$inferSelect
export type Session = typeof sessions.$inferSelect
export type Capture = typeof captures.$inferSelect
