# Ticket 41 code review

## Fixed point and invocation

- Fixed point: `5755324b1bc0c5ece41ebdf1561435b25497091a` (`feat: operate continuity loop accessibly`).
- Reviewed scope: the staged Ticket 41 paths, using `git diff --cached 5755324b1bc0c5ece41ebdf1561435b25497091a -- <Ticket 41 paths>`.
- Binary hygiene check: `git diff --cached 5755324b1bc0c5ece41ebdf1561435b25497091a --check` passed with no output.
- Native independent reviewer/subagent dispatch was not exposed by this session's tool surface; this is the direct two-axis review record.

## Standards axis — PASS

- Domain rules are framework-free and covered by focused Vitest tests.
- Zod validation is used at the tRPC trust boundary; protected procedures derive ownership from the authenticated session.
- Continuity mutations, conflicts, and reads are owner-scoped; client payloads do not select another owner.
- Idempotency keys are durable and replay returns the original result rather than duplicating Capture, Note, Focus, or Session-close state.
- Revision checks protect consequential state. During review, the local-apply replay bypass was removed so an already newer server edit remains an explicit conflict rather than being silently overwritten.
- The browser queue, recovery labels, and conflict UI use the existing shell/design tokens, semantic status text, and accessible action targets.
- The migration is generated from the schema, and the implementation remains within the Ticket 41 vertical slice.

One non-blocking judgement call is the size of `api/src/trpc/routers/continuity.ts`: it keeps the synchronization ledger and four supported mutation families in one deliberately narrow seam. Splitting it would add abstraction without changing this ticket's contract.

## Spec axis — PASS

- Offline Capture, Note editing, Active Focus, interruption capture, and Session completion queue locally before the UI reports local success.
- Reconnect drains pending records, exposes failed records, and uses server-side idempotency to prevent duplication.
- Stale consequential changes expose scope, revision, and server update time and cannot silently overwrite accepted state.
- Conflicting edits show both local and server versions and require Keep server or Apply my version.
- Recovery restores the last safe Focus/draft snapshot and labels unsynchronized data as pending or failed rather than fully saved.
- Real-surface Playwright tests cover offline/reconnect, failed retry, duplicate prevention, stale rejection, conflict resolution, and return.

## Finding

No blocking findings remain.

## Pre-existing follow-up

- Production Vite emits the existing non-fatal large-main-chunk warning (about 889.5 kB).
- A repository-wide `bunx tsc --noEmit -p tsconfig.json` still reports unrelated pre-existing E2E typing errors in the files listed in the acceptance matrix; API/web package typechecks pass.
- Playwright's development server emits the existing `FORCE_COLOR`/`NO_COLOR` warning.
