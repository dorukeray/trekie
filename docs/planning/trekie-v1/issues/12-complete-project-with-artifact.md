# 12 — Complete a Project with an Artifact

**What to build:** Project completion records its result, Artifact, lessons, final summary, and explicit disposition of unfinished work.

**Blocked by:** 09 — Resolve an open Question with a durable Decision; 10 — Manage a Dependency from blocked to resolved; 11 — Use Project-linked Notes and Files while working

**Status:** done

**Spec coverage:** M04, M05, M06, M14, M17; US-31, US-49

- [x] Completing requires a result, final summary, lessons, and an Artifact when the Project produced one.
- [x] Every incomplete Task is explicitly moved, cancelled, or attached to follow-on work before completion succeeds.
- [x] The final record preserves Decisions, Dependencies, Notes, progress, and remaining-work disposition.
- [x] The completed Project and Artifact remain inspectable and cannot silently return to Active.
- [x] An end-to-end test covers completion validation, Artifact creation, remaining work, and completed-state reload.

**Evidence:** [ticket-12-work-report.json](../../evidence/ticket-12-work-report.json) — full e2e suite 49/49 pass, vitest 294/294, typecheck (api + web) + web build + DB reset migrate 0000→0012 clean.
