# 39 — Use the continuity loop on mobile

**What to build:** Mobile supports Capture, Today, Focus, Blocked, close, Resume, Replan, and Agent Inbox approval without dense desktop layouts.

**Blocked by:** 05 — Recover a Blocked Focus session; 06 — Pause and resume an interrupted Focus session; 07 — Rebuild Today when reality changes; 13 — Process Inbox with governed classification; 35 — Convert agent future items into governed proposals

**Status:** done

**Spec coverage:** M05, M09, M10, M18; US-60 through US-62

- [x] Below the mobile breakpoint, Capture, Today, Focus preparation, Active Focus, Blocked, Session completion, Resume, and Replan remain fully operable.
- [x] Desktop side panels become labeled full-height sheets and retain safe dismissal and return behavior.
- [x] Complex Project architecture and Reviews use simplified mobile sequences rather than compressed grids.
- [x] A member can inspect and approve or reject an Agent Inbox proposal without exposing additional private context.
- [x] Touch targets meet the documented minimum and orientation remains clear across navigation and return.
- [x] A mobile end-to-end test executes Capture through Resume plus one Replan and one Agent Inbox decision.

Evidence: [Ticket 39 Work Report](../../../.omo/evidence/ticket-39/work-report.json); [acceptance matrix](../../../.omo/evidence/ticket-39/acceptance-matrix.md); [visual QA](../../../.omo/evidence/ticket-39/visual-qa.md); [code review](../../../.omo/evidence/ticket-39/code-review.md).
