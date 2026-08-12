# Ticket 39 code review

Fixed point: `67385f6fd3a29d2d46b0bb697ffff22262c23f28` (task-start HEAD).

Read-only checks:

- `git diff HEAD --check`
- `bun run typecheck`
- `bun run test`
- `bun run build`
- final focused and full Playwright runs recorded in this directory

The active tool surface exposed no `multi_agent_v1`, `multi_agent_v2`, or
`spawn_agent` reviewer tool. The two required axes below were therefore run as
separate read-only passes against the implementation diff, Ticket 39, HANDOFF,
M05/M09/M10/M18/M19/M20, and the local AGENTS instructions. This is recorded
as an environment limitation rather than presented as a subagent result.

## Standards

Verdict: PASS with pre-existing follow-ups.

- `MobileSheet` provides a reusable typed dialog primitive with a labeled
  `role="dialog"`, `aria-modal`, explicit close, Escape/backdrop dismissal,
  background scroll lock, first-focus behavior, Tab wrapping, and return-focus
  restoration. The notification sheet has the same behavior because its
  existing desktop inline surface also needs the mobile adaptation.
- Mobile navigation exposes exactly the five M10 primary actions; Inbox,
  Agent Inbox, settings, and notifications are reachable through labeled
  secondary navigation. Desktop navigation remains intact.
- The new Agent Inbox route uses the protected existing `agentMcp.getCenter`
  query with the authenticated user context. No client-supplied owner,
  Project, status, priority, deadline, or visibility was introduced, and no
  schema or migration change was needed.
- Existing consequential mutations remain explicit and revision guarded; the
  mobile work changes composition and dismissal behavior without introducing
  automatic plan, Project, Focus, or Agent state changes.
- New and changed controls retain the existing 44 px target convention, with
  the floating Capture action at 52 px. `100dvh`, safe-area padding, and
  `overflow-x: hidden` address narrow orientation without changing data rules.
- The generated route tree was refreshed after adding `/agent-inbox`; no
  unrelated files are part of the Ticket 39 scope.

Pre-existing follow-ups: the production web bundle still emits the existing
Vite warning for a minified chunk above 500 kB. The development React Grab
inspector can cover a mobile click in dev mode; the Ticket 39 test removes only
that development-only overlay before exercising the real submit action. Neither
issue changes the production surface.

## Spec

Verdict: PASS for all six Ticket 39 acceptance bullets.

- The real 375 px continuity journey covers Capture → Project → Today → Focus
  preparation → Active Focus → Blocked → intervention → close → Resume after
  reload → Replan proposal → explicit acceptance → reload.
- Full-height labeled sheets are asserted by live bounding boxes, and safe
  dismissal/return behavior is asserted by focus checks and Escape. The
  notification scenario also proves the desktop breakpoint remains operable
  after opening and closing the responsive panel.
- Project Review is verified as a full-height mobile sequence, while Replan
  Before/after content is verified to stack vertically at 375 px. The same
  journey checks no horizontal overflow.
- Agent Inbox inspection/rejection proves immutable source text, editable
  proposal presentation, owner decision, and absence of the private Project
  purpose from the member-facing surface.
- The five primary mobile actions and 44 px target classes are covered by the
  live DOM and fresh captures at 375/768/1280.
- Full applicable regression is green: 426 API Vitest tests and 85 real
  Playwright tests.

No blocking Standards or Spec findings remain.
