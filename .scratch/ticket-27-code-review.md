# Ticket 27 code review

Fixed point: `4ceaa7c9140f3db7096915f2ce150de97dd17f0a` (pre-ticket HEAD)
Diff basis: `git diff 4ceaa7c9140f3db7096915f2ce150de97dd17f0a...HEAD` plus the
working-tree Ticket 27 changes, including newly added files.

The repository exposes the `/code-review` instructions but not the parallel
review-subagent launcher in this environment. The two required axes were
therefore executed directly against the same fixed point and issue/spec.

## Standards

No blocking documented-standard violations found.

- Owner predicates are preserved at every commercial query and mutation; the
  client never supplies an owner id.
- Domain date/access rules remain framework-free and are unit-tested.
- Checkout state is explicit, revision-guarded where consequential, and uses
  durable records rather than hidden side effects.
- The UI keeps one primary action, uses labels/roles/live regions, and does not
  interrupt Active Focus.
- The only baseline smell observed is a judgement-call instance of duplicated
  responsive account markup in `web/src/components/app-shell.tsx`; it follows
  the file's existing desktop/mobile shell structure and is not a blocker.

## Spec

No blocking specification findings found.

- Trial eligibility, fourteen-day calculation, exact end date, remaining days,
  and read-only expiry are implemented in `api/src/domain/commercial.ts` and
  `api/src/trpc/routers/commercial.ts`.
- Trial status is rendered on Today only; the focused browser test proves no
  reminder appears during Active Focus.
- Paywall copy exposes annual/monthly prices, renewal/cancellation, included
  fair-use AI, retained data, export, account controls, and the explicit
  no-provider test-mode limitation.
- Failed checkout leaves entitlement unchanged and offers a fresh retry;
  successful checkout is owner/idempotency guarded and navigates to the exact
  saved return path. Settings exposes renewal, amount, interval, cancellation,
  restoration, and receipts.
- The expired route preserves read-only access to the commercial surfaces and
  a retained-data export path. Complete workspace export/deletion remains the
  declared Ticket 29 follow-up, which is now unblocked by Ticket 27 and is not
  silently folded into this slice.

## Verification

- `bun run typecheck` — passed.
- `bun run test` — passed, 373/373.
- `bun run build` — passed for API and web.
- `bun run db:migrate` on a fresh volume — passed through migration 0027.
- `bunx playwright test e2e/commercial.spec.ts --reporter=line` — passed, 1/1.
- `bun run test:e2e` — passed, 71/71.
- `git diff --check` — passed.

Summary: Standards 0 blocking findings; Spec 0 blocking findings.
