# Ticket 16 Code Review

Date: 2026-08-04

Scope reviewed:
- `api/src/domain/knowledge.ts`
- `api/src/domain/knowledge.test.ts`
- `api/src/trpc/routers/knowledge.ts`
- `api/src/trpc/router.ts`
- `api/src/db/schema.ts`
- `api/drizzle/0015_nasty_meteorite.sql`
- `web/src/components/contextual-notes.tsx`
- `web/src/routes/notes/index.tsx`
- `web/src/routes/topics/$topicId.tsx`
- `web/src/routes/projects/$projectId.tsx`
- `web/src/routes/focus.tsx`
- `web/src/routeTree.gen.ts`
- `e2e/topic-search.spec.ts`
- Ticket/handoff/evidence docs

Findings:
- No remaining blocking findings.

Fixed during review:
- Search UI claimed Topics were searched while the API only searched Notes,
  Questions, and Projects. Fixed by adding Topic knowledge items to the search
  corpus and unit/E2E coverage for exact Topic search.
- Topic bundles previously included all matched Questions as "Current
  Questions." Fixed by filtering to open/researching Questions and adding a unit
  test that answered Questions are omitted.

Verification after fixes:
- `bun run typecheck` passed.
- `bun run test` passed 310/310.
- Reset migration 0000 through 0015 passed.
- `bunx playwright test e2e/topic-search.spec.ts` passed 1/1.
- `bun run test:e2e` passed 53/53.
- `bun run --filter @trekie/web build` passed.
- `git diff --check` passed.
