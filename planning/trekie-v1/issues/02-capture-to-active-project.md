# 02 — Turn a Capture into an active Project

**What to build:** A user can clarify an Inbox Capture into a Project with a purpose, desired result, definition of done, and valid next action.

**Blocked by:** 01 — Create a private workspace and capture the first thought

**Status:** ready-for-agent

**Spec coverage:** M04, M05, M06, M17; US-25, US-27, US-33, US-34

- [ ] A user can promote a Capture into a Project while preserving a link to the unchanged original Capture.
- [ ] Project creation requires purpose, desired result, definition of done, and a concrete first next action before activation.
- [ ] The resulting Project opens on its current-state view and remains available after reload.
- [ ] Trekie prevents a Project from remaining Active without a valid next action and offers Blocked, Waiting, or Paused instead.
- [ ] An end-to-end test proves Capture-to-Project conversion, provenance, activation, and the next-action invariant.
