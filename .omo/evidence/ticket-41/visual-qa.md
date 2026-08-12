# Ticket 41 visual QA

## Invocation and result

```text
bunx playwright test e2e/ticket-41-visual.spec.ts --reporter=line
2 passed (Ticket 41 visual QA)
```

The test captures and checks the real running browser surface at 375, 768, and
1280 CSS-pixel widths. It asserts that the page has no horizontal overflow at
each width and hides only the development react-grab overlay before capture.

## Captured artifacts

- `.omo/evidence/ticket-41/visual/offline-375.png` — 375 × 900.
- `.omo/evidence/ticket-41/visual/offline-768.png` — 768 × 900.
- `.omo/evidence/ticket-41/visual/offline-1280.png` — 1280 × 900.
- `.omo/evidence/ticket-41/visual/offline-capture-375.png` — 375 × 900.
- `.omo/evidence/ticket-41/visual/conflict-resolution-375.png` — 375 × 2983.

## Direct inspection

Pass A (responsive layout): the 375-pixel capture keeps the offline banner,
primary mobile navigation, and Capture action readable; the 768-pixel view
keeps the banner and empty state in the content column; the 1280-pixel view
keeps the desktop sidebar, banner, and content aligned. The offline Capture
sheet is full-height and readable on the mobile viewport.

Pass B (state and recovery): the conflict capture visibly includes the stale /
conflict message, affected scope, server revision and last-updated information,
both expanded local and server versions, and the explicit Keep server / Apply
my version actions. No clipping, horizontal overflow, or hidden required
recovery control was observed.

The reference packet was the applicable M09/M10 design guidance and existing
Trekie shell, not a static mock. No native independent visual oracle was
available; the evidence combines fresh browser assertions with direct image
inspection.
