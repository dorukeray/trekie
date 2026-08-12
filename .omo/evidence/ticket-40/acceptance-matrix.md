# Ticket 40 acceptance matrix

All scenarios below were run against the real Bun API, Vite web server, Postgres
database, and Chromium browser surface. The canonical fixture is the Ticket 40
continuity journey: “finalize Trekie product architecture” → “define the Focus
interaction” → “scope is unclear” → “meaningful progress” → “specify blocked-session
interventions”.

| Criterion | Exact invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Blockers verified | `rg -n "Status|\[x\]" docs/planning/trekie-v1/issues/{05-recover-blocked-focus,06-pause-resume-interrupted-focus,07-rebuild-today-after-change,18-explainable-ai-plan}.md` | Tickets 05, 06, 07, and 18 each report `Status: done`; every issue checklist item is checked. | `.omo/evidence/ticket-40/blockers-verification.log` |
| Keyboard continuity loop | `bunx playwright test e2e/accessibility-continuity.spec.ts --reporter=line` | 3/3 tests pass; the canonical journey reaches Today → Focus prep → Active → Blocked → intervention → completion → Resume → Replan, using keyboard activation and semantic locators. | `.omo/evidence/ticket-40/accessibility-final-5.log` |
| Focus, landmarks, names, and non-pointer operation | Same focused Playwright invocation | Skip link receives focus and moves focus to `#main-content`; Start Focus receives a visible `solid` focus outline; enabled controls have non-negative tab order; headings, labels, roles, and links are queried by accessible name. | `.omo/evidence/ticket-40/accessibility-final-5.log` |
| State announcements | Same focused Playwright invocation | The real DOM announces Focus preparation/started/blocked/intervention/session completion/Resume/Replan/proposal/acceptance text; visual timer has `aria-live="off"`, while timer and sync announcers are polite and atomic. | `.omo/evidence/ticket-40/accessibility-final-5.log` |
| Synchronization error and recovery | Focused test `synchronization errors announce recovery without losing the draft` aborts `focus.updateNotes`, then removes the route and retries. | Error state announces “not synchronized”; the typed draft remains intact; retry announces “synchronized”. | `.omo/evidence/ticket-40/accessibility-final-5.log` |
| Reduced motion | Focused test `reduced motion removes transition duration while preserving the real surface` with `page.emulateMedia({ reducedMotion: 'reduce' })`. | `matchMedia('(prefers-reduced-motion: reduce)').matches === true`; computed transition duration is ≤ 0.01ms. | `.omo/evidence/ticket-40/accessibility-final-5.log` |
| Touch size and responsive overflow | `bunx playwright test e2e/ticket-40-visual.spec.ts --reporter=line` | Visual test passes at 375, 768, and 1280 CSS px; continuity action geometry is checked in the focused journey; `document.documentElement.scrollWidth <= window.innerWidth` at every capture. | `.omo/evidence/ticket-40/visual-final-3.log`; `.omo/evidence/ticket-40/visual/` |
| Fresh visual QA | Same visual invocation, followed by `file .omo/evidence/ticket-40/visual/*.png` and direct inspection. | Six non-empty PNGs exist: Today and Focus prep at 375×900, 768×900, and 1280×900 (Today 375 is full-page 375×1108). | `.omo/evidence/ticket-40/visual/*.png`; `.omo/evidence/ticket-40/visual-qa.md` |
| Framework/domain regression suite | `bun run test` | 38 Vitest files and 426/426 tests pass. | `.omo/evidence/ticket-40/vitest-final-2.log` |
| Type/build gates | `bun run typecheck`; `bun run build` | API and web typechecks pass; production build exits 0. | `.omo/evidence/ticket-40/typecheck-final-2.log`; `.omo/evidence/ticket-40/build-final-2.log` |
| Database migration gate | `bun run db:generate`; `bun run db:migrate` | Generate reports no schema changes; migration runner exits 0 with “Migrations applied.” | `.omo/evidence/ticket-40/db-generate-final-2.log`; `.omo/evidence/ticket-40/db-migrate-final-2.log` |
| Full application E2E | `bun run test:e2e` | 89/89 Playwright tests pass, including the Ticket 40 focused and visual tests. | `.omo/evidence/ticket-40/playwright-full-final-4.log` |
| Patch hygiene | `git diff --check` | No whitespace errors. | `.omo/evidence/ticket-40/diff-check-final.log` |

No Ticket 40 database, API, or ownership boundary changes were needed. Existing
owner-scoped mutations remain authoritative; the slice adds accessible state
communication and real-surface verification around them.
