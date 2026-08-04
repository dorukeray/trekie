# 11 — Use Project-linked Notes and Files while working

**What to build:** A user attaches working Notes and file references to a Project and retrieves them from current-state and Resume views.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams

**Status:** done

**Spec coverage:** M05, M06, M13, M17; US-38, US-42

- [x] The user can create or link a Note and file reference from Project work without leaving the Project context.
- [x] Linked context appears in the Project current-state view and relevant Resume view with source and origin visible.
- [x] Unlinking context does not delete the underlying Note or file reference.
- [x] Missing or unavailable files produce a recoverable state without removing historical references.
- [x] An end-to-end test proves link, retrieval, unlink, and retained provenance.

**Evidence:** [ticket-11-work-report.json](../../evidence/ticket-11-work-report.json) — full e2e suite 41/41 pass, vitest 245/245, typecheck + web build + DB reset migrate 0000→0010 clean.
