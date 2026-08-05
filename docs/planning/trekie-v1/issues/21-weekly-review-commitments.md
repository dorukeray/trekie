# 21 — Govern commitments with Weekly Review

**What to build:** Process, Understand, Decide, Plan, and Improve leave explicit commitments and one operational experiment.

**Blocked by:** 13 — Process Inbox with governed classification; 18 — Receive and override an explainable AI plan; 20 — Close the day with Daily Review

**Status:** done

**Spec coverage:** M04, M05, M14, M17; US-44, US-46

- [x] Weekly Review runs Process, Understand, Decide, Plan, and Improve in order and can resume between stages.
- [x] Inbox items and Projects without valid next actions are resolved or explicitly deferred within the Review.
- [x] Active, Paused, Dropped, Waiting, Blocked, and at-risk commitments become explicit user decisions.
- [x] The accepted weekly plan reflects capacity, fixed constraints, protected commitments, and one Main direction.
- [x] Exactly one operational experiment remains prominent for the coming week.
- [x] An end-to-end test proves all five stages, interruption recovery, Project governance, and experiment selection.

## Completion evidence

- Durable owner-scoped Weekly Review state, Process-item snapshots, commitment snapshots, revision checks, and migration 0020 are implemented.
- Weekly Review is available at `/weekly-review` with accessible staged controls, loading/error/reload recovery, and committed readback.
- Focused browser evidence: `e2e/weekly-review.spec.ts` (1/1).
- Full verification and review evidence: `docs/evidence/ticket-21-work-report.json` and `.scratch/ticket-21-code-review.md`.
