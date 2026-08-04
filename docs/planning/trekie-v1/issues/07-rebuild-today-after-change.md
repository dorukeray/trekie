# 07 — Rebuild Today when reality changes

**What to build:** A user can protect, reduce, replace, or remove work and accept a Replanned Today without silent changes.

**Blocked by:** 04 — Run the first complete Focus continuity loop

**Status:** done

**Spec coverage:** M04, M05, M07, M09, M12, M16; US-03, US-05 through US-07

- [x] Replanning shows the reason the accepted plan no longer fits and preserves the current plan until confirmation.
- [x] The user can protect, reduce, exclude, replace, reorder, or move flexible work while fixed commitments remain fixed.
- [x] The proposed revision displays its effect on Main outcome, current Task, optional work, and capacity.
- [x] Accepting supersedes rather than destroys the prior plan revision; rejecting leaves the accepted plan unchanged.
- [x] An end-to-end test proves trigger, manual override, accepted revision, rejection, and history.

**Evidence:** [`docs/evidence/ticket-07-work-report.json`](../../../evidence/ticket-07-work-report.json), `e2e/replan.spec.ts`
