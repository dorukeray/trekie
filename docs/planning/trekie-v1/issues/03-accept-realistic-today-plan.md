# 03 — Build and accept a realistic Today plan

**What to build:** A user declares capacity, chooses a Main outcome and current Task, reviews the trade-off, and accepts a persisted Today plan.

**Blocked by:** 02 — Turn a Capture into an active Project

**Status:** ready-for-agent

**Spec coverage:** M04, M05, M06, M12, M16; US-01, US-02, US-05, US-08

- [ ] The user can select capacity without justification and choose one Project outcome and one executable current Task.
- [ ] The proposal distinguishes proposed state from accepted state and explains why the selected work fits the declared capacity.
- [ ] Accepting creates a durable Today plan; leaving without acceptance does not change the current plan.
- [ ] Today leads with Main outcome and current Task and does not expose the entire Project system or a widget grid.
- [ ] An end-to-end test proves Project-to-plan selection, explicit acceptance, reload, and rejection without mutation.
