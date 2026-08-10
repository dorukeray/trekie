# Ticket 30 code review

Fixed point: `680e3ed0d0e422dcb7db63dc132f57e8f872ba4d` (pre-ticket worktree
HEAD). The review covered `git diff 680e3ed --` plus the Ticket 30 untracked
files: the notification domain, router, migration, UI component, and E2E.

The requested `/code-review` two-axis process was applied directly because this
tool surface exposed no independent review sub-agents. Standards sources were
the repository `AGENTS.md`, `docs/030826-codex-handoff.md`,
`docs/planning/trekie-v1/HANDOFF.md`, `DESIGN.md`, and the Ticket 30 issue.

## Standards

PASS — no blocking standards findings.

- All database access remains in `api/src/trpc/routers/notifications.ts`; the
  framework-free candidate/timing/suppression rules are in
  `api/src/domain/notifications.ts`.
- Protected procedures and owner predicates guard reads, writes, action
  revisions, and audit events. No client-supplied owner or shared visibility is
  trusted.
- The durable tables carry the M06 universal fields, and notification events
  are appended through the router rather than silently rewriting history.
- UI controls use semantic buttons, labels, focusable disclosure, 44 px
  minimum targets, visible recovery errors, and no live-region interruption for
  low-priority delivery. Active Focus removes the notification center from the
  shell.
- `git diff --check 680e3ed --` passed. A targeted scan found no `any`,
  `@ts-ignore`, `debugger`, debug logging, TODO, HACK, or XXX markers in the
  changed implementation.

Judgement-call notes: the router performs per-notification event reads when
building the inspectable view, and `NotificationView.status` is intentionally
serialized as a string at the API boundary. Neither violates a documented
standard or the current ticket; optimization/typing refinements are future
work, not blockers.

## Spec

PASS — no missing Ticket 30 acceptance requirement found.

- Fixed-event and required-departure candidates carry contextual delivery,
  honest source/reason/target/expiry, and Open Today actions.
- Unresolved calendar conflicts retain source sync state and offer Review
  conflict; impossible plans use neutral wording and offer Rebuild my day.
- Low-priority dropped work is grouped, marked batched, suppressed from the
  active shell during Focus, and learns after two equivalent dismissals without
  suppressing consequential notifications.
- Plan IDs/revisions, expected-revision mutations, stale guards, terminal
  history, and append-only scheduled/delivered/suppressed/acted/dismissed/
  expired events make action state inspectable and auditable.
- The real-browser scenario covers timing, Focus protection, direct rebuilding,
  repeated dismissal, revision changes, and responsive screenshots.

The one adjacent change, local-calendar date extraction in
`api/src/trpc/review-data.ts`, fixes a pre-existing date-boundary regression
exposed by the required full-suite run: persisted `2026-08-10T22:34…Z` events
must appear in the user's local `2026-08-11` Daily Review. It is covered by the
existing failing-first Daily Review E2E and does not expand Ticket 30 behavior.

## Result

No blocking Standards or Spec findings. Full review evidence is captured in
`.omo/evidence/ticket-30/` and the Work Report.
