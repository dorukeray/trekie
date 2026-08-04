# 22 — Run Project Review when work drifts

**What to build:** The user reassesses unreliable scope or assumptions and explicitly continues, pauses, or ends the Project.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams; 09 — Resolve an open Question with a durable Decision; 10 — Manage a Dependency from blocked to resolved

**Status:** ready-for-agent

**Spec coverage:** M04, M05, M14, M17; US-45

- [ ] Project Review can be entered when scope, assumptions, deadlines, health, Decisions, or next actions become unreliable.
- [ ] Continue requires a valid next action; Pause requires a restart condition or Review date; End requires Completed or Abandoned.
- [ ] The Review shows relevant Questions, Decisions, Dependencies, progress, and current definition of done.
- [ ] No consequential Project status changes before explicit confirmation.
- [ ] An end-to-end test covers Continue, Pause, and End with their required continuity data.
