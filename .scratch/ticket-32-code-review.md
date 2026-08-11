# Ticket 32 code review

Fixed point: `e15f9199ea295af2b71b3a8beabcd80f78c929c7` (Ticket 30 complete,
before Ticket 32 work). The review covered the tracked diff from that fixed
point and the new untracked domain, router, migration, UI, and E2E files.

The requested `/code-review` two-axis process was applied directly because this
tool surface exposed no independent review sub-agents. Standards sources were
the repository `AGENTS.md`, `docs/030826-codex-handoff.md`,
`docs/planning/trekie-v1/HANDOFF.md`, `DESIGN.md`, the Ticket 32 issue, and the
referenced M05/M06/M07/M08/M09/M17/M18/M19 material.

## Standards

PASS — no blocking standards findings.

- Framework-free shared commitment transition and validation rules live in
  `api/src/domain/shared-commitments.ts`; database access remains in the
  protected `api/src/trpc/routers/shared-commitments.ts` router.
- Every coordination read and mutation derives ownership and membership from
  the authenticated session. The API serializes shared Project state only; it
  does not return personal Today, capacity, Focus notes, Reviews, private
  Notes, behavioral patterns, or life context.
- Proposal and audit rows carry the M06 universal fields. Revision checks,
  explicit affected-member approval, append-only audit events, project
  activity, and conflict records preserve attribution and history instead of
  overwriting consequential state.
- The UI uses semantic headings, labelled controls, status text, keyboard
  reachable actions, 44 px controls, explicit retry/offline messaging, and
  readable pending/revoked/permission-denied/private/empty states. Mutation
  controls are disabled offline and never silently retry a consequential
  change.
- `git diff --check e15f9199ea295af2b71b3a8beabcd80f78c929c7` passed. A targeted
  scan of the Ticket 32 implementation found no `any`, `@ts-ignore`,
  `debugger`, debug logging, TODO, HACK, or XXX markers.

The existing project/task/question/dependency routes received only the
minimal shared-activity and revision hardening needed to make coordination
history attributable and stale guards meaningful. Pre-existing
`.codebase-memory` and `AGENTS.md` changes were intentionally excluded from
the review and commit.

## Spec

PASS — no missing Ticket 32 acceptance requirement found.

- Shared Tasks, assignments, Questions, Decisions, Dependencies, activity,
  and active membership are visible through a shared coordination surface;
  personal planning remains outside the response and the UI privacy copy
  states that boundary.
- Assignment, commitment, deadline, priority, and protected-state proposals
  carry recommendation/reason/effect/reversal context and require explicit
  affected-member approval where applicable. Reject and withdraw leave the
  accepted state unchanged while retaining audit history.
- Concurrent edits use expected project/task/proposal revisions. A stale
  approval becomes a durable conflict showing accepted and proposed versions;
  the user must choose Keep accepted or Apply proposed.
- The real two-account journey proves assignment approval, rejection,
  concurrent deadline conflict and resolution, synchronized member views,
  private Note isolation, and the protected member mutation boundary.

## Result

No blocking Standards or Spec findings. Full evidence is captured in the
Ticket 32 Work Report and visual-QA record.
