# 03 — Restore full browser coverage against V2 surfaces

**Type:** implementation

**Status:** ready-for-agent

**Blocked by:** 02

## Outcome

The browser suite validates the active V2 product again without deleting or
weakening the coverage built during V1. Fixtures that only needed a plan now use
the durable plan contract instead of the removed Today builder; onboarding
fixtures follow the one-line setup; legacy Focus and Notes routes stay directly
reachable until their replacement ticket ships.

## Acceptance

- [ ] A shared E2E support helper creates a workspace and prepares an accepted
      plan through the same owner-scoped plan proposal/acceptance contract the app
      uses. It must not seed database rows directly or bypass plan validation.
- [ ] Fixtures that used `Build today` keep their original intent: proposal is
      not current work, acceptance is explicit, superseding and replanning remain
      observable, and prohibited silent mutation is still asserted.
- [ ] `e2e/onboarding.spec.ts` is rewritten for the V2 one-line setup and still
      covers the happy path, empty/error recovery, deferral and resume, reload,
      and cross-workspace privacy.
- [ ] Existing-work import is reachable again from the active product and both
      `e2e/onboarding-import.spec.ts` journeys pass. Imported rows still enter
      Inbox as private Captures and never become active work silently.
- [ ] Focus and Notes fixtures navigate directly to their routes instead of
      primary navigation. Their assertions remain unchanged until Ticket 04
      replaces those surfaces.
- [ ] The full Playwright suite passes with no test deleted, skipped, or narrowed
      to a weaker assertion. Any genuinely obsolete assertion is replaced by an
      equally strong assertion on the V2 contract.
- [ ] `bun run typecheck`, `bun run test`, `bun run build`, and
      `bun run test:e2e` pass in a clean run.
- [ ] A coverage map in the ticket evidence names every migrated fixture and the
      behavior it still protects.

## Implementation surface

- `e2e/` — shared setup helper and migrated specs
- `web/src/components/agent-native-onboarding.tsx` — import entry if import
  returns inside setup
- `web/src/routes/onboarding.tsx` — import destination if it lives beside setup
- `api/src/trpc/routers/onboarding.ts` — only if the reachable import path needs
  an existing procedure exposed again

## Notes

- The V2 Today surface intentionally has no planning form. Plan creation belongs
  to the Agent-maintained planning contract; the browser suite should set up that
  state through the durable mutation, then assert the User-visible plan,
  acceptance, Focus, and continuity behavior.
- Do not restore removed Focus or Notes navigation links to make tests pass.
- Do not remove the legacy routes in this ticket; that is Ticket 04.
