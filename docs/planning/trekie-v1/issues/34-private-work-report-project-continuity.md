# 34 — Turn a private Work Report into Project continuity

**What to build:** Trekie privately correlates a Report, preserves the immutable original, and shows its separate interpretation in Agent Inbox.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams; 33 — Pair an agent and submit one receipt-only Work Report

**Status:** done

**Spec coverage:** M05, M06, M07, M08, M19; US-75, US-80, US-81

- [x] An accepted Work Report remains immutable while correlations and interpretations are separately inspectable and auditable.
- [x] Trekie can correlate to one private Project, identify several candidates internally, or place the Report in Unmatched without another agent call.
- [x] Agent Inbox distinguishes original Report, interpretation, pending state, Unmatched state, and applied or proposed outcomes.
- [x] Only explicitly enabled low-risk behavior may append Activity, update last progress, link evidence, or create an uncommitted draft.
- [x] The agent receives no correlation, interpretation, notification, priority, approval, or Project change outcome.
- [x] An end-to-end test proves accepted intake, private correlation, Activity, Unmatched recovery, and agent non-disclosure.

**Evidence:** [ticket-34-work-report.json](../../evidence/ticket-34-work-report.json) — full e2e suite 77/77 pass, vitest 408/408, typecheck + web build + DB reset migrate clean.
