# 32 — Coordinate shared commitments without exposing personal state

**What to build:** Shared Decisions, Dependencies, assignments, proposals, and conflicts are governed jointly while personal planning stays private.

**Blocked by:** 09 — Resolve an open Question with a durable Decision; 10 — Manage a Dependency from blocked to resolved; 18 — Receive and override an explainable AI plan; 31 — Invite Afşin into one shared Project

**Status:** done

**Spec coverage:** M05, M06, M07, M09, M18; shared-Project authority rules

- [x] Members can create and inspect shared Questions, Decisions, Dependencies, Tasks, assignments, and Activity with actor provenance.
- [x] Assignment, commitment, deadline, priority, and protected shared-state changes require approval from the appropriate affected member or members.
- [x] A shared proposal never exposes the proposing member’s private capacity, Today ranking, Focus notes, or private evidence.
- [x] Concurrent consequential edits show both versions and require explicit resolution instead of last-write-wins overwrite.
- [x] Removing or rejecting a shared proposal leaves accepted state unchanged and preserves the audit trail.
- [x] A two-account end-to-end test proves assignment proposal, approval, rejection, conflict resolution, and private isolation.

**Evidence:** [Ticket 32 Work Report](../../../evidence/ticket-32-work-report.json), [focused two-account E2E](../../../e2e/shared-commitments.spec.ts), [code review](../../../.scratch/ticket-32-code-review.md).
