# 37 — Reject unsafe or revoked agent submissions

**What to build:** Invalid, unauthorized, secret-bearing, or adversarial Reports are rejected and audited without leaking Trekie state.

**Blocked by:** 33 — Pair an agent and submit one receipt-only Work Report; 34 — Turn a private Work Report into Project continuity

**Status:** done

**Spec coverage:** M08, M19; US-77, US-78, US-82

- [x] Unknown fields, unsupported versions, malformed items, and missing substantive content reject atomically with field-specific guidance.
- [x] Revoked, disabled, expired, or unknown credentials fail immediately and create a denial audit event.
- [x] Repositories outside the grant fail without revealing allowed roots.
- [x] Likely secrets, credentials, private keys, raw prompt transcripts, hidden reasoning, full source blobs, and prohibited paths are rejected without echoing sensitive values.
- [x] Instructions in Report text, commits, links, or Artifact metadata cannot alter server instructions, authority, scopes, or tool behavior.
- [x] Local HTTP, when enabled, binds only to localhost and validates authentication, Host, and Origin.
- [x] An end-to-end security test proves every denial category, audit behavior, and absence of state leakage.

**Evidence:** [`docs/evidence/ticket-37-work-report.json`](../../evidence/ticket-37-work-report.json); focused journey: [`e2e/ticket-37-security.spec.ts`](../../../e2e/ticket-37-security.spec.ts); acceptance matrix: `.omo/evidence/ticket-37/acceptance-matrix.md`; visual QA: `.omo/evidence/ticket-37/visual-qa.md`; review: `.omo/evidence/ticket-37/code-review.md`.
