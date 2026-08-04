# 08 — Manage Project current state, Tasks, and Workstreams

**What to build:** The Project page becomes usable long-term memory for current state, Tasks, Workstreams, progress, and next action.

**Blocked by:** 02 — Turn a Capture into an active Project; 04 — Run the first complete Focus continuity loop

**Status:** ready-for-agent

**Spec coverage:** M03, M05, M06, M17; US-25 through US-27

- [ ] Project current state leads with status, current summary, next action, blockers, recent progress, and Resume action before metadata.
- [ ] The user can create, order, update, and complete Tasks within optional Workstreams and see the result persist.
- [ ] Exactly one valid Project next action is visible and completing or invalidating it requires selecting another or changing Project status.
- [ ] Focus sessions and accepted Session closes appear in Project Activity with provenance.
- [ ] Empty, loading, stale, and recoverable-error states retain a clear Project action.
- [ ] An end-to-end test proves Task and Workstream changes, invariant enforcement, and current-state refresh.
