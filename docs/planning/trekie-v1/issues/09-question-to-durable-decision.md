# 09 — Resolve an open Question with a durable Decision

**What to build:** A user records uncertainty separately from Tasks, investigates it, and preserves the resulting Decision and rationale.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams

**Status:** done

**Spec coverage:** M05, M06, M17; US-28, US-29

**Evidence:** [ticket-09-work-report.json](../../evidence/ticket-09-work-report.json) — full e2e suite 37/37 pass

- [x] The user can create an open Question with why it matters without disguising it as an executable Task.
- [x] A Decision records statement, context, rationale, alternatives, evidence, assumptions, consequences, and reversal conditions.
- [x] Recording the Decision can answer the Question while preserving both records and their relationship.
- [x] Correction, supersession, or reversal creates a linked record and never rewrites the prior Decision.
- [x] An end-to-end test proves Question creation, Decision recording, resolution, and reversal history.
