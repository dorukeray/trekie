# 01 — Create a private workspace and capture the first thought

**What to build:** A user can enter Trekie, capture text into a private Inbox, reload, and find the original thought preserved.

**Blocked by:** None — can start immediately

**Status:** ready-for-agent

**Spec coverage:** M01, M03, M05, M06, M09, M17, M18; US-33, US-57, US-66

- [ ] A new user can create or open a private personal workspace and reaches a purposeful Today empty state with Capture as the clear action.
- [ ] Saving non-empty text creates one Inbox Capture with original content, provenance, ownership, and timestamps intact.
- [ ] Reloading or reopening Trekie shows the saved Capture without duplication or loss.
- [ ] Loading, empty, validation-error, and retry states preserve one clear recovery action and disclose no other user’s data.
- [ ] An end-to-end test proves workspace creation, Capture persistence, reload, and private isolation.
