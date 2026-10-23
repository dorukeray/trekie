# Trekie V2 implementation handoff

This is the active implementation track for the agent-native product direction.
V1 remains a completed historical baseline in
`docs/planning/trekie-v1/HANDOFF.md`; V2 tickets replace its interaction model
incrementally through production vertical slices.

## Product constraints

- Today is the primary decision surface: current work, what follows, and only
  what needs the User.
- Trekie owns structured intent, commitments, decisions, authority, and
  continuity. Source tools retain activity and evidence.
- Agents perform routine organization and state maintenance through governed
  interfaces; the User inspects and approves consequential changes.
- The User must not need to fill long forms or write walls of text. Conversation
  is a fallback input method, not the product shell.
- Focus and Notes are removed from the V2 product model. Legacy routes remain
  only while their migration slices are completed.
- Desktop-first, responsive mobile companion; no dashboard grid and no permanent
  chat sidebar.

## Delivery rule

Every V2 ticket is one production vertical slice through durable state, visible
behavior, permissions/privacy boundaries, failure and recovery states, automated
verification, and manual use through the real app. Do not prebuild later slices
or change V1 documents to make the V2 migration appear complete.

## Frontier

1. [Ticket 01 — Agent-native Today decision surface](./issues/01-agent-native-today.md) — **done**
2. [Ticket 02 — Low-typing first workspace setup](./issues/02-low-typing-first-workspace-setup.md) — **done**
3. [Ticket 03 — Restore full browser coverage against V2 surfaces](./issues/03-restore-browser-coverage.md) — **next**
4. Ticket 04 — Replace legacy Focus and Notes paths with V2 work and continuity
   surfaces — **blocked by 03**

The frontier is recalculated after each ticket. A downstream ticket must not
start until its blockers are done.

## Known migration debt

The V2 replacement is intentionally incomplete in the browser suite. A full
Playwright run after Tickets 01 and 02 passed **50/99**; all 49 failures target
one of the removed V1 surfaces:

- the seven-step onboarding and its import step;
- the V1 Today builder (`Build today`, capacity/outcome choices, `Accept plan`);
- Focus and Notes links in primary navigation.

Ticket 03 must restore this coverage without deleting tests. Ticket 01 and 02
completion evidence is in `.omo/evidence/v2-01/` and `.omo/evidence/v2-02/`.

## Completion records

### Ticket 01 — Agent-native Today

`/today` is a compact decision surface: current work or an honest empty state,
Next up, Needs you, and a one-line Intent composer. Focus, Notes, and Review are
absent from primary navigation. Intent creates durable Capture state online and
uses the existing continuity queue offline.

Evidence: `.omo/evidence/v2-01/work-report.json`,
`.omo/evidence/v2-01/acceptance.md`.

### Ticket 02 — Low-typing first workspace setup

`/onboarding` now takes one line of intent, derives an inspectable Project and
first Todo, prepares a proposed Today plan, and requires explicit acceptance
before the plan becomes current. Deferral, resume, line correction, reload, and
recoverable errors are covered through the real browser. The V1 seven-step form
is no longer reachable; existing-work import remains migration debt.

Evidence: `.omo/evidence/v2-02/work-report.json`,
`.omo/evidence/v2-02/acceptance.md`.
