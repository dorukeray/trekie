# 20 — Close the day with Daily Review

**What to build:** The user closes open loops and prepares an editable tomorrow proposal instead of reviewing vanity analytics.

**Blocked by:** 04 — Run the first complete Focus continuity loop; 07 — Rebuild Today when reality changes; 08 — Manage Project current state, Tasks, and Workstreams

**Status:** done

**Spec coverage:** M04, M05, M14, M17; US-43

- [x] Daily Review shows Main outcome, Focus sessions, Project movement, Decisions, Captures, and open loops for the day.
- [x] Only questions capable of changing a Decision are asked; generic reflection prompts are absent.
- [x] The user resolves or explicitly carries forward open loops without silent Project or Task changes.
- [x] Closing produces an editable proposal for tomorrow’s outcome, first Task, capacity, and fixed commitments.
- [x] An interrupted Review resumes at its last completed decision.
- [x] An end-to-end test proves review inputs, decisions, tomorrow proposal, and resumability.

**Evidence:** [ticket-20-work-report.json](../../../evidence/ticket-20-work-report.json) — full e2e suite 58/58 pass, Vitest 337/337, typecheck + web build + clean temporary DB migration 0000–0019 clean.
