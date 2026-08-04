# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack and commands

Implementation began with Ticket 01. The stack is recorded in
[`docs/decisions/0001-v1-application-stack.md`](./docs/decisions/0001-v1-application-stack.md)
and the API/client separation in
[`docs/decisions/0002-api-client-separation.md`](./docs/decisions/0002-api-client-separation.md):
a bun-workspaces monorepo with **`api/`** (Bun + tRPC + better-auth + Drizzle
+ Postgres 17 via Docker), **`web/`** (Vite + TanStack Router SPA + TanStack
Query + tRPC client), **`docs/`** (working documents), and **`www/`** (marketing
site, TBD). **Vitest** for domain tests, **Playwright** for the end-to-end seam.

```bash
bun install
bun run db:up        # Postgres on port 5434 (not 5432 — that port is taken)
bun run db:migrate
bun run dev          # API on http://localhost:3518 + web on http://localhost:3517

bun run typecheck    # tsc --noEmit, both packages
bun run test         # Vitest domain tests (api)
bunx vitest run api/src/domain/capture.test.ts   # a single test file
bun run test:e2e     # Playwright; starts both dev servers, needs Postgres up
bunx playwright test -g 'persists verbatim'  # a single e2e test
bun run build
```

Ports 5434, 3517, and 3518 are deliberate: 5432 and 3000 are commonly already
taken. The web dev server proxies `/api` and `/trpc` to the API, so the
browser only ever talks to the web origin — cookies work same-origin in dev.

After changing `api/src/db/schema.ts`, run `bun run db:generate` then
`bun run db:migrate`. After adding or renaming a route file in `web/`, run
`bun run generate-routes` (inside `web/`: `bun run --filter @trekie/web generate-routes`).

The AI provider, billing provider, and deployment platform remain
**deliberately unfrozen**. Do not infer them; follow the Technical Decision
rule below when a ticket forces one.

### Layer boundaries

- `api/src/domain/` — framework-free rules and invariants. No database, no React.
  This is where behavior gets unit-tested.
- `api/src/db/` — Drizzle schema, client, migration runner.
- `api/src/trpc/` — tRPC routers; **the only code that touches the database**.
  Ownership always comes from the session via `protectedProcedure`, never from
  client-supplied data.
- `api/src/auth.ts` — better-auth: cookie sessions (first-party, same-site),
  `crossSubDomainCookies` once `COOKIE_DOMAIN` is set for a real domain.
- `web/src/routes/`, `web/src/components/`, `web/src/lib/` — SPA UI; data via
  the tRPC options proxy (`queryClient.fetchQuery` in loaders, mutations via
  `trpcClient`), auth via the better-auth client.

## Source-of-truth hierarchy

Read in this order; higher authority wins on conflict:

1. `docs/CONSTITUTION.md` — product purpose and promise (31 sections; §7 fixes the product vocabulary).
2. `docs/PRODUCT-DESIGN-BIBLE.md` — canonical index into `docs/product-design-bible/01..20-*.md`. Governs interaction design and product behavior. Read only the modules in scope.
3. The assigned ticket under `docs/planning/trekie-v1/issues/` — governs the current slice.
4. Accepted technical Decisions and ADRs — govern implementation architecture.

Tickets reference design modules by **M-code** (M01–M20, matching the numbered bible module) and user stories by **US-code**. Both resolve through the traceability map in `docs/product-design-bible/02-user-stories.md#user-story-traceability`.

`docs/grill-01.md` is a critique artifact, not a specification — it explains *why* the design was narrowed. It has no authority.

**On conflict:** do not silently choose. Preserve the higher-authority product meaning, report the conflict as an open Question or blocker, and propose the smallest reversible resolution.

## The work: ticket-driven vertical slices

`docs/planning/trekie-v1/HANDOFF.md` is the operating manual for implementation agents — read it fully before touching a ticket. Summary of what it binds you to:

- **Work only the frontier.** A ticket starts only when every ticket in its **Blocked by** field is `done`. Status `ready-for-agent` means "specified", not "unblocked". Ticket 01 is currently the only unblocked ticket; recalculate the frontier from blockers after each completion. Ticket number alone never grants permission to start.
- **One ticket = one vertical slice** through durable state, application behavior, UI, permissions/privacy boundary, applicable empty/loading/error/recovery/stale/offline/return states, automated verification, and manual use through the real surface. Never split a ticket into separate "database", "API", "frontend", "tests" deliverables.
- **Keep the slice narrow.** No prebuilding later tickets, no speculative abstraction, no unrelated cleanup. Discovered work becomes a reported *future item*, not scope creep.
- **Never revert work you did not author.** Other agents and the user edit concurrently; re-read overlapping files before editing.
- Only the assigned agent edits its ticket's status and checkboxes. Statuses: `ready-for-agent`, `in-progress`, `blocked`, `done`.

Every ticket ends with a structured JSON **Work Report** (schema in `HANDOFF.md`, normative version in `docs/product-design-bible/08-mcp-work-report-gateway.md#normative-input-schema`). Until Ticket 33 lands the MCP tool, return it manually to the coordinator. No secrets, no raw prompt transcripts, no source dumps.

## Core mechanism — the invariant chain

Everything in the product serves one continuity loop:

> Capture → Project → Today → Focus → Session close → Resume → Finish

The invariants (from M03) are the thing to protect when implementing anything:

1. Capture may exist without commitment.
2. Active commitment belongs to a Project, or is an explicitly standalone Task.
3. Every active Project has exactly one **valid** next action (validity rules in M06 §5.4).
4. Today selects only executable work, and never shows the entire system.
5. Focus begins with an intended output and a first action.
6. Every ended Focus session records a result.
7. Every unfinished Focus session produces a remaining issue, next action, and restart summary.
8. A Project completes only with a recorded result and disposition of unfinished work.

## Domain model

`docs/product-design-bible/06-data-model.md` is the authority — ~35 entities with required fields, lifecycles, and an ER diagram. Structural rules that are easy to violate accidentally:

- Every object carries: stable id, owner, visibility (private|shared), shared-Project id when shared, timestamps, lifecycle status, **origin** (user | import | integration | AI draft), revision metadata, soft-deletion timestamp.
- Decisions are **immutable**; correction/reversal/supersession creates a *linked* Decision.
- Captures retain provenance after conversion into Task/Note/Project.
- AI proposals are persisted records, never hidden side effects.
- A Plan revision supersedes the prior accepted Plan without destroying it.
- Work Reports are immutable provenance; later interpretation is recorded separately.

**Consequential data** (M06 §5.5) — Goal/Project/Task status and deadlines, accepted Today plan, recorded Decisions, external calendar events, public Artifact state, subscription state, and any deletion/merge/share/communication — can never be committed by AI without explicit approval at the moment of change.

## Frozen product constraints

Not suggestions. Violating these is a product defect, not a style choice:

- Desktop-first, responsive mobile companion. One primary action per screen.
- No dashboard-first experience. No dense widget grid. No permanent AI chat sidebar — AI appears contextually.
- Familiar productivity terminology (constitution §7). No fantasy visuals, no shame mechanics.
- No arbitrary customization initially. No auto-changing consequential data.

## AI, privacy, and the agent boundary

**AI:** drafts, recommends, explains, proposes. Every proposal surfaces recommendation, reason, evidence, effect, and reversal. Proposals stay editable until accepted; accepted reversible actions stay undoable and audited. **Every core action has a complete manual path** — AI unavailability must never block the user.

**Privacy:** content is private by default. Personal Today, capacity, Focus details, Reviews, private Notes, behavioral patterns, and life context are private. Objects become shared only by explicit promotion into a shared Project, and shared membership never exposes another member's personal space.

**MCP is ingestion-only in V1** (M08): exactly one model-facing tool, `trekie_submit_work_report`. No Resources, Prompts, search, read tools, or subscriptions. Coding agents report repository work *to* Trekie and never read or manage Trekie state. Agents do not choose Project, Task, Goal, owner, status, priority, deadline, or visibility — Trekie correlates privately. Agents receive only a durable intake receipt. Retry with the same idempotency key returns the original receipt. Agent-reported priority is evidence, never accepted priority.

## Testing

The **highest test seam** is one deterministic end-to-end journey:

> Capture → Project → Today → Focus preparation → Active Focus → Blocked → intervention → Session completion → Project resume → Replanned Today → next Focus

Use the canonical Trekie fixture: main outcome "finalize Trekie product architecture"; current Task "define the Focus interaction"; blocker "scope is unclear"; session result "meaningful progress"; next action "specify blocked-session interventions".

Good tests observe user-visible behavior, durable state, or an external contract; use domain vocabulary; prove **both** the intended transition **and** the prohibited silent mutation; cover failure/recovery wherever continuity can be lost; and check accessibility via roles, names, focus order, announcements, and non-pointer alternatives. Avoid coupling to private functions, exact generated wording, or layout internals unless the acceptance contract depends on them.

A ticket is `done` only when its behavior works through the real user-facing or external-contract surface, durable state survives reload/restart, targeted + full applicable tests and build pass, and no test was deleted or weakened. Static screenshots and mocked component states do not satisfy an end-to-end ticket.

## Technical Decision rule

When a ticket hits an unfrozen technical choice:

1. Choose only what the current slice requires.
2. Prefer reversible, locally testable choices.
3. State alternatives and consequences.
4. Record long-lived or high-blast-radius choices as durable technical Decisions.
5. Stop for user review if the choice materially changes product behavior, cost, security, privacy, deployment, or the shape of later tickets.

Do not turn architecture selection into an unbounded preliminary platform project.

## Blocker protocol

Stop broad work, preserve completed work and evidence, mark the ticket `blocked`, name the exact missing Decision/dependency/permission/external state/failing invariant, explain what can still proceed safely, and submit a Work Report. Do not start a downstream ticket or invent Trekie state to work around the blocker.

## Design system essentials

`docs/product-design-bible/10-design-system.md` is the authority. Base unit 4 px; spacing scale 4/8/12/16/24/32/48/64. Type scale 13/14/16/18/24/32/40 px, base 16 px on both desktop and mobile, minimum supporting text 13 px, line height 1.45 UI / 1.6 long-form. Control radius 8 px, card radius 12 px. Borders group before shadows. Critical color is reserved for destructive or genuinely time-critical conditions — never for overdue volume — and status meaning always carries text or iconography, never color alone.
