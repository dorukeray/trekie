# 06 — Pause and resume an interrupted Focus session

**What to build:** Elapsed time, notes, captured interruptions, and intended output survive pausing, leaving, and resuming Focus.

**Blocked by:** 04 — Run the first complete Focus continuity loop

**Status:** ready-for-agent

**Spec coverage:** M04, M05, M06, M09, M16; US-13, US-19, US-20

- [ ] Pausing preserves elapsed time, intended output, first action, notes, and current Project context.
- [ ] A user can Capture an interruption from Active Focus without navigating away or changing the plan.
- [ ] Leaving and returning presents an explicit resume state rather than silently restarting or closing the session.
- [ ] Resuming continues the same Focus session and never duplicates elapsed time or Captures.
- [ ] An end-to-end test proves pause, navigation away, reload, return, and continuation.
