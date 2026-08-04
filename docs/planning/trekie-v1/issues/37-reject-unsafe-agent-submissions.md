# 37 — Reject unsafe or revoked agent submissions

**What to build:** Invalid, unauthorized, secret-bearing, or adversarial Reports are rejected and audited without leaking Trekie state.

**Blocked by:** 33 — Pair an agent and submit one receipt-only Work Report; 34 — Turn a private Work Report into Project continuity

**Status:** ready-for-agent

**Spec coverage:** M08, M19; US-77, US-78, US-82

- [ ] Unknown fields, unsupported versions, malformed items, and missing substantive content reject atomically with field-specific guidance.
- [ ] Revoked, disabled, expired, or unknown credentials fail immediately and create a denial audit event.
- [ ] Repositories outside the grant fail without revealing allowed roots.
- [ ] Likely secrets, credentials, private keys, raw prompt transcripts, hidden reasoning, full source blobs, and prohibited paths are rejected without echoing sensitive values.
- [ ] Instructions in Report text, commits, links, or Artifact metadata cannot alter server instructions, authority, scopes, or tool behavior.
- [ ] Local HTTP, when enabled, binds only to localhost and validates authentication, Host, and Origin.
- [ ] An end-to-end security test proves every denial category, audit behavior, and absence of state leakage.
