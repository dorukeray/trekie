# Ticket 24 `/code-review`

Fixed point: `72fab69` (Ticket 23)

Diff scope: Ticket 24 Goal/Area schema and migration `0023`, owner-scoped
hierarchy queries and mutations, Project relation fields, Goals/Areas routes and
forms, Project hierarchy panel, progress derivation, focused domain tests, and
browser evidence.

## Standards

Pass. The domain rules are framework-free and tested before the UI. API inputs
are Zod-validated, writes remain behind tRPC, and every hierarchy read filters
by the authenticated owner and soft-deletion boundary. Status and relation
mutations use the existing revision plus compare-and-set pattern, while
Project-link writes update only the explicit relation fields and timestamp; they
do not touch Project status, Next Action, Tasks, or Today plans. The migration
uses the universal object fields and owner foreign keys, and the web surfaces
reuse AppShell, design tokens, labeled controls, visible text status, recoverable
alerts, and 44px action targets.

The root parallel build still reports the repository's pre-existing API
browser-target `tls`/`perf_hooks` failure; the required web production build
passes. No unrelated build workaround or ticket scope was added.

## Specification

Pass. A Goal stores desired result, reason, time horizon, success criteria, and
status, and can be linked to Projects. A Project can also carry an independent
direct Area relation; when it has no direct Area, the data layer derives the
Goal's Area and the UI labels the relation as inherited. Goals and Areas remain
separate inspectable surfaces and are omitted from Today, while linked Project
evidence remains visible on their cards and detail pages.

Progress is derived from linked Project lifecycle status, valid Next Actions,
and recorded Artifacts only; no activity count or arbitrary percentage is used.
Pausing a Goal or archiving an Area changes only that hierarchy object's status,
and the browser journey verifies the linked Project remains Active with its
Next Action. Empty, validation-recovery, missing-object, direct/inherited, and
stale-save error paths are represented in the implementation and focused
journey.

No blocking standards or Ticket 24 specification finding remains.

## Verification reviewed

- `bun run --filter @trekie/api test -- src/domain/goals-areas.test.ts` — 4/4
- `bun run typecheck` — API and web pass
- `bun run test` — 360/360
- Full-reset migration 0000→0023 — pass
- `bun run --filter @trekie/web build` — pass; existing large-chunk warning
- `bun run build` — web passes; documented pre-existing API browser-target failure
- Focused E2E `e2e/goals-areas.spec.ts` — 2/2
- Full E2E `bun run test:e2e -- --reporter=line` — 63/63
- Fresh visual captures reviewed at 375/768/1280 for Goals, Areas, and Project

The required review was performed directly because no independent subagent tool
is exposed in this session.
