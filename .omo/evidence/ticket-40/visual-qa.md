# Ticket 40 visual QA

## Surface and method

The real authenticated Today and Focus-preparation surfaces were created from
the canonical fixture by `e2e/ticket-40-visual.spec.ts`. The test ran
sequentially with:

```text
bunx playwright test e2e/ticket-40-visual.spec.ts --reporter=line
```

Result: 1/1 Playwright test passed. Before every screenshot the test asserted
`document.documentElement.scrollWidth <= window.innerWidth`. It captured both
surfaces at 375, 768, and 1280 CSS pixels into:

- `.omo/evidence/ticket-40/visual/today-375.png`
- `.omo/evidence/ticket-40/visual/today-768.png`
- `.omo/evidence/ticket-40/visual/today-1280.png`
- `.omo/evidence/ticket-40/visual/focus-prep-375.png`
- `.omo/evidence/ticket-40/visual/focus-prep-768.png`
- `.omo/evidence/ticket-40/visual/focus-prep-1280.png`

`file` verified all six artifacts as non-empty PNGs. The captures are fresh
from the final run; the Today 375 capture is full-page at 375×1108, while the
other captures are 900px tall at their requested widths.

## Direct inspection

The six PNGs were opened individually after the final run. The desktop rail,
tablet/mobile header, mobile bottom navigation, responsive content column,
focus-preparation heading, labeled fields, duration choices, and primary action
remain visible and readable. No screenshot shows horizontal clipping or a
control below the documented 44px target. State meaning is carried by text and
control borders/labels, not color alone.

This is a contract-based QA pass: no reference-image packet was supplied for
Ticket 40, so the review used the design-system tokens and ticket requirements
for hierarchy, responsive behavior, focus/action visibility, and overflow.

## Review limitation

The active session tool surface did not expose the independent visual-oracle or
multi-agent reviewer dispatch required by the visual-QA skill. The limitation
was not treated as a product pass; the evidence here is the direct browser
capture, automated overflow assertion, PNG validation, and manual inspection.
