# V2-01 acceptance evidence

## Real app

Authenticated browser session on `http://localhost:3517`:

- `/today` rendered the new empty decision surface after setup was deferred.
- Primary navigation showed Today, Projects, Needs you, Goals, and Agents. Focus, Notes, and Review links were absent.
- A one-line intent was submitted through the real API, the Needs you count updated, and the exact original wording appeared in `/inbox` after navigation.
- When the browser was offline, the same composer saved a line on the device; after reconnecting, it synchronized and appeared in `/inbox`.
- Mobile navigation opened and retained the same V2 primary destinations.

## Responsive visual checks

- Desktop: 1280 × 800, no horizontal overflow.
- Tablet: 768 × 900, no horizontal overflow.
- Mobile: 375 × 812, no horizontal overflow; compact bottom navigation remained available.
- `prefers-color-scheme: light` was applied during capture and the warm neutral palette rendered as intended.

Screenshots:

- [`today-desktop.png`](./visual/today-desktop.png)
- [`today-tablet.png`](./visual/today-tablet.png)
- [`today-mobile.png`](./visual/today-mobile.png)

## Automated checks

- `bun run test`: passed, 39 files / 430 tests.
- `bunx playwright test e2e/agent-native-today.spec.ts`: passed, 1 test.
- `bun run typecheck`: passed for API and web.
- `bun run build`: passed for API and web.
- `git diff --check`: passed.

The full legacy e2e command was started and stopped after the old continuity tests began timing out on the intentionally removed `Build today` and Focus controls. The focused V2 seam is the applicable browser contract for this ticket; migration of those old fixtures is a recorded next item.
