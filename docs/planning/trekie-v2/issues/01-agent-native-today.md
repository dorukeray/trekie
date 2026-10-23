# 01 — Agent-native Today decision surface

**Type:** implementation

**Status:** done

**Blocked by:** none

## Outcome

The real `/today` route now presents a compact agent-native decision surface instead of a planning builder: the current move when one exists, what follows, a small Needs you surface, and one short intent line. Existing durable plan and capture state is used; the slice does not duplicate source-tool activity or introduce a chat surface.

## Acceptance

- [x] Today has one clear heading and a compact explanation of what the surface does.
- [x] Current work, next up, and Needs you are separate visual surfaces.
- [x] Empty Today gives the User one short direction to take or a link to Needs you.
- [x] The intent composer is a single-line input with a 240-character boundary.
- [x] Submitting intent creates a durable Capture with the original wording preserved.
- [x] Offline submission uses the existing continuity queue and reports that it will sync.
- [x] Consequential work remains explicit: accepting a proposed Today plan is a visible action.
- [x] Focus, Notes, and Review are no longer visible in the primary navigation or the new Today surface.
- [x] The surface works at desktop, tablet, and mobile widths without horizontal overflow.
- [x] The full old V1 e2e suite is not silently rewritten; tests that seek the removed Build today/Focus flow are recorded as the next migration item.

## Implementation surface

- `web/src/components/agent-native-today.tsx`
- `web/src/routes/today.tsx`
- `web/src/components/app-shell.tsx`
- `web/src/styles.css`
- `e2e/agent-native-today.spec.ts`

## Verification

See [`v2-01/work-report.json`](../../../../.omo/evidence/v2-01/work-report.json) and [`v2-01/acceptance.md`](../../../../.omo/evidence/v2-01/acceptance.md). The package typecheck, production build, domain suite, focused V2 e2e test, and manual responsive checks passed. The interrupted legacy e2e run recorded six failures before termination, all at selectors for the superseded `Build today` or Focus flow; unrelated suites reached before termination passed.

## Explicitly next

- Replace the seven-step onboarding form with agent-assisted setup that can be completed with one-line intent and compact choices.
- Migrate the remaining V1 Today/Focus e2e fixtures to the V2 contract without weakening coverage.
- Remove legacy Focus and Notes routes/components after replacement surfaces are shipped and verified.
