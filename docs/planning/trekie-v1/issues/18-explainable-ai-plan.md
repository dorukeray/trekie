# 18 — Receive and override an explainable AI plan

**What to build:** Trekie proposes a realistic plan with an inspectable trade-off while the user can override, reject, accept, or undo it.

**Blocked by:** 07 — Rebuild Today when reality changes; 08 — Manage Project current state, Tasks, and Workstreams; 17 — Plan around calendar constraints and Routines

**Status:** done

**Spec coverage:** M05, M07, M12, M16, M18; US-05 through US-07, US-68

- [x] The proposal shows recommendation, reason, evidence, effect, confidence where useful, and reversal path.
- [x] Capacity, Main outcome, fixed constraints, next actions, duration, energy, buffer, and Project health influence the proposal.
- [x] The user can protect, reduce, exclude, replace, or reorder work before acceptance.
- [x] Consequential plan data changes only after explicit acceptance and accepted changes are undoable.
- [x] Stale inputs disable acceptance until recalculation; AI failure leaves the complete manual planning path available.
- [x] An end-to-end test proves proposal, explanation, override, rejection, acceptance, stale-state prevention, and Undo.

**Evidence:** [Ticket 18 work report](../../evidence/ticket-18-work-report.json); focused E2E `bunx playwright test e2e/replan.spec.ts --reporter=line` passed 7/7; final full E2E `bun run test:e2e` passed 56/56; screenshots `.scratch/ticket-18-manual-fallback.png`, `.scratch/ticket-18-explainable-proposal.png`, `.scratch/ticket-18-stale-prevention.png`, and `.scratch/ticket-18-undo-restored.png`; review `.scratch/ticket-18-code-review.md`.
