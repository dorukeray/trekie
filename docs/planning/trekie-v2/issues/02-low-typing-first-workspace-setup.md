# 02 — Low-typing first workspace setup

**Type:** implementation

**Status:** done

**Blocked by:** 01

## Outcome

A new account reaches an inspectable, explicitly accepted starting point through
one line of text and compact review choices. The seven-step onboarding form is no
longer the setup surface. Trekie derives the Project, first Todo, definition of
done, and working defaults from the User's line, shows that structure as a draft,
and creates a proposed Today plan that only becomes current when the User accepts
it.

## Acceptance

- [x] A new account lands on one private setup surface with a single-line input
      and no textarea or multi-field setup form.
- [x] The line is limited to 240 characters, and empty input cannot be submitted.
- [x] One short result derives an inspectable Project, first Todo, definition of
      done, and direction without requesting more writing.
- [x] The derived structure is visibly a draft and does not create active work
      before the User prepares and accepts a Today proposal.
- [x] The User can change the line; the previous draft is replaced only after the
      new line is saved, and the workspace stays private.
- [x] Setup can be deferred without losing the workspace; Today stays usable and
      `/onboarding` can be resumed.
- [x] Preparing a Today proposal is a separate, explicit step; the proposal names
      the Project, first Todo, and capacity.
- [x] Accepting the proposal is the only action that makes it the current Today
      plan, and completion lands on `/today`.
- [x] The draft and proposal survive reload with their durable state intact.
- [x] Failed preparation or acceptance keeps the existing state and surfaces a
      recoverable error instead of silently changing work.
- [x] The setup surface works at 1280, 768, and 375 CSS pixels without horizontal
      overflow.
- [x] The replacement does not silently rewrite the V1 browser suite; the
      remaining Today-builder and Focus/Notes fixture failures are recorded as the
      next migration ticket.

## Implementation surface

- `web/src/components/agent-native-onboarding.tsx`
- `web/src/routes/onboarding.tsx`
- `api/src/trpc/routers/onboarding.ts`
- `api/src/domain/onboarding.ts`
- `web/src/styles.css`
- `e2e/agent-native-onboarding.spec.ts`
- `e2e/agent-native-today.spec.ts`
- `DESIGN.md`

## Verification

See [`v2-02/work-report.json`](../../../../.omo/evidence/v2-02/work-report.json)
and [`v2-02/acceptance.md`](../../../../.omo/evidence/v2-02/acceptance.md).
API and web typecheck, the production build, the domain suite (431/431), the
focused onboarding journey (2/2), and the V2 Today journey (1/1) passed. The full
legacy browser suite passed 50/99; all 49 failures are recorded against the two
intentionally removed V1 surfaces and are the scope of the next ticket.

## Explicitly next

- Restore full browser coverage against the V2 surfaces without deleting the
  intent of the V1 fixtures: build plans through the durable plan contract and
  reach legacy Focus/Notes routes directly until their replacement ships.
- Restore an existing-work import or Agent/source choice inside low-typing setup.
  The V1 import step is no longer reachable from `/onboarding`; its API and tests
  remain, and the capability must not be silently lost.
- Remove legacy Focus and Notes routes after their V2 replacements are shipped
  and verified.
