# 30 — Act on calendar and replanning notifications

**What to build:** Fixed-event, departure, conflict, and impossible-plan notifications arrive contextually and offer direct actions.

**Blocked by:** 07 — Rebuild Today when reality changes; 17 — Plan around calendar constraints and Routines

**Status:** ready-for-agent

**Spec coverage:** M05, M06, M09, M12, M17; US-03, US-69

- [ ] Fixed event or required-departure notifications provide a direct action at the appropriate time.
- [ ] Low-priority notifications are batched and do not interrupt Active Focus.
- [ ] A plan that no longer fits triggers neutral wording and a direct Rebuild my day action.
- [ ] Repeated dismissal reduces equivalent future reminders without hiding consequential conflicts.
- [ ] Notification source, reason, target, delivery, action, dismissal, and expiry remain inspectable.
- [ ] An end-to-end test proves delivery timing, Focus suppression, action, dismissal learning, and replan entry.
