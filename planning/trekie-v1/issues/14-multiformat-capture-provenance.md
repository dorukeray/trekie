# 14 — Capture voice, links, images, and files with provenance

**What to build:** Non-text inputs retain original content, source, attachment metadata, and approved destination.

**Blocked by:** 13 — Process Inbox with governed classification

**Status:** ready-for-agent

**Spec coverage:** M05, M06, M09, M17; US-33, US-34

- [ ] Voice, link, image, file, and shared-content inputs can each create an Inbox Capture.
- [ ] Original media or reference, capture type, received time, source, and attachment metadata persist.
- [ ] Failed extraction or unavailable media leaves the original Capture recoverable and does not invent content.
- [ ] Routing or conversion retains a link to the source Capture and its integrity state.
- [ ] An end-to-end test covers every supported Capture type plus one extraction failure.
