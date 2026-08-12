# Ticket 39 visual QA

Surface: authenticated mobile shell, Navigation sheet, Capture sheet, Project
Review sheet, Today/Replan, and Agent Inbox.

Fresh real Playwright captures were taken after the final UI edit. `file`
verified valid PNG signatures and dimensions:

- `visual/today-375.png`: 375×900
- `visual/navigation-sheet-375.png`: 375×900
- `visual/capture-sheet-375.png`: 375×900
- `visual/today-768.png`: 768×900
- `visual/today-1280.png`: 1280×900
- `mobile-continuity-375.png`: 375×1108
- `agent-inbox-375.png`: 375×5854

The visual capture invocation was:

```text
bunx playwright test e2e/ticket-39-visual.spec.ts --reporter=line
```

It passed `1` test. The full browser run also passed the same visual test as
test 78 of `85`.

Direct inspection of the fresh images verified:

- the 375 px Today surface has exactly five labeled bottom actions, a distinct
  Capture action, no horizontal overflow, and a purposeful empty state;
- the Navigation sheet is labeled, full-height, single-column, and exposes
  secondary Inbox and Agent Inbox routes without hiding account/sign-out;
- the Capture sheet is full-height with the text field, explanation, Cancel,
  and Save actions visible in the first viewport;
- the 768 px compact header and 1280 px desktop rail retain the same primary
  orientation while avoiding a dense mobile grid;
- the Agent Inbox capture remains a single-column governed review surface with
  immutable report, private interpretation, editable proposal, and rejection
  state visible through the real route.

The implementation uses the existing design tokens, 44 px minimum control
targets, a 52 px mobile Capture target, `100dvh` sheets, safe-area padding,
semantic text for status, and no decorative motion. No reference-image packet
was supplied, so this is a contract-based visual review rather than a
pixel-diff comparison.

Read-only review limitation: this session exposed no native independent visual
oracle/subagent dispatch surface (`multi_agent_v1`, `multi_agent_v2`, or
`spawn_agent`). Direct inspection and the live DOM assertions are recorded
here; that limitation is not represented as an independent oracle PASS.
