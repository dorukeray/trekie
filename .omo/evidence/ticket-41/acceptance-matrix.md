# Ticket 41 acceptance matrix

All browser scenarios ran against the real Bun API, Vite web server, Postgres
on port 5434, and Chromium. No mocked UI state was used.

| Criterion | Exact scenario and invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Blockers | Read issue files 06, 07, 14, and 31 and their checklists before implementation. | Each reports `Status: done`; all blocker checkboxes are complete. | `blockers-verification.log` |
| Framework-free rules | `bunx vitest run api/src/domain/continuity.test.ts` | 4/4 tests pass for duplicate replay, stale scope, conflict versions, and recovery language. | `domain-final.log` |
| Offline local persistence | `bunx playwright test e2e/ticket-41-offline-continuity.spec.ts -g "offline Focus, interruption Capture, and close reconnect once and return" --reporter=line` (included in the final focused run) | 1/1; offline Focus notes, interruption Capture, and close return through a visible “saved on this device” state, then reconnect and return. | `playwright-focused-final.log` |
| Reconnect and pending/failed state | `bunx playwright test e2e/ticket-41-offline-continuity.spec.ts -g "failed reconnect remains visible" --reporter=line` (included in the final focused run) | 1/1; failed synchronization is visible, Mark for retry and Synchronize now recover it, and Inbox has one item. | `playwright-focused-final.log` |
| Duplicate prevention | First focused scenario plus exact durable request replay in `ticket-41-offline-continuity.spec.ts`. | HTTP response contains `duplicate`; the interruption Capture count remains exactly 1. | `playwright-focused-final.log` |
| Stale consequential action | `bunx playwright test e2e/ticket-41-offline-continuity.spec.ts -g "stale offline Focus transition" --reporter=line` (included in the final focused run) | 1/1; “This change is stale.”, affected Active Focus scope, Server revision, and Keep server version are visible; newer server state is not overwritten. | `playwright-focused-final.log` |
| Conflicting consequential edits | `bunx playwright test e2e/ticket-41-offline-continuity.spec.ts -g "two devices show both Note versions" --reporter=line` (included in the final focused run) | 1/1; both local/server versions are visible, Apply my version is required, and reload shows the explicitly chosen local version. | `playwright-focused-final.log`; `visual/conflict-resolution-375.png` |
| Ownership/privacy | Read-only review of protected `continuity.syncChange`, `getState`, and `resolveConflict` plus the two-browser same-owner scenarios. | Server derives owner from session and scopes ledger/conflicts by owner; no client-supplied owner is accepted. | `code-review.md` |
| Recovery return surface | Offline Focus close and Note reload scenarios above. | Focus returns to “Where you left off”; Note draft recovers with local synchronization language and survives explicit resolution/reload. | `playwright-focused-final.log` |
| Responsive visual QA | `bunx playwright test e2e/ticket-41-visual.spec.ts --reporter=line` | 2/2; 375/768/1280 captures pass no-horizontal-overflow assertions. | `playwright-visual-final.log`; `visual-qa.md`; `visual/*.png` |
| Full API tests | `bun run test` | 39 files, 430/430 tests pass. | `api-final.log` |
| Package typechecks | `bun run typecheck` | API and web checks pass. | `typecheck-final.log` |
| Production build | `bun run build` | API and web builds pass. | `build-final.log` |
| Schema/migration | `bun run db:generate && bun run db:migrate` | No pending generated schema changes; migration completes successfully. | `migration-final.log` |
| Full real-surface E2E | `bun run test:e2e` | 95/95 Playwright tests pass. | `playwright-full-final.log` |
| Diff hygiene | `git diff --cached 5755324b1bc0c5ece41ebdf1561435b25497091a --check` | No whitespace errors. | `diff-check-final.log` |

## Explicit pre-existing follow-up

`bunx tsc --noEmit -p tsconfig.json` remains red only in unrelated existing E2E
files (`agent-future-items.spec.ts`, `agent-report-continuity.spec.ts`,
`agents-mcp.spec.ts`, `mobile-continuity.spec.ts`,
`shared-agent-report.spec.ts`, `ticket-37-security-support.ts`, and
`weekly-review.spec.ts`). The Ticket 41 package typechecks and all full runtime
tests pass; unrelated typing cleanup is not part of this ticket. The build's
existing Vite warning about an approximately 889.5 kB main chunk and the
development `FORCE_COLOR`/`NO_COLOR` notice are also recorded in the review.
