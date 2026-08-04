# 10 — Manage a Dependency from blocked to resolved

**What to build:** A Dependency identifies affected work and alternative work, then safely proposes unblocking when resolved.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams

**Status:** done

**Spec coverage:** M05, M06, M17; US-18, US-30

- [x] A Dependency records what is required, affected work, owner or source, follow-up, and available alternative work.
- [x] Open Dependencies make affected Tasks honestly Blocked or Waiting without hiding executable alternatives.
- [x] Resolving a Dependency proposes appropriate Task unblocking instead of silently changing consequential status.
- [x] Cancelling or reopening preserves Dependency history and affected relationships.
- [x] An end-to-end test covers creation, blocked work, alternative selection, resolution proposal, and acceptance.

**Evidence:** [ticket-10-work-report.json](../../evidence/ticket-10-work-report.json) — full e2e suite 39/39 pass, vitest 217/217, typecheck + web build + DB reset migrate 0000→0009 clean.
