# 29 — Export or delete Trekie data safely

**What to build:** A user can leave with complete data or delete content and accounts through explicit, recoverable rules.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams; 15 — Write a sourced Note with integrity distinctions; 27 — Complete trial, paywall, and subscription return

**Status:** done

**Spec coverage:** M05, M06, M11, M18; US-57

- [x] Export states included object types and format before starting and produces a complete, attributable result.
- [x] Private and shared objects retain ownership, membership, relationships, provenance, and integrity distinctions in export.
- [x] Ordinary deletion is recoverable for thirty days and visibly distinct from Archive.
- [x] Permanent content or account deletion requires explicit scope and irreversible-effect confirmation.
- [x] Subscription expiry never blocks export, account controls, or the documented retained-data path.
- [x] An end-to-end test proves export inspection, recoverable deletion, restoration, and permanent confirmation.

## Completion evidence

- Durable export/deletion schema and migration `0030_narrow_veda`.
- Owner-scoped API/domain rules, transactional recoverable/permanent deletion,
  shared-history/provenance audit, account grace/cancellation/immediate
  deletion, and anonymized retained identity.
- Accessible Settings data/privacy surface with preflight manifest, downloadable
  Trekie JSON v1, Recently deleted recovery, exact confirmations, progress,
  retry, failure, and recovery messaging.
- Two-account browser proof in [`e2e/data-management.spec.ts`](../../../../e2e/data-management.spec.ts);
  final focused run 1/1 and full Playwright run 73/73.
- Work Report: [`docs/evidence/ticket-29-work-report.json`](../../../evidence/ticket-29-work-report.json).
