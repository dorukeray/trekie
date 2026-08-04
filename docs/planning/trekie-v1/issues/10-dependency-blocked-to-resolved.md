# 10 — Manage a Dependency from blocked to resolved

**What to build:** A Dependency identifies affected work and alternative work, then safely proposes unblocking when resolved.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams

**Status:** ready-for-agent

**Spec coverage:** M05, M06, M17; US-18, US-30

- [ ] A Dependency records what is required, affected work, owner or source, follow-up, and available alternative work.
- [ ] Open Dependencies make affected Tasks honestly Blocked or Waiting without hiding executable alternatives.
- [ ] Resolving a Dependency proposes appropriate Task unblocking instead of silently changing consequential status.
- [ ] Cancelling or reopening preserves Dependency history and affected relationships.
- [ ] An end-to-end test covers creation, blocked work, alternative selection, resolution proposal, and acceptance.
