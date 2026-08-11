# 35 — Convert agent future items into governed proposals

**What to build:** Agent to-dos, expectations, risks, and opportunities become evidence Trekie can ignore, draft, notify, or propose.

**Blocked by:** 18 — Receive and override an explainable AI plan; 28 — Inspect and govern AI activity; 34 — Turn a private Work Report into Project continuity

**Status:** done

**Spec coverage:** M07, M08, M19; US-73, US-74, US-80, US-81

- [x] Future items require kind, title, description, agent priority, rationale, expected value, consequence if ignored, urgency, effort, and confidence.
- [x] Agent priority remains visibly agent-reported evidence and is never copied directly into accepted Task or Project priority.
- [x] Trekie can dismiss duplicates or irrelevant items, preserve evidence, create drafts, notify the appropriate member, or present an editable proposal.
- [x] Task completion, cancellation, priority, deadline, assignment, Decision, active Project creation, and Project status changes require human approval.
- [x] Rejection leaves accepted state unchanged; acceptance and reversal preserve Report provenance and proposal history.
- [x] An end-to-end test covers one ignored item, one draft, one notification, one rejected proposal, and one accepted then reversed proposal.

**Evidence:** [ticket-35-work-report.json](../../evidence/ticket-35-work-report.json); focused journey: `e2e/agent-future-items.spec.ts`; final full Playwright: 78/78; full Vitest: 410/410; review and visual QA artifacts: `.omo/evidence/ticket-35/`.
