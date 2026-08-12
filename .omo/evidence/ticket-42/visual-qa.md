# Ticket 42 visual QA — verdict: GOOD for the scoped integration surface

## Surface and intent

The captured surface is the canonical post-resume “Prepare your Focus” state
at 375, 768, and 1280 CSS pixels. The intent is the M09 responsive continuity
contract and M10 design-system contract: readable single-column mobile flow,
desktop-first shell, visible primary action, semantic labels, and no clipped or
overflowing content. No user-provided pixel-reference packet exists for this
ticket, so these are intent captures rather than reference-fidelity diffs.

## Fresh capture and objective checks

Invocation:

```text
bunx playwright test e2e/complete-real-workday.spec.ts --reporter=line
```

The test passed 1/1 and, for each viewport, asserted
`document.documentElement.scrollWidth <= window.innerWidth` before capturing
the settled state. The capture signature check was:

```text
file .omo/evidence/ticket-42/visual/canonical-next-focus-*.png
```

It reported valid PNGs at 375×900, 768×900, and 1280×900. The exact output is
in [`visual-signatures.log`](visual-signatures.log).

## Direct inspection

- [`canonical-next-focus-375.png`](visual/canonical-next-focus-375.png): the
  heading, intended-output field, recorded first action, duration choices, and
  Start Focus action remain readable; the five-item mobile navigation stays
  visible without horizontal clipping.
- [`canonical-next-focus-768.png`](visual/canonical-next-focus-768.png): the
  shell switches to the compact header, the form remains single-column, and
  the primary action remains above the fold.
- [`canonical-next-focus-1280.png`](visual/canonical-next-focus-1280.png): the
  desktop navigation rail, content column, labels, controls, and recorded
  next action are aligned and legible.

The development-only React Grab overlay was removed before each capture. No
new animation or rendered UI source was introduced by Ticket 42; no separate
motion sequence was applicable.

## Review limitation and verdict

The active Codex tool surface exposed no independent native visual-oracle or
subagent dispatcher. I therefore performed the required real-browser capture,
DOM overflow assertion, PNG signature check, and direct image inspection, and
record this harness limitation explicitly rather than claiming an unavailable
independent pass. The scoped captured surface is GOOD; there are no blocking
product or evidence findings.
