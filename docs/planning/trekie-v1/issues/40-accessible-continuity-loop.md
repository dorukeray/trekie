# 40 — Operate the continuity loop accessibly

**What to build:** The canonical loop works by keyboard and screen reader, announces state changes, and respects reduced motion.

**Blocked by:** 05 — Recover a Blocked Focus session; 06 — Pause and resume an interrupted Focus session; 07 — Rebuild Today when reality changes; 18 — Receive and override an explainable AI plan

**Status:** done

**Spec coverage:** M09, M10, M18; US-63 through US-65

- [x] Every action in Today, Focus preparation, Active Focus, Blocked, Session completion, Resume, and Replan is keyboard reachable in logical order.
- [x] Visible focus, semantic names, headings, landmarks, and non-pointer alternatives communicate purpose and current action.
- [x] Timer, plan, blocker, proposal, error, synchronization, and completion state changes receive meaningful announcements.
- [x] Reduced-motion preference removes spatial animation while preserving orientation and state clarity.
- [x] Contrast, non-color state cues, text resizing, and documented touch-target size remain operable.
- [x] An accessibility end-to-end test completes the canonical loop by keyboard and validates screen-reader state announcements.

Evidence: `.omo/evidence/ticket-40/acceptance-matrix.md`; focused journey:
`e2e/accessibility-continuity.spec.ts`; visual QA:
`.omo/evidence/ticket-40/visual-qa.md`; review:
`.omo/evidence/ticket-40/code-review.md`.
