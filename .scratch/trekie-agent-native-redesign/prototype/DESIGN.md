# Trekie Agent-Native Prototype Design System

## 0. Research Log

- Static references: latest generated Today, Project, and Needs You screens → selected as one connected light-mode family; the family combines Linear's compact work grammar with Basecamp's humane clarity.
- Embedded references: Linear app system + minimalist-ui skill → used for precise type hierarchy, quiet surfaces, concise labels, and restrained motion.
- Interaction reference: beui.dev `tabs`, `drawer`, `action-swap`, and `animated-toast-stack` sources → adapted as CSS-only underline tabs, interruptible inspector transitions, action-state swaps, and short-lived confirmation feedback.
- Existing product context: Trekie constitution, canonical ontology, and V2 redesign map → used for Goal, Project, Milestone, Todo, Question, Decision, Deliverable, Inbox, Today, Change request, Evidence, and Agent-change language.
- Skipped lanes: Lazyweb and new image generation — the user already supplied a concrete generated reference family and this is a throwaway flow prototype, not a new visual exploration.

## 1. Atmosphere & Identity

Quiet operational paper with a restrained olive signal. Trekie should feel like a clear desk where an Agent has already done the sorting: warm editorial paper, white work surfaces, sparse dividers, calm green readiness, and a human, independent character. The signature is a compact current-work surface that keeps the current commitment visible while the rest of the system recedes until it is relevant.

This is a prototype, not production UI. It deliberately tests the interaction model and visual hierarchy before the V2 surface is promoted into the application.

### Accepted visual refinement

The user-selected visual reference at [`evidence/style-reference-olive-editorial.png`](./evidence/style-reference-olive-editorial.png) is now the preferred look-and-feel target for the next visual pass. It changes visual expression only; the approved information architecture, ontology, authority, privacy, continuity, and low-typing rules remain binding.

- Use a warm ivory/off-white canvas, near-white surfaces, thin neutral rules, restrained shadows, and generous editorial spacing.
- Use an olive family for Trekie identity, selected navigation, healthy/readiness cues, and primary actions. Keep coral reserved for destructive or genuinely time-critical states as required by the product contract.
- Use a strong serif display face for page titles and wordmark character, paired with a highly readable sans-serif for body copy, controls, metadata, and tables.
- Prefer quiet line iconography when it improves scanning, but always pair icons with visible labels and keep every control keyboard reachable. No icon-only navigation or decorative AI imagery.
- Favor a confident current-work card, airy row/table rhythm, clear section rules, and calm density. Do not copy the reference image’s example features, labels, or workflow semantics.
- Tune the exact olive palette, type pairing, radius, and shadow values in the visual-language ticket and validate them against the accessibility constraints before applying them to production UI.

## 2. Color

### Palette

| Role | Token | Value | Usage |
|------|-------|-------|-------|
| Canvas | `--color-canvas` | `#f8f7f2` | Warm paper application background |
| Surface | `--color-surface` | `#fffefa` | Main work surfaces |
| Surface warm | `--color-surface-warm` | `#fbfaf5` | Current-work surface |
| Surface muted | `--color-surface-muted` | `#f0f0e9` | Sidebar, quiet controls |
| Surface tint | `--color-surface-tint` | `#eef1e8` | Selected rows, intent composer |
| Ink | `--color-ink` | `#202623` | Primary text |
| Ink muted | `--color-ink-muted` | `#68716a` | Supporting text |
| Ink faint | `--color-ink-faint` | `#555e57` | Metadata and disabled text |
| Line | `--color-line` | `#dcded4` | Structural dividers |
| Line subtle | `--color-line-subtle` | `#e8e9e1` | Soft row separation |
| Accent | `--color-accent` | `#566b42` | Olive primary action and selected state |
| Accent hover | `--color-accent-hover` | `#455835` | Accent hover/pressed state |
| Accent soft | `--color-accent-soft` | `#e7ecdf` | Olive selected background |
| Moss | `--color-moss` | `#4c704d` | Ready, active, healthy state |
| Moss soft | `--color-moss-soft` | `#e7eee5` | Moss background |
| Amber | `--color-amber` | `#7c5115` | Waiting, attention state |
| Amber soft | `--color-amber-soft` | `#f7eedf` | Amber background |
| Coral | `--color-coral` | `#a04437` | Reject/destructive action only |
| Coral soft | `--color-coral-soft` | `#fae9e4` | Coral background |
| Focus | `--color-focus` | `#597548` | Keyboard focus ring |

Accent and status colors always appear with text or a visible status dot. Coral is reserved for destructive/rejection actions or genuinely time-critical states. No decorative gradient is used.

## 3. Typography

### Scale

| Level | Size | Weight | Line height | Usage |
|-------|------|--------|-------------|-------|
| Display | `40px` | 590 | 1.08 | Page title only |
| H1 | `32px` | 590 | 1.15 | Project title |
| H2 | `24px` | 510 | 1.25 | Section title |
| H3 | `18px` | 590 | 1.35 | Work group title |
| Body | `16px` | 400 | 1.5 | Todo and explanation copy |
| Body medium | `16px` | 510 | 1.5 | Navigation and controls |
| Small | `14px` | 400 | 1.45 | Supporting information |
| Small medium | `14px` | 510 | 1.45 | Chips and row metadata |
| Caption | `13px` | 510 | 1.4 | Overlines, timestamps, shortcuts |

### Font Stack

- Display: `Georgia, "Times New Roman", serif` for the wordmark and page/project titles.
- UI: `"Avenir Next", "Segoe UI", sans-serif` for navigation, controls, metadata, and body copy.
- Mono: `ui-monospace, SFMono-Regular, Menlo, monospace`

Use a maximum of two families. Body copy is concise; the prototype has no long-form text surface.

### CSS token names

- `--type-display-size`, `--type-h1-size`, `--type-h2-size`, `--type-h3-size`, `--type-body-size`, `--type-small-size`, `--type-caption-size`
- `--type-display-leading`, `--type-h1-leading`, `--type-h2-leading`, `--type-body-leading`, `--type-small-leading`, `--type-caption-leading`
- `--weight-readable`: `400`, `--weight-ui`: `510`, `--weight-strong`: `590`
- `--tracking-display`: `-0.02em`, `--tracking-heading`: `-0.01em`
- `--font-display`: `Georgia, "Times New Roman", serif`
- `--font-ui`: `"Avenir Next", "Segoe UI", sans-serif`

## 4. Spacing & Layout

### Base Unit

All spacing derives from 4px.

| Token | Value | Usage |
|-------|-------|-------|
| `--space-1` | `4px` | Dot-to-label, micro gaps |
| `--space-2` | `8px` | Inline groups, compact rows |
| `--space-3` | `12px` | Control padding |
| `--space-4` | `16px` | Row and surface padding |
| `--space-5` | `20px` | Section inner rhythm |
| `--space-6` | `24px` | Main gutters |
| `--space-8` | `32px` | Page sections |
| `--space-10` | `40px` | Project header breathing room |
| `--space-12` | `48px` | Major page rhythm |

The desktop shell uses a 232px navigation rail, a flexible main column, and a 344px inspector when open. The main content maxes out near 1200px. At 900px the inspector becomes an inline lower surface; at 680px the rail becomes a horizontal navigation strip and the layout becomes one column.

### Geometry and depth tokens

- `--rail-width`: `232px`
- `--inspector-width`: `344px`
- `--content-max`: `1200px`
- `--control-height`: `40px`
- `--line-width`: `1px`
- `--line-width-strong`: `2px`
- `--focus-ring-width`: `3px`
- `--focus-ring-offset`: `2px`
- `--topbar-height`: `64px`
- `--topbar-height-mobile`: `56px`
- `--topbar-blur`: `16px`
- `--work-row-min-height`: `68px`
- `--text-measure`: `640px`
- `--project-title-measure`: `760px`
- `--showcase-min-column`: `200px`
- `--press-distance`: `1px`
- `--underline-overlap`: `-1px`
- `--toast-bottom`: `72px`
- `--toast-max-width`: `420px`
- `--toast-mobile-bottom`: `60px`
- `--sr-only-size`: `1px`
- `--sr-only-offset`: `-1px`
- `--radius-control`: `8px`
- `--radius-panel`: `12px`
- `--radius-pill`: `999px`
- `--shadow-overlay`: `0 16px 40px rgba(46, 57, 42, 0.13)`
- `--shadow-card`: `0 8px 24px rgba(46, 57, 42, 0.06)`
- `--shadow-press`: `0 2px 0 rgba(46, 57, 42, 0.08)`

## 5. Components

### App shell and navigation

- **Structure:** application landmark → rail/compact nav → main landmark → optional inspector → prototype control.
- **Variants:** desktop rail, tablet rail, mobile horizontal strip.
- **States:** default, hover, active, focus, disabled.
- **Accessibility:** real links/buttons, current route announced with `aria-current`, visible focus ring, no icon-only navigation.
- **Primary action:** the existing Intent composer is also reachable as a compact `Add intent` action in the rail; the action opens the same one-line input.
- **Responsive cue:** mobile horizontal strips remain swipe/keyboard scrollable and use a right-edge fade to signal additional destinations.
- **Motion:** active/hover color transitions only; route content fades in using the standard transition.

### Work row

- **Structure:** button row → status dot + title → optional project/group → target or assignee metadata.
- **Variants:** current, next, compact, selected, done.
- **States:** default, hover, active, focus, disabled, empty list, stale/error metadata.
- **Accessibility:** entire row is keyboard reachable; status text is never color-only; title is the accessible name.
- **Motion:** 150ms background/transform feedback; no layout animation.

### Property chip

- **Structure:** button with visible label and optional status dot.
- **Variants:** lifecycle, target date, assignee, dependency, tag.
- **States:** default, hover, active, focus, disabled.
- **Accessibility:** label includes the property and value; clicking changes only the in-memory prototype state.
- **Motion:** 150ms color transition; value changes use an action-swap-style opacity/blur-free text swap.

### Project header and tabs

- **Structure:** overline → title/outcome → property cluster → tablist.
- **Variants:** overview, work, decisions, activity.
- **States:** default, active, focus, disabled, empty tab.
- **Accessibility:** tabs use `role=tablist`, `role=tab`, `aria-selected`, roving `tabindex`, and Left/Right/Home/End keyboard navigation while keeping one visible panel.
- **Motion:** active underline moves through an interruptible transform/opacity transition inspired by beui.dev `tabs`.

### Inspector

- **Structure:** aside/dialog → close action → selected object's structured properties → source/evidence → compact actions.
- **Variants:** Todo inspector, Project inspector, decision detail.
- **States:** closed, open, loading, stale, error, empty selection.
- **Accessibility:** dialog label, Escape closes, focus returns to opener, buttons remain keyboard reachable.
- **Motion:** right-side panel enters with a 220ms transform/opacity transition inspired by beui.dev `drawer`; reduced motion disables transform.

### Decision surface

- **Structure:** queue header/filter → decision rows → selected request detail → effect/evidence/diff → actions.
- **Variants:** approval, clarification, agent-change digest.
- **States:** default, selected, approved, edited, rejected, empty, stale/error.
- **Accessibility:** selected decision is announced; effect and destination are visible before action; approval buttons are explicit.
- **Motion:** selection uses a soft surface tint; confirmation uses a short toast with an undo action inspired by beui.dev `animated-toast-stack`.

### Intent composer

- **Structure:** single-line labeled input → submit button → optional shortcut hint.
- **Proposal state:** after submit, a compact Agent mapping shows one typed before/after effect with Apply, Keep, or Undo; no second form is introduced.
- **Variants:** idle, filled, submitted, empty, error.
- **States:** default, focus, disabled, submitting, submitted, error.
- **Accessibility:** visible label, Enter submits, error is announced in the live region; this is the only freeform text field in the core flow.
- **Motion:** submit swaps to a short confirmation state; no expanding chat or text area.

### Onboarding

- **Structure:** progress → one decision surface → direct choices → generated Goal/Project/Todo preview → correction → Today.
- **States:** welcome, Agent/source selection, bounded scope, structure preview, correction, and ready.
- **Interaction:** no text input is required; choices are bounded and reversible in the prototype, and the User can correct meaning without explaining it.
- **Authority cue:** the initial scope may read work meaning and draft structure; external, shared, financial, and deadline changes are explicitly outside it.
- **Accessibility:** progress is a labeled list; every choice and Back action is keyboard reachable, has visible focus, and announces the resulting step.

### Prototype control bar

- **Structure:** fixed labeled control → screen links → reset control.
- **Variants:** Today, Onboarding, Project, Needs you, Showcase.
- **Responsive behavior:** centered labeled utility strip in normal flow on desktop and directly below the topbar on mobile so test controls never cover product content.
- **States:** default, active, focus.
- **Accessibility:** clearly labeled as prototype-only and keyboard reachable.
- **Motion:** 150ms selection transition.

## 6. Motion & Interaction

| Type | Duration | Easing | Usage |
|------|----------|--------|-------|
| Micro | `150ms` | `ease-out` | Hover, press, chip state |
| Standard | `220ms` | `ease-in-out` | Inspector and tab content |
| Emphasis | `400ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | Route reveal only |

Only `transform`, `opacity`, `background-color`, and `color` transition. No animation is decorative. `prefers-reduced-motion: reduce` sets transition duration to zero and removes transform. The prototype's interaction grammar is: direct manipulation first, compact action-swap feedback second, drawer only for detail, conversation last.

## 7. Depth & Surface

Strategy: mixed, with tonal shift as the primary hierarchy and a restrained shadow only for the inspector and prototype bar.

- Canvas and surfaces use warm tonal separation before borders.
- Standard surfaces use `1px solid var(--color-line-subtle)`.
- Elevated overlays use `var(--shadow-overlay)`.
- No nested card stacks. A work group is open on the page; only the selected object receives an inspector surface.

## 8. Accessibility Constraints & Accepted Debt

### Constraints

- WCAG 2.2 AA target: at least 4.5:1 body text contrast and 3:1 large text contrast.
- Every interactive element is keyboard reachable and has visible focus.
- Status uses text plus a dot or label, never color alone.
- Escape closes the inspector and returns focus to its opener.
- The entire core flow works without typing except the optional one-line Intent composer.
- Primary content reflows to one readable column at 375px without horizontal scrolling.
- Reduced motion disables non-essential transforms.

### Accepted Debt

| Item | Location | Why accepted | Exit |
|------|----------|--------------|------|
| In-memory state only | `prototype/index.html` | This prototype tests UX, not persistence | Replace with production V2 state after IA validation |
| No production auth or server mutations | `prototype/index.html` | Keeps the experiment isolated | Rebuild through governed API/MCP contracts |
| Visual references are conceptual renders | `prototype/DESIGN.md` | The user is validating IA and interaction, not pixel parity | Re-run visual QA after selected IA becomes product UI |
