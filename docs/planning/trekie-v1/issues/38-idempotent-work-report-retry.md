# 38 — Queue and retry Work Reports idempotently

**What to build:** Temporary unavailability uses an encrypted queue and stable idempotency key, producing exactly one durable Report.

**Blocked by:** 33 — Pair an agent and submit one receipt-only Work Report; 34 — Turn a private Work Report into Project continuity

**Status:** done

**Spec coverage:** M08, M19; US-79

- [x] Submitting the same connection and idempotency key more than once creates exactly one immutable Report and returns the same report ID.
- [x] When intake is unavailable, the bridge either stores an encrypted local queue item safely or returns a retryable error without partial persistence.
- [x] Queued delivery preserves original metadata and retries with the same idempotency key.
- [x] The owning member can inspect and cancel a pending queued Report before delivery.
- [x] Interpretation failure after durable intake keeps the Report accepted and retries internally without another agent call.
- [x] An end-to-end test simulates timeout, duplicate delivery, restart, cancellation, delayed interpretation, and exactly-once intake.

Evidence: `.omo/evidence/ticket-38/acceptance-matrix.md`; focused journey:
`e2e/ticket-38-idempotent-work-report-retry.spec.ts`; review:
`.omo/evidence/ticket-38/code-review.md`; visual QA:
`.omo/evidence/ticket-38/visual-qa.md`.
