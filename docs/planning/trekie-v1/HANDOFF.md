# Trekie V1 Implementation Handoff

**Audience:** implementation agents working in the Trekie repository  
**Status:** Ticket 39 complete; ready to continue the next dependency-frontier tickets
**Tracker:** local ticket files under [`issues/`](./issues/)  
**Current frontier:** Tickets 40 and 41 are unblocked after Ticket 39. Ticket 42 remains blocked by its listed predecessor tickets.

## Agent starter prompt

> You are implementing one assigned Trekie ticket. Read this handoff completely, then read the assigned ticket and every Product Design Bible module named in its Spec coverage. Work only on a ticket whose blockers are complete. Deliver the smallest complete vertical slice through persistence, application behavior, UI, failure states, and end-to-end verification. Do not broaden scope, silently invent product behavior, or start a downstream ticket. Finish by updating the ticket evidence and returning a structured Work Report.

## Mission

Build Trekie as an adaptive personal productivity system whose central continuity loop is:

> Capture → Project → Today → Focus → Session close → Resume → Finish

Trekie should reduce the cost of choosing, starting, continuing, and finishing meaningful work. It is intended for Doruk and Afşin as both a private personal work system and a narrowly shared Project thought space. Personal life context remains private; shared Projects expose only explicitly shared Project state.

## Current repository state

- Tickets 01–18 are done: a bun-workspaces monorepo (`api/` Bun + tRPC + better-auth + Drizzle + Postgres; `web/` Vite + TanStack Router SPA + TanStack Query + tRPC client) with a private workspace, first Capture, Capture → active Project, an accepted reload-durable Today plan, the first complete Focus continuity loop, blocked-session recovery, pause/resume, Today replanning (protect/reduce/replace/remove overrides, explainable before/after diff, accept supersedes / reject leaves unchanged), a Project page with current state, Tasks, Workstreams, next-action invariant enforcement, Activity log, Questions/Decisions tabs (open Questions recorded separately from Tasks; immutable Decisions; correction/supersession/reversal creates a linked record and never rewrites the prior Decision), Dependencies (open Dependencies honestly mark affected Tasks Blocked or Waiting while surfacing alternative work; resolving proposes unblocking which the user must accept; cancel/reopen preserves history), Project-linked Notes and file references (create/link from the Project context, retrievable from current-state and Resume views, non-destructive unlinking, missing files shown in a recoverable unavailable state), governed Inbox processing (editable, separate classification suggestions for Task/Note/Idea/Question/Source/Decision/Project; individual + batch with provenance; promotion shows the attention trade-off against the accepted Today plan before activation; archive retrievable, delete recoverable), Project completion with Artifact (result, final summary, lessons, definition-of-done check, explicit disposition of every incomplete Task; terminal Project stays inspectable and cannot silently return to Active), multiformat Capture provenance (voice/link/image/file/shared-content inputs retain original metadata, honest extraction state, and source-Capture links), sourced Notes with mixed integrity blocks, inspectable source metadata, local-first recovery, backlink-preserving Task/Project/Decision/Draft conversions, deterministic Topic search/context resurfacing with exact/semantic separation, relevance explanations, integrity-visible relevant Notes, dismissal feedback, Topic bundles, manual calendar constraints and Routines in Today plans with honest capacity, visible buffers, fixed-event protection, flexible movement, and conflict resolution choices, plus explainable deterministic plan recommendations with recommendation/reason/evidence/effect/confidence/reversal, overrideable protect/reduce/exclude/replace/reorder controls, accepted-plan revision stale guards, manual fallback copy, and Undo for accepted plan changes.
- The local tracker contains 42 dependency-ordered tracer-bullet tickets and 245 observable acceptance checks.
- Ticket 19 is also done: Recovery Today summarizes last progress, unresolved issues, current constraints, and Projects needing a Decision; it supports reduced-capacity planning, explicit continue/pause/reduce/end decisions, and direct Focus handoff. Evidence: `docs/evidence/ticket-19-work-report.json`.
- All 82 user stories map to design and verification modules.
- The ticket dependency graph is acyclic.
- Tickets 20, 21, 22, 23, 24, 25, and 31 are done. Ticket 25 now unblocks the existing-work import and trial paths; the dependency frontier also includes Tickets 28, 30, 32, 33, 40, and 41.
- Ticket 42 is the final full-product integration and real-workday grill.

Do not infer an existing framework, runtime, database, deployment model, or test convention. None has been frozen in the product specification.

## Source-of-truth hierarchy

Read sources in this order:

1. [Trekie Constitution](../../CONSTITUTION.md) governs product purpose and promise.
2. [Product Design Bible index](../../PRODUCT-DESIGN-BIBLE.md) and its modules govern interaction design and product behavior.
3. The assigned ticket governs the current implementation slice, blockers, and observable acceptance criteria.
4. Existing accepted technical Decisions and ADRs govern implementation architecture.

If two sources conflict:

- do not silently choose;
- preserve the higher-authority product meaning;
- report the conflict as an open Question or blocker;
- propose the smallest reversible resolution.

The [user-story traceability map](../../product-design-bible/02-user-stories.md#user-story-traceability) resolves M01–M20 module codes used by tickets.

## Frozen product constraints

These are not implementation suggestions:

- Desktop-first, responsive mobile companion.
- One primary action per screen.
- No dashboard-first experience.
- No permanent AI chat sidebar.
- AI appears contextually.
- Familiar productivity terminology.
- No fantasy visuals.
- No shame mechanics.
- No dense widget grid.
- No arbitrary customization initially.
- No auto-changing consequential data.
- Every active Project requires a valid next action.
- Every Focus session ends with continuity.
- Today never shows the entire system.

Further non-negotiable boundaries:

- AI proposals show recommendation, reason, evidence, effect, and reversal.
- Users approve consequential changes and can reverse accepted reversible changes.
- Every core action has a manual path when AI is unavailable.
- Personal Today, capacity, Focus details, Reviews, private Notes, behavioral patterns, and life context are private by default.
- Shared Project membership never implies access to another member’s personal space.
- Coding agents report repository work to Trekie but never read or manage Trekie state.

## Ticket execution protocol

### 1. Work only the frontier

A ticket can start only when every ticket in its **Blocked by** field is complete.

`ready-for-agent` means the ticket is specified well enough for an agent. It does not override blocking edges.

Use these local status values:

- `ready-for-agent`: specified but not yet claimed;
- `in-progress`: assigned and actively being implemented;
- `blocked`: cannot continue without a named Decision, authority, dependency, or external change;
- `done`: every acceptance criterion passes with evidence.

Only the assigned agent edits the status and checkboxes of its ticket.

### 2. Read before changing

Before implementation:

1. read this handoff;
2. read the complete assigned ticket;
3. resolve its M-codes through the user-story traceability map;
4. read every referenced design module and relevant acceptance module;
5. inspect the current implementation and completed blocker tickets;
6. state the exact user-visible condition that will make the ticket done.

### 3. Build a vertical slice

Each ticket must cut through every layer required for its behavior:

- durable object state and invariants;
- application/service behavior;
- user interface and interaction;
- permissions and privacy boundary;
- empty, loading, error, recovery, stale, offline, and return states that apply;
- automated verification;
- manual use through the real product surface.

Do not split a ticket into independent “database,” “API,” “frontend,” and “tests” deliverables. A ticket is complete only when its promised behavior is usable and testable end to end.

### 4. Keep the slice narrow

- Implement only what the ticket and its referenced modules require.
- Prefer the smallest reversible technical choice that supports the current slice.
- Do not prebuild later tickets.
- Do not add speculative abstractions, generalized automation, arbitrary customization, or unrelated cleanup.
- If new future work is discovered, report it as a future item instead of expanding the ticket.
- If a wide technical Decision would constrain many later tickets, record the Decision and request review before burying it in code.

### 5. Preserve shared work

Other agents and the user may be editing the repository concurrently.

- Never revert work you did not author.
- Re-read overlapping files before editing.
- Keep ownership to the assigned ticket.
- Parallelize only tickets whose blockers are complete and whose implementation areas can land independently.
- Resolve integration through explicit evidence, not assumptions about another agent’s branch or local state.

## Definition of ticket done

A ticket may move to `done` only when:

- every checkbox in the ticket passes;
- the behavior works through the real user-facing or external-contract surface;
- durable state survives reload or restart where required;
- prohibited silent mutations are tested as well as successful transitions;
- relevant empty, loading, error, recovery, stale, offline, and return states work;
- accessibility is verified in proportion to the changed interaction;
- targeted tests, full applicable tests, diagnostics, and build pass;
- no failing test was deleted or weakened;
- no unresolved product Decision is hidden in implementation;
- the assigned ticket contains or references concrete completion evidence;
- the agent submits a structured Work Report.

Static screenshots, mocked component states without a working path, or “the code looks correct” do not satisfy an end-to-end ticket.

## Required testing behavior

The highest test seam is:

> Capture → Project → Today → Focus preparation → Active Focus → Blocked → intervention → Session completion → Project resume → Replanned Today → next Focus

Use the realistic Trekie fixture:

- Main outcome: finalize Trekie product architecture
- Current Task: define the Focus interaction
- Blocker: scope is unclear
- Session result: meaningful progress
- Next action: specify blocked-session interventions

Good tests:

- observe user-visible behavior, durable state, or an external contract;
- use Trekie’s domain vocabulary;
- prove the intended transition and the prohibited silent mutation;
- cover failure and recovery where continuity can be lost;
- verify roles, names, focus order, announcements, and non-pointer alternatives where relevant.

Avoid tests coupled to private functions, generated wording, or layout internals unless the acceptance contract depends on them.

## Technical Decision rule

The Product Design Bible deliberately does not select the implementation framework, storage engine, authentication provider, AI provider, billing provider, deployment platform, or test stack.

When Ticket 01 or a later ticket encounters an unfrozen technical choice:

1. choose only what is required to finish the current vertical slice;
2. prefer reversible and locally testable choices;
3. state alternatives and consequences;
4. record any long-lived or high-blast-radius choice as a durable technical Decision;
5. stop for user review if the choice materially changes product behavior, cost, security, privacy, deployment, or the shape of later tickets.

Do not turn architecture selection into an unbounded preliminary platform project.

## AI, privacy, and MCP rules

### AI

- AI drafts, recommends, explains, and proposes.
- AI does not silently change consequential data.
- Consequential proposals remain editable until accepted.
- Accepted reversible actions remain undoable and audited.
- AI failure never blocks the complete manual path.

### Personal and shared state

- Content is private by default.
- Objects become shared only through explicit shared-Project behavior.
- Shared Project members see shared Project objects and their authorized provenance.
- Shared membership never reveals another member’s personal planning or life context.

### Coding-agent MCP

The V1 MCP boundary is ingestion-only:

- one model-facing tool: `trekie_submit_work_report`;
- no Resources, Prompts, search, read tools, subscriptions, or agent-visible Trekie state;
- agents do not choose Trekie Project, Task, Goal, owner, status, priority, deadline, or visibility;
- agents receive only durable intake receipt information;
- Trekie privately correlates and interprets Reports;
- consequential interpretations remain governed by human approval.

Until the MCP tickets are implemented, return the same structured report manually to the coordinator. After Ticket 33 is available, submit through the MCP tool without querying Trekie state.

## Required Work Report

Do not include secrets, credentials, hidden reasoning, raw prompt transcripts, full source dumps, or private user information.

```json
{
  "summary": "Concise account of the meaningful work unit.",
  "work_kinds": ["implementation"],
  "completion": "completed",
  "changes": [
    {
      "summary": "What changed.",
      "kind": "behavior",
      "affected_refs": ["repository-relative reference"],
      "user_visible_effect": "What the user can now do."
    }
  ],
  "decisions": [
    {
      "statement": "Durable technical or product decision.",
      "rationale": "User-facing rationale, not hidden chain-of-thought.",
      "alternatives": ["Alternative considered"],
      "consequences": "What this decision changes.",
      "reversal_conditions": "When it should be revisited."
    }
  ],
  "verification": [
    {
      "method": "test",
      "result": "passed",
      "command": "Command or manual scenario used.",
      "summary": "Observed result.",
      "evidence_refs": ["relevant reference"]
    }
  ],
  "blockers": [],
  "open_questions": [],
  "artifacts": [],
  "future_items": []
}
```

Valid completion values:

- `completed`
- `meaningful_progress`
- `blocked`
- `interrupted`
- `no_change`

Every future item must include:

- kind: `todo`, `expectation`, `risk`, `opportunity`, `technical_debt`, or `investigation`;
- title and description;
- agent-reported priority from 1–5;
- priority rationale;
- expected value;
- consequence if ignored;
- urgency;
- estimated effort;
- confidence.

Agent-reported priority is evidence, not accepted Trekie priority.

The full normative schema is in [M08 — MCP Work Report gateway](../../product-design-bible/08-mcp-work-report-gateway.md#normative-input-schema).

## Blocker protocol

If blocked:

1. stop broad implementation work;
2. preserve all safe completed work and evidence;
3. mark the ticket `blocked`;
4. identify the exact missing Decision, dependency, permission, external state, or failing invariant;
5. explain what can proceed safely and what cannot;
6. submit a Work Report with the blocker and any future items;
7. do not start a downstream ticket or invent Trekie state to work around the blocker.

## Current execution order

Start only (all unblocked — blockers done):

1. [Ticket 20 — Daily Review and close day](./issues/20-daily-review-close-day.md) (needs 04, 07, 08) ✅ done
2. [Ticket 21 — Weekly Review and commitments](./issues/21-weekly-review-commitments.md) (needs 13, 18, 20) ✅ done
3. [Ticket 22 — Project Review on drift](./issues/22-project-review-on-drift.md) (needs 08, 09, 10) ✅ done
4. [Ticket 23 — Artifact-first progress](./issues/23-artifact-first-progress.md) (needs 04, 12) ✅ done
5. [Ticket 24 — Connect Projects to Goals and Areas](./issues/24-projects-goals-areas.md) (needs 08, 23) ✅ done
6. [Ticket 31 — Invite a shared Project co-founder](./issues/31-invite-cofounder-shared-project.md) (needs 08) ✅ done
7. [Ticket 33 — Pair an agent and submit one receipt-only Work Report](./issues/33-pair-agent-submit-work-report.md) (needs 01)
8. [Ticket 25 — Onboard into the first real Focus session](./issues/25-onboarding-first-focus.md) (needs 04, 18) ✅ done

These tickets do not block one another and their implementation areas are
independent (commercial onboarding, import, AI activity, notifications,
shared commitments, MCP ingestion, accessibility, and offline continuity), so
they may proceed in parallel.

Tickets 37, 38, 39, 40, and 41 are the current unblocked frontier. Ticket 42
remains blocked by its listed predecessor tickets.

When any is done, recalculate the frontier from ticket blockers. Do not assume ticket number alone grants permission to start.

## Ticket 19 completion record

Ticket 19 is complete. Recovery Today now assembles a private return state from
the latest Focus close, unresolved issues, status constraints, and open
Questions. It asks for current capacity, proposes one small executable outcome,
and supports explicit Continue, Pause, Reduce, and End decisions. Active
Projects retain a valid next action, and the reduced plan hands the user into
Focus with fresh resume data. Copy is neutral and does not frame absence as a
failure, debt, streak, or overdue-work problem.

Verification: `bun run typecheck` ✓; focused Recovery domain tests 6/6 ✓;
focused Recovery E2E 1/1 ✓; full Vitest and E2E suites are recorded in the
ticket evidence; `bun run --filter @trekie/web build` ✓; `git diff --check` ✓.

Evidence: [`docs/evidence/ticket-19-work-report.json`](../evidence/ticket-19-work-report.json).

## Ticket 20 completion record

Ticket 20 is complete. Daily Review now summarizes the day’s Main outcome,
Focus sessions, Project movement, Decisions, Captures, and decision-relevant
open loops. The user explicitly resolves or carries forward every loop, then
saves an editable tomorrow proposal for outcome, first Task, capacity, and fixed
commitments. Review steps persist and resume after reload; closing never mutates
accepted Plans, Projects, or Tasks.

Verification: `bun run typecheck` ✓; `bun run test` 337/337 ✓; focused Daily
Review E2E 1/1 ✓; full E2E 58/58 ✓; web production build ✓; clean temporary DB
migrations 0000→0019 ✓; `git diff --check` ✓.

Evidence: [`docs/evidence/ticket-20-work-report.json`](../evidence/ticket-20-work-report.json).

## Ticket 21 completion record

Weekly Review now runs Process, Understand, Decide, Plan, and Improve in order.
It snapshots Inbox items and Projects without valid next actions, requires an
explicit decision for every surfaced commitment, stores a capacity-aware
weekly Main direction with fixed constraints and protected commitments, and
records either one operational experiment or an intentional no-experiment
choice. Progress survives reload with owner and revision/stale guards; committing
the week does not silently mutate Inbox, Projects, or daily Plans.

Evidence: [`docs/evidence/ticket-21-work-report.json`](../evidence/ticket-21-work-report.json);
focused E2E: `e2e/weekly-review.spec.ts`; full E2E 59/59.

## Ticket 22 completion record

Project Review now provides a durable, owner-scoped drift reassessment with
scope, assumptions, deadline, health, Decision, and next-action entry reasons.
It shows the current definition of done, Task progress, Questions, Decisions,
and Dependencies before requiring an explicit Continue, Pause, or End choice.
Continue writes a valid next action, Pause preserves a restart condition or
Review date, and End hands off to the existing complete/abandon record without
changing Project status before confirmation. Project and Review revisions guard
every consequential transition, and activity history records the outcome.

Evidence: [`docs/evidence/ticket-22-work-report.json`](../evidence/ticket-22-work-report.json);
focused E2E: `e2e/project-review.spec.ts`; full E2E 60/60.

## Ticket 23 completion record

Progress now leads with durable Artifacts and completed Projects, then shows
non-punitive Momentum, evidence-linked Skills, and explained XP detail. Allowed
progress events are recorded idempotently through real Focus, Project
completion, Decision, Artifact, Review, scope-reduction, return, and Recovery
flows. Task creation and app opening do not create XP. Momentum decays by a
small daily amount, never resets destructively, and Recovery progress can
preserve it. Active Focus contains no progression or gamification UI.

Evidence: [`docs/evidence/ticket-23-work-report.json`](../evidence/ticket-23-work-report.json);
focused E2E: `e2e/progress.spec.ts`; full E2E 61/61.

### Next frontier

Ticket 31 is complete. Ticket 33 is now the only unblocked frontier. Ticket 34
remains blocked by Ticket 33.

## Ticket 24 completion record

Goals and Areas now exist as private, inspectable context surfaces. Goals hold a
desired result, reason, time horizon, success criteria, and lifecycle status;
Projects can link to a Goal and/or direct Area without changing executable
Project status or Next Action. A Project inherits its Goal's Area only when no
direct Area relation is present, and the UI names direct versus inherited
relations explicitly.

Goal and Area summaries derive only from owner-scoped linked Project status,
valid Next Actions, and recorded Artifacts. They do not create Today work.
Pausing a Goal or archiving an Area updates only that hierarchy object and
leaves linked Project commitments intact. All writes carry owner and revision
guards; stale saves surface recoverable errors.

Evidence: [`docs/evidence/ticket-24-work-report.json`](../evidence/ticket-24-work-report.json);
focused E2E: `e2e/goals-areas.spec.ts`; visual captures:
`.scratch/ticket-24-visual/`; review: `.scratch/ticket-24-code-review.md`.

## Ticket 31 completion record

Ticket 31 is complete. Projects now support explicit owner invitations,
invitee acceptance, active membership, owner removal, revision-guarded
membership mutations, and durable membership activity. Invitation promotes the
Project’s existing current state, Tasks, Workstreams, Questions, Decisions,
Dependencies, Artifacts, linked Notes/files, and source records into one
shared Project without exposing either member’s personal planning space.

Owner and member Project reads are separately authorized. Members receive only
shared Project projections; Today, capacity, Focus details, Reviews, personal
Goals/Areas, private Notes, contextual life notes, and personal capture remain
owner-scoped. Removal returns a durable revoked state, leaves the Project and
historical activity intact, and prevents future shared reads. Pending,
revoked, offline, synchronization-error, and empty states explain the available
content and recovery action.

Evidence: [`docs/evidence/ticket-31-work-report.json`](../evidence/ticket-31-work-report.json);
focused E2E: `e2e/shared-project.spec.ts`; visual captures:
`.scratch/ticket-31-visual/`; review: `.scratch/ticket-31-code-review.md`.

## Ticket 25 completion record

Ticket 25 is complete. New accounts now enter a private, resumable work-first
onboarding instead of a dashboard or hierarchy setup. The user describes a
desired result and definition of done, records a real commitment choice and
working reality, and can skip optional import without losing core capability.
The first-plan transaction creates an active Project, ready Task, valid Next
Action, explainable proposed Plan, and capacity/fixed-event schedule. The UI
requires explicit acceptance before opening Focus preparation and preselects
the ten-minute start.

Deferred, empty, validation-error, reload/resume, accepted-plan recovery, and
cross-workspace privacy paths are covered. Existing empty-workspace browser
fixtures use the explicit Set this up later path, so the new first-value entry
boundary is tested without changing their intended empty state.

### Gates

- Focused onboarding domain tests: 3/3.
- Full API Vitest: 366/366.
- API and web typechecks: pass.
- Full-reset migration 0000→0025: pass.
- Focused onboarding E2E: 4/4; full E2E: 68/68.
- Root API + web build: pass; web emits the existing large-chunk warning.
- `git diff --check`: pass.
- Direct two-axis `/code-review` against `b637433`: no blocking findings.

Evidence: [`docs/evidence/ticket-25-work-report.json`](../evidence/ticket-25-work-report.json);
focused E2E: `e2e/onboarding.spec.ts`; review:
`.scratch/ticket-25-code-review.md`.

### Next frontier

Tickets 26, 27, 28, 30, 32, 33, 40, and 41 are unblocked. Tickets 29 and 34
remain blocked by their declared dependencies.

The early continuity chain is:

1. Ticket 01 — private workspace and first Capture
2. Ticket 02 — Capture to active Project
3. Ticket 03 — accepted Today plan
4. Ticket 04 — first complete Focus continuity loop

After the core chain opens additional branches, parallel work is allowed only where all declared blockers are done.

The final gate is:

- [Ticket 42 — Use Trekie for a complete real workday](./issues/42-complete-real-workday-grill.md)

Ticket 42 is not a substitute for the preceding slices. It verifies their integration across personal continuity, shared Projects, coding-agent reporting, mobile, accessibility, resilience, commercial flows, and data ownership.

## Ticket 14 completion record

Ticket 14 is complete. Captures now support text, voice, link, image, file, and
shared-content inputs. Original content/reference and attachment metadata persist
with received time, source, and an explicit extraction state. Failed or unavailable
extraction keeps the original Capture recoverable without inventing content. Inbox
cards and converted Projects expose provenance and integrity state, while Project
section controls wrap cleanly at mobile widths.

Verification: `bun run typecheck` ✓; `bun run test` 299/299 ✓; `bun run db:migrate`
✓ migration 0013; focused provenance E2E 2/2 ✓; full E2E 51/51 ✓; fresh visual
harness 3/3 at 375/768/1280 ✓; two independent visual QA passes ✓. The web
production build passes. The API browser-target build warning for Node built-ins
(`tls`, `perf_hooks`) remains pre-existing technical debt.

## Ticket 15 completion record

Ticket 15 is complete. Notes can begin with content alone, retain five mixed
integrity labels in ordered blocks, link each sourced block to an inspectable
Source record, recover unsaved edits locally, and convert into backlink-preserving
Tasks, Projects, Decisions, or Draft Notes. The shell now follows the documented
desktop, compact, and mobile navigation transformations.

Verification: `bun run typecheck` ✓; `bun run test` 303/303 ✓; `bun run db:generate`
and `bun run db:migrate` ✓ migration 0014; focused Ticket 15 E2E 1/1 ✓; full E2E
52/52 ✓; fresh CJK/long-citation visual matrix 9/9 plus empty, recovery, saving,
saved, conversion-error, and conversion-success captures ✓; two independent gate
reviews ✓. The web production build remains the required build gate; the API
browser-target `tls`/`perf_hooks` warning remains pre-existing technical debt.

## Ticket 16 completion record

Ticket 16 is complete. Notes now expose a deterministic knowledge search surface
that separates exact matches from semantic lexical matches and explains semantic
relevance honestly. Topics are durable private knowledge objects, Topic detail
bundles current Questions, important Notes, source references, user claims,
related Projects, and drafts, and standalone Topics never enter Today as work.
Project and Focus context can resurface strongly relevant Notes with relevance,
integrity labels, source references, and a dismiss action that suppresses similar
future resurfacing without deleting the Note.

Verification: `bun run typecheck` ✓; `bun run test` 310/310 ✓; reset migration
0000→0015 ✓; focused Ticket 16 E2E 1/1 ✓; full E2E 53/53 ✓; web production build
✓; `git diff --check` ✓. Fresh screenshots cover search, Project context, and
Topic bundle surfaces in `.scratch/ticket-16-search-results.png`,
`.scratch/ticket-16-project-context.png`, and `.scratch/ticket-16-topic-page.png`.
The root build still prints the documented pre-existing API browser-target
`tls`/`perf_hooks` warning; the web build gate is clean.

## Ticket 17 completion record

Ticket 17 is complete. Today proposals can now include deterministic manual
calendar constraints and Routines: fixed events, flexible work, protected work,
optional work, buffer, available capacity, source/sync conflict metadata, and
explicit overcommitment approval are captured in the Plan schedule snapshot.
Accepted plans show the same item treatments, allow direct user movement of
flexible work, refuse fixed-event movement, and persist conflict resolutions.
Routines expose recurrence and a minimum version and drop optional work before
consuming impossible capacity.

Verification: `bun run --filter @trekie/api test -- src/domain/plan.test.ts
src/domain/calendar-plan.test.ts` ✓ 47/47; `bun run typecheck` ✓; `bun run test`
✓ 318/318; fresh temporary-database migration 0000→0016 ✓; focused Ticket 17
E2E 1/1 ✓; full E2E 54/54 ✓; `bun run --filter @trekie/web build` ✓; `git diff
--check` ✓. Fresh screenshots: `.scratch/ticket-17-calendar-desktop.png` and
`.scratch/ticket-17-calendar-mobile.png`. The web build still emits the existing
large-chunk warning.

## Ticket 18 completion record

Ticket 18 is complete. Today/replan proposals now carry deterministic,
inspectable proposal metadata: recommendation, reason, evidence, effect,
confidence, reversal path, manual fallback, override summary, and a complete
input fingerprint. The product remains honest that no external AI runtime is
connected; users can explicitly create and accept a Manual fallback proposal
without any fake AI success claim.

Replan proposals now prove protect, reduce, exclude, replace, and reorder before
acceptance. Stale proposal acceptance is blocked by a server-recomputed
fingerprint over accepted-plan basis, capacity, Main outcome/current task,
Project health, ready actions, schedule/capacity summary, and overrides. The UI
uses the server stale flag to disable acceptance until recalculation. Rejection
leaves the accepted schedule unchanged, accepted changes remain explicit, and
Undo restores the previous accepted plan.

Verification: `bun run --filter @trekie/api test -- src/domain/plan-explainability.test.ts
src/domain/plan.test.ts` ✓ 46/46; `bun run typecheck` ✓; `bun run test` ✓
325/325; `bunx playwright test e2e/replan.spec.ts --reporter=line` ✓ 7/7;
isolated rerun of a transient unrelated inbox-processing full-suite failure ✓
2/2; final `bun run test:e2e` ✓ 56/56; `bun run --filter @trekie/web build` ✓
with the existing large-chunk warning; `git diff --check` ✓. Fresh screenshots:
`.scratch/ticket-18-manual-fallback.png`,
`.scratch/ticket-18-explainable-proposal.png`,
`.scratch/ticket-18-stale-prevention.png`, and
`.scratch/ticket-18-undo-restored.png`. Required `/code-review` pass is recorded
at `.scratch/ticket-18-code-review.md`.

## Ticket 26 completion record

Ticket 26 is complete. Onboarding now offers an explicit `trekie-json-v1`
import file path or Skip. Valid rows become private `origin=import` Captures in
Inbox with source, unchanged original content, available original timestamps,
item-level provenance, and a durable import run. Invalid rows remain preserved
with their raw payload and error so the user can retry with another file or
continue safely. Imported Notes carry ordered integrity blocks and source
records into a Note only after explicit Inbox routing approval; no import creates
active work silently.

### Gates

- Import domain tests and focused existing-domain tests: 82/82.
- Full API Vitest: 370/370.
- API and web typechecks: pass.
- Full-reset migration 0000→0026: pass.
- Focused onboarding/import E2E: 6/6; full Playwright E2E: 70/70.
- Root API + web build: pass; existing web large-chunk warning remains.
- Required two-axis review: no blocking findings; review:
  `.scratch/ticket-26-code-review.md`.

Evidence: [`docs/evidence/ticket-26-work-report.json`](../evidence/ticket-26-work-report.json);
focused E2E: `e2e/onboarding-import.spec.ts` and `e2e/onboarding.spec.ts`.

### Current frontier after 26

Ticket 27 is complete. Tickets 28, 29, 30, 32, 33, 40, and 41 are unblocked.
Ticket 34 remains blocked by Ticket 33.

## Ticket 27 completion record

Ticket 27 is complete. Eligible accounts receive a durable, owner-scoped
fourteen-day full-access trial with an exact end timestamp and visible days
remaining. Trial status is shown on Today and never rendered in Active Focus.
Expiry routes users to a transparent paywall that presents the one complete
plan at $18 monthly or $180 annually, renewal/cancellation terms, fair-use AI,
retained data, export, and account controls. Because no payment provider is
connected, checkout is explicitly local test mode: failed and cancelled
attempts are durable and retryable, successful checkout creates one
idempotent test subscription and receipt, and the saved return path restores
the interrupted Focus session. Settings exposes renewal, cancellation,
restoration, receipts, and the retained-data export path.

### Gates

- Commercial domain tests: 3/3; full API Vitest: 373/373.
- API and web typechecks: pass.
- Full-reset migration 0000→0027: pass after the Postgres startup retry.
- Focused commercial E2E: 1/1; full Playwright E2E: 71/71.
- Root API + web build: pass; existing web large-chunk warning remains.
- `git diff --check`: pass.
- Required two-axis review: no blocking findings; review:
  `.scratch/ticket-27-code-review.md`.

Evidence: [`docs/evidence/ticket-27-work-report.json`](../evidence/ticket-27-work-report.json);
focused E2E: `e2e/commercial.spec.ts`.

### Current frontier after 27

Tickets 28, 29, 30, 32, 33, 40, and 41 are unblocked. Ticket 34 remains
blocked by Ticket 33.

## Ticket 28 completion record

Ticket 28 is complete. AI activity now has an owner-scoped durable proposal
ledger, plain-language permission scopes, recent automated-use events, and
append-only governance audit events. Settings exposes the proposal contract
(recommendation, reason, evidence, effect, reversal, and affected objects)
without hidden reasoning. Users can reject presented Inbox/Today suggestions
without applying consequential changes, accept a Today proposal through its
existing explicit path, and reverse an accepted plan only when its target
revision is still current and a prior accepted plan exists. Scope changes take
effect immediately for future automated uses and retain all prior provenance.

### Gates

- AI activity domain plus focused dependent-domain tests: 52/52; full API
  Vitest: 375/375.
- API and web typechecks: pass; root API + web production build: pass with the
  existing non-fatal web large-chunk warning.
- Full-reset migration 0000→0029: pass after the local Postgres container
  readiness retry; the local Docker Postgres volume was recreated.
- Focused Ticket 28 E2E: 1/1. The final full Playwright run passed 70/72;
  two unrelated existing capture signup timeouts passed 2/2 when rerun in
  isolation. All Ticket 28 and proposal/replan tests passed in the full run.
- Fresh browser captures were inspected for Presented, Reversed, and
  disabled-scope states in `.scratch/ticket-28-visual/`.
- Required two-axis `/code-review`: no blocking findings; review:
  `.scratch/ticket-28-code-review.md`.
- `git diff --check`: pass.

Evidence: [`docs/evidence/ticket-28-work-report.json`](../../evidence/ticket-28-work-report.json);
focused journey: [`e2e/ai-activity.spec.ts`](../../../e2e/ai-activity.spec.ts).

### Current frontier after 28

Tickets 29, 30, 32, 33, 40, and 41 are unblocked. Ticket 34 remains blocked
by Ticket 33.

## Ticket 29 completion record

Ticket 29 is complete. Users can inspect a complete owner-scoped export plan
before starting, download a durable Trekie JSON v1 result, and leave with
private/shared ownership, membership, relationships, provenance, source
integrity, and lifecycle distinctions intact. Settings now exposes explicit
content and account deletion controls: ordinary private content moves to
Recently deleted for thirty days and can be restored; Archive remains a
separate state; permanent deletion requires an exact irreversible confirmation
and is refused when shared history or provenance would be destroyed. Account
deletion has a thirty-day grace period, cancellation, immediate explicit
deletion, shared-history retention, membership removal, progress/error state,
and a durable anonymized identity for retained provenance. The controls remain
reachable independently of subscription expiry.

### Gates

- Ticket 29 domain coverage plus full API Vitest: 380/380.
- API/web typecheck and root API/web production build: pass; the existing
  non-fatal web large-chunk warning remains.
- Fresh reset dropped both `public` and `drizzle`; migrations 0000→0030 and
  `bun run db:generate` completed cleanly.
- Focused Ticket 29 E2E: 1/1, including two-account privacy, export download,
  recoverable deletion/restoration, permanent content confirmation, account
  scheduling/cancellation, immediate account confirmation, and retained
  shared-project access. Full Playwright E2E: 73/73.
- Fresh desktop/mobile/dialog screenshots were inspected in
  `.scratch/ticket-29-visual/`; direct two-axis `/code-review` found no
  blocking Standards or Spec findings.
- `git diff --check`: pass.

Evidence: [`docs/evidence/ticket-29-work-report.json`](../../evidence/ticket-29-work-report.json);
focused journey: [`e2e/data-management.spec.ts`](../../../e2e/data-management.spec.ts);
review: `.scratch/ticket-29-code-review.md`.

### Current frontier after 29

Tickets 30, 32, 33, 40, and 41 are unblocked. Ticket 34 remains blocked by
Ticket 33.

## Ticket 30 completion record

Ticket 30 is complete. Calendar and replanning notifications now have a
durable private owner-scoped ledger with explicit source, reason, target,
delivery, action, dismissal, expiry, plan revision, and append-only audit
events. Manual calendar snapshots produce fixed-event and required-departure
reminders at their relevant local times; unresolved calendar conflicts and
impossible plans remain honest and actionable. Lower-priority dropped work is
batched, never interrupts Active Focus, and learns from repeated equivalent
dismissals without hiding consequential conflicts. Actions enter the existing
Today/rebuild surface only after explicit user choice, with owner and accepted
plan-revision guards. No external calendar synchronization was invented.

### Gates

- Notification domain coverage plus the full API Vitest suite: 386/386.
- API/web typecheck and root API/web production build: pass; the existing
  non-fatal web large-chunk warning remains.
- Full reset dropped both `public` and `drizzle`; migrations 0000→0031 applied,
  including `notifications` and `notification_events`.
- Focused Ticket 30 E2E: 1/1; relevant calendar/Today/replan/Focus E2E: 15/15;
  final full Playwright E2E: 74/74.
- Fresh notification-center screenshots were inspected at 1280/768/375 and
  the post-action desktop state; Active Focus suppression is covered by the
  real browser journey.
- The required two-axis review found no blocking Standards or Spec findings;
  review: `.scratch/ticket-30-code-review.md`. `git diff --check` passed.
- A local-calendar date boundary regression exposed by the full E2E run was
  fixed minimally in `api/src/trpc/review-data.ts`; the exact Daily Review
  scenario is red before and green after that toggle.

Evidence: [`docs/evidence/ticket-30-work-report.json`](../../evidence/ticket-30-work-report.json);
focused journey: [`e2e/calendar-replanning-notifications.spec.ts`](../../../e2e/calendar-replanning-notifications.spec.ts);
visual QA: `.omo/evidence/ticket-30/visual-qa.md`.

### Current frontier after 30

Tickets 32, 33, 40, and 41 are unblocked. Ticket 34 remains blocked by Ticket
33.

## Ticket 32 completion record

Ticket 32 is complete. Shared Project members can now coordinate shared Tasks,
Questions, Decisions, Dependencies, assignments, commitments, deadlines,
priorities, and protected state through explicit attributed proposals. Approval,
rejection, withdrawal, stale conflict materialization, and Keep accepted / Apply
proposed resolution are durable and auditable. Member views synchronize through
the shared coordination surface without returning personal Today, capacity,
Focus notes, Reviews, private Notes, behavioral patterns, or life context.
Pending, revoked, permission-denied, private, empty, offline, loading, and
synchronization-error states explain what remains available.

### Gates

- Shared commitment domain coverage: 5/5; full API Vitest: 391/391.
- API/web typecheck and root API/web production build: pass; the existing
  non-fatal web large-chunk warning remains.
- Fresh reset dropped both `public` and `drizzle`; migrations 0000→0032
  applied and `bun run db:generate` reported no schema changes.
- Focused shared-commitment/shared-project E2E: 2/2; final full Playwright
  E2E: 75/75.
- Fresh Coordination screenshots were inspected at 1280/768/375; direct
  two-axis review found no blocking Standards or Spec findings.
- `git diff --check` passed.

Evidence: [`docs/evidence/ticket-32-work-report.json`](../../evidence/ticket-32-work-report.json);
focused journey: [`e2e/shared-commitments.spec.ts`](../../../e2e/shared-commitments.spec.ts);
review: `.scratch/ticket-32-code-review.md`; visual QA:
`.omo/evidence/ticket-32/visual-qa.md`.

### Current frontier after 32

Tickets 33, 40, and 41 are unblocked. Ticket 34 remains blocked by Ticket 33.

## Ticket 33 completion record

Ticket 33 is complete. Signed-in members can pair Codex, Claude, OpenCode, or
another local client to explicit canonical repository roots with a bounded
expiry and a one-time submission credential. The local MCP bridge exposes only
`trekie_submit_work_report`; initialize and tools/list declare no Resources,
Prompts, search, subscriptions, or read tools. Work Report v1 intake
authenticates before validation, rejects unknown fields, Trekie identifiers,
secrets, prompts, source blobs, and unsafe paths, persists private provenance,
audits the boundary, and returns only accepted/report ID/duplicate receipt
state. Duplicate submissions reuse the original receipt, and no interpretation
or consequential Trekie state is exposed to the agent.

### Gates

- Focused domain/protocol coverage: 2 files and 12 tests passed; full API
  Vitest: 32 files and 403 tests passed.
- API/web typecheck and root API/web production build passed; the existing
  non-fatal web large-chunk warning remains.
- Fresh reset dropped both `public` and `drizzle`; migrations 0000→0033
  applied and `bun run db:generate` reported no schema changes.
- Focused real local-client MCP E2E: 1/1, including pairing, receipt-only
  boundary, persistence, duplicate retry, owner isolation, keyboard dialog
  recovery, and revocation. Final full Playwright E2E: 76/76.
- Direct two-axis review against `e6718ac` found no blocking Standards or Spec
  findings; `git diff --check` passed.

Evidence: [`docs/evidence/ticket-33-work-report.json`](../../evidence/ticket-33-work-report.json);
focused journey: [`e2e/agents-mcp.spec.ts`](../../../e2e/agents-mcp.spec.ts);
review: `.scratch/ticket-33-code-review.md`.

### Current frontier after 33

Tickets 34, 40, and 41 are unblocked. Tickets 35, 36, 37, and 38 remain
blocked by their other dependencies and/or Ticket 34.

## Ticket 34 completion record

Ticket 34 is complete. Accepted Work Reports retain their original body and
source provenance while Trekie appends private correlation, interpretation,
evidence-link, draft, proposal, and audit records. Matching is deterministic
and local to Trekie: a Report can match one eligible private Project, retain
several close candidates for owner review, or enter Unmatched. Recovery is an
explicit owner mutation with correlation and Project revision guards.

Agent Inbox now places the immutable original beside the private correlation,
pending/Unmatched state, low-risk applied outcomes, uncommitted drafts, and
consequential proposals. Four low-risk rules are disabled by default and can
be enabled independently; they never change status, Tasks, priority,
deadlines, visibility, or Decisions. The MCP bridge remains receipt-only and
returns no correlation, interpretation, notification, priority, approval, or
Project-change outcome.

### Gates

- Ticket 34 domain coverage: 5/5; full API Vitest: 33 files and 408/408 tests.
- API/web typecheck and root API/web production build passed; the existing
  non-fatal web large-chunk warning remains.
- Fresh reset dropped both `public` and `drizzle`; migrations 0000→0034
  applied, and `bun run db:generate` reported no schema changes.
- Focused continuity/receipt-only E2E: 2/2; final full Playwright E2E: 77/77.
- Visual QA inspected the Agent Inbox at desktop and 375px layouts; original
  Report, interpretation, controls, recovery, and responsive flow remained
  legible and keyboard-addressable.
- Direct two-axis Standards and Spec review found no blocking findings;
  `git diff --check` passed.

Evidence: [`docs/evidence/ticket-34-work-report.json`](../../evidence/ticket-34-work-report.json);
focused journey: [`e2e/agent-report-continuity.spec.ts`](../../../e2e/agent-report-continuity.spec.ts);
receipt boundary: [`e2e/agents-mcp.spec.ts`](../../../e2e/agents-mcp.spec.ts);
review: `.scratch/ticket-34-code-review.md`; visual QA:
`.scratch/ticket-34-visual/inbox-1280.png` and
`.scratch/ticket-34-visual/inbox-375.png`.

### Current frontier after 34

Tickets 35, 36, 37, 38, 40, and 41 are unblocked. Ticket 39 remains blocked
by Ticket 35; Ticket 42 remains blocked by its listed predecessor tickets.

## Ticket 36 completion record

Ticket 36 is complete. Shared Project members can now inspect Reports that
Trekie confidently correlates to their shared Project, with submitting-member,
agent, repository, immutable original-Report, interpretation, evidence, and
proposal provenance. The shared projection never joins or returns the
submitting member’s private Focus notes, Today plan, capacity, Reviews,
behavioral patterns, or private Notes. Shared interpretations remain governed
proposals: no assignment, Task, or shared commitment changes on intake.
Membership removal ends future shared access while the authorized owner keeps
the historical Report and the submitting member keeps the private Agent Inbox
record. The Project Activity projection also filters private Report sources
from members.

### Gates

- Ticket 36 domain coverage: 6/6; full API Vitest: 34 files and 411/411 tests.
- API/web typecheck and root API/web production build passed. The existing
  non-fatal Vite large-chunk warning remains.
- `bun run db:generate` reported no schema changes after migration 0036 was
  generated; `bun run db:migrate` completed successfully.
- Focused Ticket 36 E2E: 1/1; final full Playwright E2E: 79/79. The journey
  covers empty, loading/error/retry, shared provenance, private isolation,
  proposal governance, owner/member visibility, and membership removal.
- Fresh shared-Reports screenshots were inspected at 1280/768/375; direct
  Standards and Spec review found no blocking findings; `git diff --check`
  passed.

Evidence: [`docs/evidence/ticket-36-work-report.json`](../../evidence/ticket-36-work-report.json);
focused journey: [`e2e/shared-agent-report.spec.ts`](../../../e2e/shared-agent-report.spec.ts);
visual QA: `.omo/evidence/ticket-36/visual-qa.md`; review:
`.omo/evidence/ticket-36/code-review.md`.

### Current frontier after 36

Tickets 37, 38, 39, 40, and 41 are unblocked. Ticket 42 remains blocked by
its listed predecessor tickets.

### Ticket 37 completion record

Ticket 37 is complete. Work Report intake now rejects malformed, unsupported,
secret-bearing, prompt-bearing, source-bearing, prohibited-path, and
out-of-grant submissions with generic field guidance and no sensitive echo.
Known connection denials for unknown, disabled, expired, revoked, and
unsupported-format submissions are durably audited through the existing
append-only Agent audit ledger. Report text and artifact metadata remain
untrusted evidence: the real journey proves an adversarial Report cannot
create a Project or expand the receipt-only authority boundary.

An explicitly enabled localhost HTTP gateway reuses the one-tool MCP session,
binds to 127.0.0.1, validates Host, local Origin, and Bearer credentials, and
binds sessions to the credential that initialized them. No database migration
was needed; Ticket 37 uses the durable connection and audit state delivered by
Tickets 33 and 34.

### Gates

- Ticket 37 focused coverage: 5 API test files and 27/27 tests; full API
  Vitest: 36 files and 420/420 tests.
- Focused Ticket 37 real-surface E2E: 1/1; final full Playwright E2E: 80/80.
  The journey covers every denial category, audit reasons, no-state-leakage,
  stdio, optional HTTP, Settings status persistence, and responsive captures.
- API/web typecheck and root API/web production build passed. The existing
  non-fatal Vite large-chunk warning remains.
- `bun run db:generate` reported no schema changes; `bun run db:migrate`
  completed successfully.
- Local HTTP bind evidence captured `127.0.0.1:4598`; `git diff --check`
  passed. Visual and DOM dual-oracle inspection passed at 1280px and 375px.

Evidence: [`docs/evidence/ticket-37-work-report.json`](../../evidence/ticket-37-work-report.json);
acceptance matrix: `.omo/evidence/ticket-37/acceptance-matrix.md`;
focused journey: [`e2e/ticket-37-security.spec.ts`](../../../e2e/ticket-37-security.spec.ts);
visual QA: `.omo/evidence/ticket-37/visual-qa.md`; review:
`.omo/evidence/ticket-37/code-review.md`.

### Current frontier after 37

Tickets 38, 39, 40, and 41 are unblocked. Ticket 42 remains blocked by its
listed predecessor tickets.

### Ticket 38 completion record

Ticket 38 is complete. Temporary MCP intake failures now persist the validated
Work Report, original source metadata, credential, and stable idempotency key in
an AES-256-GCM encrypted local queue with restrictive permissions and atomic
updates. Queue delivery reuses the same key and the database uniqueness boundary
returns the original receipt exactly once. Signed-in owners can inspect and
cancel pending queue items from Agents & MCP; cancellation is owner- and
revision-checked and audited. Durable Reports remain available when private
interpretation fails; interpretation retries internally without another agent
call.

### Gates

- Focused queue/domain coverage: 2 files and 6/6 tests; red-to-green evidence is
  recorded in `.omo/evidence/ticket-38/focused-tests.md`.
- Focused Ticket 38 real-surface E2E: 1/1; full Playwright E2E: 81/81. The
  journey covers timeout, encrypted queue persistence, duplicate delivery,
  process restart, owner cancellation, privacy isolation, cancellation audit,
  delayed interpretation, internal retry, and exactly-once intake.
- Full API Vitest: 38 files and 426/426 tests. API/web typecheck, migration
  application, and API/web production build passed. The existing non-fatal Vite
  large-chunk warning remains.
- Fresh Agents & MCP captures were inspected at 1280/768/375. Evidence and the
  unavailable native subagent-reviewer limitation are recorded in
  `.omo/evidence/ticket-38/visual-qa.md` and `.omo/evidence/ticket-38/code-review.md`.

Evidence: `.omo/evidence/ticket-38/acceptance-matrix.md`; focused journey:
`e2e/ticket-38-idempotent-work-report-retry.spec.ts`; review:
`.omo/evidence/ticket-38/code-review.md`; visual QA:
`.omo/evidence/ticket-38/visual-qa.md`.

### Current frontier after 38

Tickets 39, 40, and 41 are unblocked. Ticket 42 remains blocked by its listed
predecessor tickets.

## Ticket 39 completion record

Ticket 39 is complete. The mobile shell now keeps Today, Projects, Focus,
Notes, and Review as five readable primary actions, with Inbox, Agent Inbox,
Progress, Goals, Areas, Settings, Notifications, and account actions in a
labeled full-height secondary sheet. Capture, Notifications, Agent pairing,
Inbox processing, Project promotion, Project Review, Project completion, and
Decision surfaces preserve their real state and become full-height mobile
panels with explicit close, Escape/backdrop dismissal where safe, scroll lock,
focus containment, and return focus. Today/Replan and Project Review use
single-column mobile sequences.

The existing durable Focus, Today, Inbox, Project, notification, and governed
Agent proposal mutations are reused. The new authenticated `/agent-inbox`
route calls the protected owner-scoped Agent Center query and preserves the
receipt-only privacy boundary: the member can inspect immutable evidence and
reject an editable proposal without receiving private Project context.

### Gates

- Final full API Vitest: 38 files and 426/426 tests; API and web typechecks
  passed.
- `bun run db:generate` reported no schema changes and `bun run db:migrate`
  completed successfully; Ticket 39 required no migration.
- Final full Playwright E2E: 85/85. The focused mobile journey passed 3/3;
  the relevant continuity/notification/mobile suite passed 21/21.
- Fresh responsive visual capture passed at 375, 768, and 1280 CSS pixels;
  screenshots and direct inspection are recorded in `.omo/evidence/ticket-39/visual-qa.md`.
- API and web production build passed; the existing non-fatal Vite large-chunk
  warning remains. `git diff --check` passed.
- Direct two-axis Standards and Spec review found no blocking findings;
  unavailable native reviewer/visual-oracle tool surfaces are recorded in
  `.omo/evidence/ticket-39/code-review.md` and `visual-qa.md`.

Evidence: `.omo/evidence/ticket-39/work-report.json`; acceptance matrix:
`.omo/evidence/ticket-39/acceptance-matrix.md`; focused journey:
`e2e/mobile-continuity.spec.ts`; visual QA:
`.omo/evidence/ticket-39/visual-qa.md`; review:
`.omo/evidence/ticket-39/code-review.md`.

### Current frontier after 39

Tickets 40 and 41 are unblocked. Ticket 42 remains blocked by its listed
predecessor tickets.

## Ticket 40 completion record

Ticket 40 is complete. The canonical Today → Focus preparation → Active Focus
→ Blocked → intervention → session completion → Resume → Replan loop now has a
shared skip link and main landmark, visible keyboard focus for grouped choices,
explicit labels and headings, 44 px action targets, and polite announcements
for mode transitions, plan proposals/acceptance, timer milestones, note sync,
and recovery actions. The timer's visual clock is excluded from per-second
screen-reader updates; milestone/time-up messages are announced separately.
Resume now offers an explicit Return to Today path. Reduced motion retains
orientation while suppressing spatial transition/animation duration.

No schema or API changes were required; the existing owner-scoped durable
mutations remain the source of truth. The accessible journey uses the canonical
fixture and verifies the real browser surface by keyboard, semantic queries,
announcement text, keyboard reachability, touch-target geometry, and reduced
motion preference.

### Gates

- Blockers 05, 06, 07, and 18 were verified `done` with all issue checkboxes
  complete before implementation.
- Final full API Vitest: 38 files and 426/426 tests; API and web typechecks
  passed.
- `bun run db:generate` reported no schema changes and `bun run db:migrate`
  completed successfully.
- Final full Playwright E2E: 89/89; the focused keyboard/reduced-motion and
  synchronization-recovery tests passed 3/3; the fresh responsive visual
  capture passed at 375, 768, and
  1280 CSS-pixel widths.
- API and web production build passed; the existing non-fatal Vite large-chunk
  warning remains. `git diff --check` passed.
- Standards/spec review and visual QA evidence are recorded in the Ticket 40
  evidence directory. Native independent reviewer dispatch was not exposed by
  this session's tool surface, so the limitation is stated in those reports.

Evidence: `.omo/evidence/ticket-40/work-report.json`; acceptance matrix:
`.omo/evidence/ticket-40/acceptance-matrix.md`; focused journey:
`e2e/accessibility-continuity.spec.ts`; visual QA:
`.omo/evidence/ticket-40/visual-qa.md`; review:
`.omo/evidence/ticket-40/code-review.md`.

### Current frontier after 40

Ticket 41 is unblocked. Ticket 42 remains blocked by its listed predecessor
tickets.

## Ticket 41 completion record

Ticket 41 is complete. Capture, Notes, Active Focus, interruption capture, and
Session close now persist locally through a browser IndexedDB queue and safe
local recovery snapshots before reporting local success. Reconnect drains an
owner-scoped server ledger idempotently, keeps failed work visible for explicit
retry, and returns duplicate receipts without creating duplicate durable state.
Revision guards and conflict records expose the affected consequential scope,
server revision, last-updated time, and both local/server versions. Resolution
requires an explicit Keep server or Apply my version choice, with a fresh
revision check before applying local state.

### Gates

- Blockers 06, 07, 14, and 31 were verified `done` with all issue checklists
  complete before Ticket 41 implementation.
- Final focused domain tests passed 4/4; final full API Vitest passed 39 files
  and 430/430 tests.
- `bun run typecheck` passed for API and web. `bun run build` passed for API and
  web. The existing Vite large-main-chunk warning remains.
- `bun run db:generate` reported no schema changes after generation and
  `bun run db:migrate` completed successfully against Postgres on port 5434.
- Focused Ticket 41 Playwright coverage passed 4/4. Final full Playwright E2E
  passed 95/95.
- Fresh visual QA passed 2/2 with no-horizontal-overflow assertions at 375,
  768, and 1280 CSS pixels. Captures and direct inspection are recorded in the
  Ticket 41 evidence directory.
- Direct Standards and Spec review found no blocking findings. The unavailable
  native independent reviewer/visual-oracle tool surfaces are recorded in the
  review artifacts.
- The broad repository `bunx tsc --noEmit -p tsconfig.json` still reports only
  unrelated pre-existing E2E typing errors; this is recorded as a follow-up.

Evidence: `.omo/evidence/ticket-41/work-report.json`; acceptance matrix:
`.omo/evidence/ticket-41/acceptance-matrix.md`; focused journey:
`e2e/ticket-41-offline-continuity.spec.ts`; visual QA:
`.omo/evidence/ticket-41/visual-qa.md`; review:
`.omo/evidence/ticket-41/code-review.md`.

### Current frontier after 41

All predecessor tickets listed by Ticket 42, including Ticket 41, are now
`done`. Ticket 42 was the next specified frontier and is completed in the
record below.

## Ticket 42 completion record

Ticket 42 is complete. The final real-workday grill now has a canonical
real-browser seam over the durable V1 slices: a new workspace completes the
Trekie fixture from onboarding and Capture through Project, Today, Focus,
blocked intervention, session close, reload-backed Resume, replanned Today,
explicit proposal acceptance, and the Resume → Prepare next Focus handoff.
The seam proves the accepted plan remains unchanged while a consequential
replan waits for approval, and it captures the final responsive handoff at
375, 768, and 1280 CSS pixels without horizontal overflow.

### Gates

- All 18 Ticket 42 blockers (12, 19, 21, 22, 24, 26, 27, 28, 29, 30, 32,
  35, 36, 37, 38, 39, 40, and 41) were verified `done` with complete
  checklists before implementation.
- The focused Ticket 42 real-surface journey passed 1/1. Full API Vitest
  passed 39 files and 430/430 tests; API/web package typechecks passed; the
  production build passed; schema generation reported no changes; and the
  Postgres migration completed successfully.
- The final full Playwright run passed 96/96 with `--retries=2`, including
  the predecessor coverage for mobile, accessibility, offline/stale/conflict,
  commercial, privacy, shared work, and agent reporting. Isolated retries of
  the intermittent existing Questions, shared Agent Report, and shared
  Commitments scenarios passed; no unrelated source was changed.
- Fresh responsive captures passed no-horizontal-overflow assertions and
  direct inspection. Direct Standards/Spec review found no blocking findings;
  the unavailable native independent reviewer limitation is recorded in the
  evidence packet. The broad root E2E TypeScript diagnostic remains a
  pre-existing follow-up outside this ticket.

Evidence: [`docs/evidence/ticket-42-work-report.json`](../../evidence/ticket-42-work-report.json);
acceptance matrix: `.omo/evidence/ticket-42/acceptance-matrix.md`; focused
journey: [`e2e/complete-real-workday.spec.ts`](../../../e2e/complete-real-workday.spec.ts);
visual QA: `.omo/evidence/ticket-42/visual-qa.md`; review:
`.omo/evidence/ticket-42/code-review.md`.

### Current frontier after 42

All 42 specified V1 tickets are `done`. No later ticket is currently present
in the planning frontier; any future work must be explicitly specified and
recalculated from its blockers before assignment.
