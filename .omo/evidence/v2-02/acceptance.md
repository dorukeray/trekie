# V2-02 acceptance evidence

## Real app

Authenticated browser sessions on `http://localhost:3517`:

- A new account landed on `/onboarding` with the heading “Start with one thing.”,
  one single-line result field, a 240-character limit, and no textarea.
- Submitting “Prepare the customer interview outline” showed the derived Project,
  first Todo, and definition of done as an inspectable draft. No Project became
  active before the draft was prepared and accepted.
- “Prepare a Today proposal” produced a proposed plan naming the Project, first
  Todo, and Normal capacity. The proposal was explicitly marked as not yet the
  current plan.
- “Accept and open Today” made the plan current and landed on `/today`, where the
  first Todo appeared as the current move and Focus/Notes/Review were absent from
  primary navigation.
- The draft survived a full reload at the review step.
- “I’ll do this later” deferred setup without losing the workspace; Today remained
  usable and returning to `/onboarding` resumed the one-line entry point.
- “Change the line” returned to the one-line field without exposing another
  workspace’s data.

## Responsive visual checks

- Desktop: 1280 × 800.
- Tablet: 768 × 900.
- Mobile: 375 × 812.
- No horizontal overflow at any width; the mobile setup stack remained readable
  and every action kept a 44 px target.

Screenshots:

- [`visual/onboarding-welcome-1280.png`](./visual/onboarding-welcome-1280.png)
- [`visual/onboarding-draft-1280.png`](./visual/onboarding-draft-1280.png)
- [`visual/onboarding-proposal-1280.png`](./visual/onboarding-proposal-1280.png)
- [`visual/onboarding-welcome-768.png`](./visual/onboarding-welcome-768.png)
- [`visual/onboarding-draft-768.png`](./visual/onboarding-draft-768.png)
- [`visual/onboarding-proposal-768.png`](./visual/onboarding-proposal-768.png)
- [`visual/onboarding-welcome-375.png`](./visual/onboarding-welcome-375.png)
- [`visual/onboarding-draft-375-current.png`](./visual/onboarding-draft-375-current.png)
- [`visual/onboarding-proposal-375.png`](./visual/onboarding-proposal-375.png)

## Automated checks

- `bun run typecheck`: passed for API and web.
- `bun run test`: 39 files / 431 tests passed.
- `bun run build`: API and web production build passed; the existing Vite
  large-chunk warning remains.
- `bunx playwright test e2e/agent-native-onboarding.spec.ts`: 2/2 passed.
- `bunx playwright test e2e/agent-native-today.spec.ts`: 1/1 passed after updating
  the deferred-setup selector to the V2 onboarding contract.

## Known migration debt

A full `bunx playwright test` run passed 50/99. Every failure belongs to a fixture
that still seeks one of the intentionally removed V1 surfaces:

- the old seven-step onboarding and its import step;
- the V1 Today builder (`Build today`, capacity/outcome radios, `Accept plan`);
- Focus and Notes links in primary navigation.

No unrelated failure was observed: Questions, shared Projects, shared
commitments, shared Agent Reports, Weekly Review, Goals/Areas, Projects, Tasks,
Dependencies, data management, Agent MCP, Agent future items, and Agent Report
continuity passed in the same run.

The migration is the next V2 ticket. It must preserve each fixture’s coverage
intent rather than delete the tests: plan creation moves to the durable plan
proposal/acceptance contract, and legacy Focus/Notes routes remain reachable
directly until their V2 replacement ships.
