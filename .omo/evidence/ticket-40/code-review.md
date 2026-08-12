# Ticket 40 code review

## Review boundary

Fixed point: `cec1704a6386a1ebbbd426f81a9247c252a04ada` (`feat: add mobile continuity loop`).
The review inspected the committed Ticket 40 diff from that fixed point using
`git diff cec1704a6386a1ebbbd426f81a9247c252a04ada...HEAD` against the Ticket
40 commit,
the exact issue, `HANDOFF.md`, AGENTS.md, and the applicable M09, M10, M18,
M05, and M20 design/decision guidance. Unrelated dirty-worktree changes under
`.scratch`, `.codebase-memory`, and Ticket 39 evidence were excluded from the
review and will not be committed.

The active session exposed no native `multi_agent_v1`/`multi_agent_v2` or
independent reviewer tool. The two required review axes were therefore
performed directly against the scoped diff and recorded here rather than
claiming an unavailable independent dispatch.

## Standards and maintainability axis — PASS

- The change is narrow: one reusable polite live-announcer component, shell
  skip/main landmarks, continuity-state announcements, grouped-choice focus and
  touch affordances, sync recovery feedback, and real-surface tests.
- Existing owner-scoped tRPC mutations and durable state are reused; no API,
  schema, auth, or privacy boundary was widened.
- The visual timer is explicitly excluded from per-second announcements and
  milestone/time-up text is announced separately, avoiding a noisy screen-reader
  stream while preserving timer state.
- Existing `role="alert"` error surfaces remain intact; the new notes-sync
  state exposes saving, success, and recovery failure text instead of silently
  swallowing the failure.
- Labels, headings, landmark names, `aria-current`, focus-visible styling, and
  the 44px token-based target sizing are expressed in the real DOM/CSS surface.
- Reduced-motion behavior remains global and token-based; the new work does not
  introduce a one-off animation or a color-only state cue.
- The existing `e2e/ai-activity.spec.ts` change only updates a locator to use
  the newly associated accessible label; it does not weaken coverage.

## Ticket/spec axis — PASS

- Today, Focus prep, Active Focus, Blocked, completion, Resume, and Replan are
  traversed by keyboard in `e2e/accessibility-continuity.spec.ts`.
- The test asserts the skip-link/main-landmark route, visible focus, semantic
  roles/names, action keyboard reachability, grouped-choice target geometry,
  mode announcements, timer announcement policy, sync error recovery, reduced
  motion, explicit Return to Today, proposal acceptance, and the final return
  to Focus preparation.
- The visual test covers the authenticated real surface at 375, 768, and 1280
  CSS pixels and asserts no horizontal overflow before each capture.
- The final full E2E suite, Vitest suite, typecheck, build, and migration gates
  are green; exact command output is linked from the acceptance matrix.
- No Ticket 40 requirement calls for a new domain invariant or schema/API
  surface, so no speculative backend work was added.

## Findings

No blocking findings.

Pre-existing follow-up: the production web build still emits the existing
non-fatal warning for the 870kB minified JavaScript chunk. The session also
emitted normal `FORCE_COLOR` and dev React Grab tooling noise; neither changed
the browser result. Independent reviewer dispatch was unavailable as noted
above.
