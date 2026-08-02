# 41 — Preserve continuity through offline, stale, and conflicting state

**What to build:** Capture, Focus, Notes, and Session close survive offline use while stale and conflicting consequential changes require resolution.

**Blocked by:** 06 — Pause and resume an interrupted Focus session; 07 — Rebuild Today when reality changes; 14 — Capture voice, links, images, and files with provenance; 31 — Invite Afşin into one shared Project

**Status:** ready-for-agent

**Spec coverage:** M05, M06, M09, M18; US-66, US-67

- [ ] Offline Capture, Note editing, Active Focus, interruption capture, and Session completion persist locally before the UI reports success.
- [ ] Reconnect synchronizes pending changes without duplication and identifies still-pending or failed items.
- [ ] Stale consequential actions show last-updated scope and cannot silently overwrite newer accepted state.
- [ ] Conflicting consequential edits from two devices display both versions and require explicit resolution.
- [ ] Recovery restores the last safe draft and identifies unsynchronized changes without claiming they were fully saved.
- [ ] An end-to-end test runs offline work, reconnect, duplicate prevention, stale rejection, conflict resolution, and return.
