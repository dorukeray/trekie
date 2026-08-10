# 26 — Import existing work during onboarding

**What to build:** Optional imported work retains provenance and enters ordinary Capture and Inbox governance.

**Blocked by:** 13 — Process Inbox with governed classification; 15 — Write a sourced Note with integrity distinctions; 25 — Onboard into the first real Focus session

**Status:** done

**Spec coverage:** M06, M11, M13, M17, M18; US-39, US-42, US-52

- [x] The user can select a supported import or Skip without losing onboarding progress or product capability.
- [x] Imported items retain source, original content, timestamps where available, and import provenance.
- [x] Imported work enters governed Inbox classification rather than silently creating active commitments.
- [x] Imported Notes retain source-integrity distinctions when the source format provides them.
- [x] Partial or failed import states identify preserved data and support retry or safe continuation.
- [x] An end-to-end test proves successful import, routing approval, Skip, and partial-failure recovery.

**Evidence:** [ticket-26-work-report.json](../../evidence/ticket-26-work-report.json) — full e2e suite 70/70 pass, Vitest 370/370, typecheck + root build + DB reset/migrate clean.
