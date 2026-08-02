# 17 — Plan around calendar constraints and Routines

**What to build:** Fixed events, flexible work, Routines, buffer, and available capacity produce an honest manual plan.

**Blocked by:** 03 — Build and accept a realistic Today plan

**Status:** ready-for-agent

**Spec coverage:** M05, M06, M12, M17; US-03, US-04

- [ ] Calendar items visibly distinguish fixed events, flexible work blocks, protected work, optional work, and buffer.
- [ ] Routines expose recurrence and minimum version without silently consuming impossible capacity.
- [ ] A plan cannot schedule more work than capacity plus explicit user-approved overcommitment.
- [ ] Moving flexible work updates the accepted plan consistently; fixed commitments cannot be moved by Trekie.
- [ ] Conflicts show source, last synchronization state, and direct resolution choices.
- [ ] An end-to-end test proves constraint entry, plan fit, flexible movement, protected fixed work, and conflict handling.
