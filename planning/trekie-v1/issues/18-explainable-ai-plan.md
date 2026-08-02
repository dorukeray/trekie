# 18 — Receive and override an explainable AI plan

**What to build:** Trekie proposes a realistic plan with an inspectable trade-off while the user can override, reject, accept, or undo it.

**Blocked by:** 07 — Rebuild Today when reality changes; 08 — Manage Project current state, Tasks, and Workstreams; 17 — Plan around calendar constraints and Routines

**Status:** ready-for-agent

**Spec coverage:** M05, M07, M12, M16, M18; US-05 through US-07, US-68

- [ ] The proposal shows recommendation, reason, evidence, effect, confidence where useful, and reversal path.
- [ ] Capacity, Main outcome, fixed constraints, next actions, duration, energy, buffer, and Project health influence the proposal.
- [ ] The user can protect, reduce, exclude, replace, or reorder work before acceptance.
- [ ] Consequential plan data changes only after explicit acceptance and accepted changes are undoable.
- [ ] Stale inputs disable acceptance until recalculation; AI failure leaves the complete manual planning path available.
- [ ] An end-to-end test proves proposal, explanation, override, rejection, acceptance, stale-state prevention, and Undo.
