# 14 — Capture voice, links, images, and files with provenance

**What to build:** Non-text inputs retain original content, source, attachment metadata, and approved destination.

**Blocked by:** 13 — Process Inbox with governed classification

**Status:** done

**Evidence:** [Ticket 14 work report](../../../evidence/ticket-14-work-report.json)

**Spec coverage:** M05, M06, M09, M17; US-33, US-34

- [x] Voice, link, image, file, and shared-content inputs can each create an Inbox Capture.
- [x] Original media or reference, capture type, received time, source, and attachment metadata persist.
- [x] Failed extraction or unavailable media leaves the original Capture recoverable and does not invent content.
- [x] Routing or conversion retains a link to the source Capture and its integrity state.
- [x] An end-to-end test covers every supported Capture type plus one extraction failure.
