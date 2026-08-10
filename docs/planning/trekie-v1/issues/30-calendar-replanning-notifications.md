# 30 — Act on calendar and replanning notifications

**What to build:** Fixed-event, departure, conflict, and impossible-plan notifications arrive contextually and offer direct actions.

**Blocked by:** 07 — Rebuild Today when reality changes; 17 — Plan around calendar constraints and Routines

**Status:** done

**Spec coverage:** M05, M06, M09, M12, M17; US-03, US-69

- [x] Fixed event or required-departure notifications provide a direct action at the appropriate time.
- [x] Low-priority notifications are batched and do not interrupt Active Focus.
- [x] A plan that no longer fits triggers neutral wording and a direct Rebuild my day action.
- [x] Repeated dismissal reduces equivalent future reminders without hiding consequential conflicts.
- [x] Notification source, reason, target, delivery, action, dismissal, and expiry remain inspectable.
- [x] An end-to-end test proves delivery timing, Focus suppression, action, dismissal learning, and replan entry.

**Evidence:** [ticket-30-work-report.json](../../evidence/ticket-30-work-report.json) — durable notification ledger, focused and full browser verification, visual QA, and migration reset/apply are recorded there.
