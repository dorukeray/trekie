# 24 — Connect Projects to Goals and Areas

**What to build:** Projects can advance Goals and belong to Areas without making abstract hierarchy compete with executable work.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams; 23 — View Artifact-first Progress

**Status:** done

**Spec coverage:** M05, M06, M14, M17; US-25, US-49, US-70

- [x] The user can create a Goal with desired result, reason, success criteria, time horizon, and status, then link Projects to it.
- [x] A Project can belong directly to an Area or inherit an Area through its Goal, with the relationship shown explicitly.
- [x] Goal and Area progress derives from Project evidence rather than app activity or arbitrary completion percentages.
- [x] Goals and Areas remain inspectable from their own surfaces but do not appear on Today without an executable Project or Task.
- [x] Archiving or pausing hierarchy never silently changes linked Project commitments.
- [x] An end-to-end test proves creation, linking, derived evidence, Today isolation, and lifecycle changes.

**Evidence:** `docs/evidence/ticket-24-work-report.json`; focused browser proof
`e2e/goals-areas.spec.ts`; fresh visual captures in
`.scratch/ticket-24-visual/`; review `.scratch/ticket-24-code-review.md`.
