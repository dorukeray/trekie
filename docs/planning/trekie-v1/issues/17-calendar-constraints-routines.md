# 17 — Plan around calendar constraints and Routines

**What to build:** Fixed events, flexible work, Routines, buffer, and available capacity produce an honest manual plan.

**Blocked by:** 03 — Build and accept a realistic Today plan

**Status:** done

**Spec coverage:** M05, M06, M12, M17; US-03, US-04

- [x] Calendar items visibly distinguish fixed events, flexible work blocks, protected work, optional work, and buffer.
- [x] Routines expose recurrence and minimum version without silently consuming impossible capacity.
- [x] A plan cannot schedule more work than capacity plus explicit user-approved overcommitment.
- [x] Moving flexible work updates the accepted plan consistently; fixed commitments cannot be moved by Trekie.
- [x] Conflicts show source, last synchronization state, and direct resolution choices.
- [x] An end-to-end test proves constraint entry, plan fit, flexible movement, protected fixed work, and conflict handling.

**Evidence:** [Ticket 17 work report](../../evidence/ticket-17-work-report.json); focused E2E `e2e/calendar-constraints-routines.spec.ts`; screenshots `.scratch/ticket-17-calendar-desktop.png` and `.scratch/ticket-17-calendar-mobile.png`.
