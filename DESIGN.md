# Trekie Design System

## 1. Atmosphere & Identity

Trekie is a quiet command center for real work: calm, serious, precise, and
humane. The signature is restrained density with semantic color—surfaces and
controls stay quiet so the user's current decision, such as confirming an Inbox
destination, carries the visual weight.

## 2. Color

| Role | Token | Light | Dark | Usage |
|---|---|---|---|---|
| Canvas | `--color-canvas` | `#fbfbfa` | `#161615` | Page background |
| Surface | `--color-surface` | `#ffffff` | `#1e1e1c` | Cards and fields |
| Elevated | `--color-elevated` | `#ffffff` | `#262624` | Dialogs and popovers |
| Border | `--color-border` | `#e4e4e1` | `#33332f` | Quiet separation |
| Strong border | `--color-border-strong` | `#d0d0cc` | `#45453f` | Input and action boundaries |
| Primary text | `--color-text-primary` | `#1c1c1a` | `#f2f2ef` | Body and headings |
| Secondary text | `--color-text-secondary` | `#55554f` | `#b8b8b1` | Explanations and metadata |
| Muted text | `--color-text-muted` | `#7a7a73` | `#8d8d85` | Labels and timestamps |
| Accent | `--color-accent` | `#2f5d50` | `#7fb3a1` | Confirm and primary actions |
| Accent hover | `--color-accent-hover` | `#264c42` | `#93c2b1` | Hover state |
| Critical | `--color-critical` | `#9b3025` | `#e08b80` | Recoverable errors and delete |
| Critical contrast | `--color-critical-contrast` | `#ffffff` | `#2a100d` | Text on critical actions |

Accent is reserved for interactive actions. Status meaning is paired with
text, labels, or structure; color never carries the meaning alone.

## 3. Typography

The system uses the platform sans stack already declared in
`web/src/styles.css`. The product scale is 13, 14, 16, 18, 24, 32, and 40px,
with UI line-height `1.45` and reading line-height `1.6`. Body text stays at
16px or 14px for secondary information; headings use the 24px page-title step.

## 4. Spacing & Layout

Spacing uses a 4px base unit through Tailwind's `--spacing` token. Inbox cards
use 12px radii and 8px controls. Primary content remains a readable single
column; dialogs constrain long forms to a scrollable panel and preserve 44px
minimum action targets.

## 5. Components

### Inbox capture card

- **Structure:** capture content and provenance, suggestion card, destination
  form or trade-off card, archive/delete actions.
- **Variants:** suggested, manually classified, editing, trade-off review,
  processing, error.
- **States:** default, focus, disabled, loading, error, empty Inbox.
- **Accessibility:** semantic list items, labeled controls, visible focus,
  recoverable destructive action, explicit confirmation.

### Suggestion card

- **Structure:** destination recommendation, reason, expandable evidence/effect/
  reversal contract, Use suggestion and Edit suggestion actions.
- **Variants:** AI draft, user-overridden pending draft.
- **States:** collapsed, details expanded, editing, accepted, rejected.
- **Accessibility:** the details toggle exposes `aria-expanded`; proposal copy
  is separate from the original capture.

### Destination form

- **Structure:** destination-specific labeled fields and optional Project
  selector.
- **Variants:** Task, Note, Idea, Question, Source, Decision, Project.
- **States:** editable, invalid, confirming, saving.
- **Accessibility:** every field has a label; destination selection is explicit;
  confirmation is separate from editing.

### Trade-off card

- **Structure:** activation, accepted-plan context, attention cost, effect,
  reversal, approve/not-now actions.
- **States:** awaiting approval, activating, cancelled.
- **Accessibility:** approval is explicit and no commitment is created before it.

### Hierarchy evidence card

- **Structure:** desired Goal result or Area name, lifecycle label, derived
  Project evidence summary, and links to the inspectable detail surface.
- **Variants:** Goal, Area, linked Project.
- **States:** populated, empty evidence, paused/archived, loading, not found.
- **Accessibility:** lifecycle meaning is written as text; evidence counts are
  readable without color or position; links have unique object names.

### Hierarchy form

- **Structure:** one labeled field group for an Area or Goal, optional Area
  selector, inline validation, and one explicit create action.
- **States:** editing, invalid, saving, saved, recoverable error.
- **Accessibility:** every field has a label, errors use `role="alert"`, and
  failed saves keep the entered values available for retry.

### Project hierarchy panel

- **Structure:** explicit Goal and direct Area selectors, current relation
  explanation, and one save action.
- **States:** unlinked, linked directly, linked through Goal, saving, stale/error.
- **Accessibility:** relation semantics are text, selectors are labeled, and a
  stale save leaves the Project context visible until the user reloads.

### Mobile action sheet

- **Structure:** a labeled full-height `100dvh` surface, a quiet backdrop, an
  explicit close action, and one ordered content column.
- **Variants:** navigation, notifications, Capture, and governed agent pairing.
- **States:** closed, open, loading, error, and recoverable dismissal.
- **Interaction:** Escape and the backdrop dismiss when safe; the invoking
  control regains focus; background scrolling is locked while the sheet is open.
- **Accessibility:** the surface uses `role="dialog"` and `aria-modal`, the
  heading names it, all actions meet the 44px target, and keyboard focus stays
  inside until dismissal.

## 6. Motion & Interaction

The current product uses feedback through focus, hover, disabled, loading, and
dialog state rather than decorative motion. Reduced-motion preferences are
honored globally in `web/src/styles.css`. Mobile sheets currently open without
decorative motion; any future panel transition must stay within the 180–240ms
system range and preserve keyboard reachability.

## 7. Depth & Surface

Trekie uses a mixed, border-led strategy: cards and dialogs use tokenized borders
and tonal surface changes; elevation is reserved for dialogs where existing
components use a restrained shadow. Avoid introducing arbitrary shadows or raw
colors.

## 8. Accessibility Constraints & Accepted Debt

The target is WCAG 2.2 AA: visible focus, keyboard-operable controls, labeled
form fields, readable contrast, 44px action targets, and reduced-motion support.

The Inbox uses an `820px` main reading column on larger screens, keeping prose
and decision controls close to a 70–80 character measure while allowing the
responsive shell to use the available viewport on small screens. The current
Ticket 13 browser evidence covers keyboard-reachable batch-dialog focus and
restoration to the invoking control.
