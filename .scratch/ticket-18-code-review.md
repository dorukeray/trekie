# Ticket 18 Code Review

Fixed point: `584c1cafad23f1a142bf48e05d5b757327bc4c34`.

Scope reviewed:

- `api/src/domain/plan-explainability.ts`
- `api/src/domain/plan-explainability.test.ts`
- `api/src/trpc/routers/plans.ts`
- `web/src/components/today-build-form.tsx`
- `web/src/components/plan-explainability.tsx`
- `web/src/routes/today.tsx`
- `e2e/replan.spec.ts`
- `docs/planning/trekie-v1/issues/18-explainable-ai-plan.md`
- `docs/evidence/ticket-18-work-report.json`
- Ticket 18 screenshots under `.scratch/ticket-18-*.png`

## Standards

PASS. No blocking standards findings remain.

Notes:

- The final review found a readability issue in the `acceptTodayPlan` stale guard indentation and inline awaited fingerprint expression. It was fixed by extracting `currentFingerprint` before the stale check.
- `git diff --check` passed for the Ticket 18 code paths.
- The existing Today route/router files remain large because prior tickets already concentrated Today planning behavior there. No new unrelated refactor was taken in this fix-session.

## Spec

PASS. No blocking spec findings remain.

Verified:

- Manual fallback is explicit and honest: the API can create a `manual_fallback_engine` proposal, the UI labels it as `Manual fallback proposal`, and E2E accepts it without claiming external AI success.
- Proposal metadata records a complete input fingerprint covering accepted basis, capacity, main outcome/current task, Project health, eligible ready actions, schedule/capacity summary, and overrides.
- Acceptance recomputes the fingerprint and rejects stale proposals before superseding accepted plans.
- UI consumes the server-computed stale flag and disables `Accept changes` until recalculation.
- E2E proves protect, exclude, and reorder alter the proposed schedule and rejection leaves the accepted schedule unchanged.
- Explicit acceptance and undo remain the only paths that mutate accepted plan state.

## Gates Referenced

- `bun run --filter @trekie/api test -- src/domain/plan-explainability.test.ts src/domain/plan.test.ts` passed 46/46.
- `bun run typecheck` passed.
- `bun run test` passed 325/325.
- `bunx playwright test e2e/replan.spec.ts --reporter=line` passed 7/7.
- `bun run test:e2e` passed 56/56 after an unrelated transient inbox-processing failure was rerun and then the full suite was rerun green.
- `bun run --filter @trekie/web build` passed with the existing large-chunk warning.

