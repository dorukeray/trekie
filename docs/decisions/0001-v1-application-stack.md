# 0001 — V1 application stack

**Status:** Recorded
**Date:** 2026-08-02
**Ticket:** [01 — Create a private workspace and capture the first thought](../planning/trekie-v1/issues/01-private-workspace-first-capture.md)

## Context

The Product Design Bible deliberately does not select the implementation
framework, storage engine, authentication provider, or test stack (M20, and the
Technical Decision rule in `docs/planning/trekie-v1/HANDOFF.md`). Ticket 01 is the
first slice that cannot be built without choosing them.

`HANDOFF.md` requires stopping for user review when a choice materially changes
the shape of later tickets. This one does, so it was put to the product owner
rather than inferred.

## Decision

| Concern | Choice |
|---|---|
| Application framework | TanStack Start (React 19, TypeScript), file-based routing and server functions |
| Database | PostgreSQL 17, run locally through `docker compose` |
| Data access | Drizzle ORM with `drizzle-kit` migrations |
| Authentication | First-party email + password with server-side sessions |
| Password hashing | `scrypt` from `node:crypto` |
| Unit tests | Vitest |
| End-to-end tests | Playwright (Chromium) |

Authentication was explicitly chosen as a full implementation now, rather than
the narrower cookie-scoped workspace that Ticket 01's acceptance criteria
require. The product owner accepted the wider slice knowingly.

## Rationale

- **TanStack Start** keeps UI, data loading, and the server boundary in one
  typed codebase, and gives an explicit client seam for the local-first and
  offline behavior that RESILIENCE-01..03 and Ticket 41 will need.
- **Postgres from day one** avoids a later SQLite-to-Postgres dialect
  migration. Its row-level constructs also give a natural home for the shared
  Project boundary in later tickets.
- **Drizzle** keeps the schema in TypeScript next to the domain types and emits
  reviewable SQL migrations, so no schema change is invisible.
- **`scrypt`** is a sound password KDF already in the Node standard library. It
  adds no native build step to the first slice. The stored hash carries its own
  parameters, so cost can be raised later without invalidating existing hashes.
- **Playwright** matches M20's highest test seam: one deterministic,
  user-visible journey through real navigation and real persistence.

## Alternatives considered

- **Next.js** — larger ecosystem, but a weaker explicit client seam for the
  offline model, and its server/client split is a poorer fit for the
  local-first direction.
- **SQLite for V1** — the smallest reversible choice, and the one this ticket
  would otherwise have taken. Rejected because the dialect migration cost lands
  precisely when the shared-Project and sync tickets are hardest.
- **Supabase** — would supply auth and row-level security immediately, at the
  cost of a hosted dependency before the product needs one.
- **A managed auth provider** — less code, but places the identity of a
  privacy-first personal system in a third party during the first slice.

## Consequences

- Local development requires Docker. `npm run db:up` starts Postgres on port
  **5434** — not the default 5432, which was already in use on the development
  machine.
- The dev server runs on port **3517** rather than 3000 for the same reason.
- Sessions are server-side rows; signing out revokes server state rather than
  only clearing a cookie.
- Only the SHA-256 of a session token is stored, so a database disclosure
  cannot be replayed as a live session.
- Every table added later inherits the M06 §5.1 universal object fields already
  modelled on `captures`.

## Reversal conditions

- Revisit **Postgres** if Trekie moves to an embedded or local-first-primary
  storage model where the server is no longer the system of record.
- Revisit **first-party auth** before adding OAuth providers, SSO, or any
  compliance obligation that a dedicated identity provider would discharge more
  safely.
- Revisit **scrypt** if a hosted password service is adopted, or if a threat
  model calls for memory-hard Argon2id.
- Revisit **TanStack Start** only if its server-function model obstructs the
  offline/sync work; that is the assumption most likely to be tested by
  Ticket 41.
