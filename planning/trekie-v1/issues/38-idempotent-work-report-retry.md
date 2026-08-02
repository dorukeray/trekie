# 38 — Queue and retry Work Reports idempotently

**What to build:** Temporary unavailability uses an encrypted queue and stable idempotency key, producing exactly one durable Report.

**Blocked by:** 33 — Pair an agent and submit one receipt-only Work Report; 34 — Turn a private Work Report into Project continuity

**Status:** ready-for-agent

**Spec coverage:** M08, M19; US-79

- [ ] Submitting the same connection and idempotency key more than once creates exactly one immutable Report and returns the same report ID.
- [ ] When intake is unavailable, the bridge either stores an encrypted local queue item safely or returns a retryable error without partial persistence.
- [ ] Queued delivery preserves original metadata and retries with the same idempotency key.
- [ ] The owning member can inspect and cancel a pending queued Report before delivery.
- [ ] Interpretation failure after durable intake keeps the Report accepted and retries internally without another agent call.
- [ ] An end-to-end test simulates timeout, duplicate delivery, restart, cancellation, delayed interpretation, and exactly-once intake.
