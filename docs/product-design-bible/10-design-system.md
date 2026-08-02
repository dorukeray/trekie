# Design system

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 9. Design system

#### 9.1 Visual character

Trekie is calm, serious, precise, humane, and work-centered. It uses familiar productivity patterns, restrained density, strong typographic hierarchy, and sparse semantic color. It avoids fantasy motifs, ornamental dashboards, excessive gradients, achievement spectacle, and emotionally manipulative red.

#### 9.2 Foundations

**Typography**

- UI family: a highly legible system sans-serif stack in V1.
- Reading/Note content may use the same family; no second typeface is required initially.
- Base size: 16 px desktop and mobile.
- Minimum supporting text: 13 px.
- Line height: 1.45 for UI text, 1.6 for long-form Notes.
- Scale: 13, 14, 16, 18, 24, 32, 40 px.
- Weight: regular 400, medium 500, semibold 600. Bold 700 is reserved for rare emphasis.

**Spacing**

- 4 px base unit.
- Standard scale: 4, 8, 12, 16, 24, 32, 48, 64 px.
- Primary screen sections use 32 px desktop and 24 px mobile separation.
- Dense metadata uses 8–12 px internal gaps.

**Shape**

- Control radius: 8 px.
- Card/panel radius: 12 px.
- Pills are reserved for statuses, filters, or compact selections, not ordinary buttons.
- Borders communicate grouping before shadows.

**Color roles**

- Canvas, surface, elevated surface.
- Primary text, secondary text, muted text.
- Accent/action.
- Informational, success, caution, critical.
- Critical color is reserved for destructive or genuinely time-critical conditions, never overdue volume.
- Status meaning always includes text or iconography, never color alone.

Exact brand hues require user testing because no visual identity source exists. The implementation must use semantic tokens so hues can change without changing behavior.

**Motion**

- 120–180 ms for local control feedback.
- 180–240 ms for panels and screen-state transitions.
- Motion explains origin/destination; it is not reward.
- Reduced-motion mode removes spatial animation while preserving state change.

#### 9.3 Core components

- Primary, secondary, quiet, and destructive Button.
- Icon Button with accessible name.
- Text field, text area, select, segmented control, checkbox, radio group.
- Capacity selector.
- Outcome card.
- Current Task card.
- Plan item.
- Project state header.
- Next-action block.
- Status badge.
- Proposal card with reason/evidence/effect/reversal.
- Before/after diff.
- Focus timer.
- Blocker selector.
- Session result selector.
- Continuity summary.
- Capture composer.
- Note/source integrity marker.
- Empty-state panel.
- Inline banner.
- Toast for confirmed reversible actions with Undo.
- Full-height sheet and dialog.
- Navigation rail and mobile bottom bar.

#### 9.4 Component behavior rules

- One filled primary Button per screen region; the screen has only one dominant primary action.
- Destructive actions never share styling with primary progress actions.
- Disabled controls explain the missing requirement on focus or activation.
- Success toasts never interrupt Focus.
- Proposal cards distinguish draft from accepted state.
- Status badges use constitution vocabulary exactly.
- Timers expose elapsed time to assistive technology no more than once per minute unless a milestone occurs.

#### 9.5 Accessibility

- Target WCAG 2.2 AA.
- Text contrast minimum 4.5:1; large text and essential icons minimum 3:1.
- Touch targets minimum 44×44 CSS px.
- Visible focus indicator on every interactive element.
- Logical heading and landmark structure.
- Error messages name the field and recovery.
- Focus is trapped only in true modal dialogs and restored to the trigger on close.
- All drag actions have non-drag alternatives.
- Timer, plan revisions, sync failures, and AI proposal effects are announced semantically.
- Plain language is used for executive-function-sensitive prompts.

