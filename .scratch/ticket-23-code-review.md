# Ticket 23 `/code-review`

Fixed point: `6f4ed9f` (Ticket 22)

Diff scope: Ticket 23 domain rules, migration `0022`, progress event
integrations, Progress route, Skill evidence mutation, tests, and handoff
artifacts.

## Standards

Pass. The new domain module is framework-free and small, API inputs use Zod,
and the database access remains inside tRPC routers/data helpers. Progress
records are owner-scoped and idempotent; Skill writes use owner plus revision
checks and reject a missing explicitly selected Skill. The route preserves the
existing AppShell, responsive utility classes, accessible labels, and the
secondary navigation convention. The implementation stays within the Ticket
23 seams; no unrelated refactor was introduced.

One existing repository limitation remains outside this ticket: the combined
API/browser-target production build reports the known `tls`/`perf_hooks`
browser-target error, while the web production build passes.

## Specification

Pass. Progress renders Artifacts and Completed Projects before Momentum, Skills,
and XP detail. The event vocabulary includes meaningful Focus, Project
advancement/completion, return, scope reduction, Decision, Artifact, Review,
and Recovery progress, with a user-readable explanation for every XP event.
Task creation and app opening have no event path. Momentum declines by a small
bounded daily amount, does not reset destructively, and Recovery progress is a
positive preserved state. Skills require concrete evidence references. Active
Focus has no Progress navigation or gamification copy. The focused browser
journey proves the prohibited/allowed XP boundary, Artifact prominence,
Momentum change, Skill evidence, and reload durability.

No blocking standards or Ticket 23 specification finding remains.

## Verification reviewed

- `bun run typecheck`
- focused Progress domain tests: 4/4
- full Vitest suite: 356/356
- focused Progress E2E: 1/1
- full Playwright suite: 61/61
- isolated full-reset migrations: 0000→0022
- `bun run --filter @trekie/web build`
- visual inspection of `.scratch/ticket-23-progress.png`
