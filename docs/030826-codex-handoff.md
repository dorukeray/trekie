# Trekie — Codex Handoff (2026-08-03, 030826)

**Audience:** a fresh Codex agent continuing the Trekie V1 implementation.
**Read fully before touching anything.** This handoff captures the session state,
the process, the gates, and the hard-won gotchas so you do not rediscover them.

---

## 1. Mission and product

Trekie is an adaptive personal productivity system whose central continuity loop is:

> Capture → Project → Today → Focus → Session close → Resume → Finish

It is for Doruk and Afşin as a private personal work system plus a narrowly shared
Project thought space. Personal life context stays private; shared Projects expose
only explicitly shared Project state. Full purpose and promise:
[`docs/CONSTITUTION.md`](./CONSTITUTION.md) (31 sections; §7 fixes the vocabulary).

## 2. Source-of-truth hierarchy

Read in this order; higher authority wins on conflict:

1. `docs/CONSTITUTION.md` — product purpose and promise.
2. `docs/PRODUCT-DESIGN-BIBLE.md` + `docs/product-design-bible/01..20-*.md` — interaction
   design and product behavior. Tickets reference modules by **M-code** (M01–M20).
3. The assigned ticket under `docs/planning/trekie-v1/issues/` — governs the current slice.
4. `docs/decisions/` — accepted technical Decisions and ADRs.

User stories resolve through `docs/product-design-bible/02-user-stories.md#user-story-traceability`
(**US-code**). On conflict: preserve the higher-authority meaning, report an open
Question/blocker, propose the smallest reversible resolution. Do not silently choose.

`docs/grill-01.md` is a critique artifact, not a spec — no authority.

## 3. Stack and layout

Bun-workspaces monorepo, **Bun 1.3+ only — never `npx`, never `node`, never `npm`**.

| Path | Role |
|---|---|
| `api/` | Bun + tRPC + better-auth + Drizzle + Postgres 17 |
| `api/src/domain/` | Framework-free rules and invariants, unit-tested (Vitest) |
| `api/src/db/` | Drizzle schema, client, migration runner |
| `api/src/trpc/` | tRPC routers — **the only code that touches the database** |
| `web/` | Vite + TanStack Router SPA + TanStack Query + tRPC client |
| `e2e/` | Playwright journeys through the real product surface |
| `docs/` | Working documents, planning, decisions |

Ports are deliberate: Postgres **5434**, API dev **3518**, web dev **3517**
(5432/3000 are commonly taken). The web dev server proxies `/api` and `/trpc`
to the API, so the browser only talks to the web origin.

## 4. Commands

```bash
bun install
bun run db:up        # Postgres on 5434
bun run db:migrate
bun run dev          # API 3518 + web 3517
bun run typecheck    # tsc --noEmit, both packages
bun run test         # Vitest domain tests (api)
bunx vitest run api/src/domain/notes.test.ts   # single file
bun run test:e2e     # Playwright; starts both dev servers itself, needs Postgres
bun run build        # web build
bun run db:generate  # after changing api/src/db/schema.ts
```

e2e needs ports free: `lsof -ti :3517|:3518 | xargs -r kill -9` first if busy.

## 5. Current state (as of 2026-08-04 ~16:40)

Ticket 19 is now complete: Recovery Today summarizes current return state,
supports reduced commitments and explicit Project decisions, and hands one
small valid action into Focus. See the Ticket 19 evidence and completion record
below.

**Tickets 01–18 are `done`**, verified through the real surface:

- 01 private workspace + first Capture; 02 Capture → active Project;
- 03 accepted reload-durable Today plan; 04 first complete Focus continuity loop;
- 05 blocked-session recovery (7 blocker types, interventions);
- 06 pause/resume (24h rule, notes autosave); 07 Today replanning (protect/reduce/
  replace/change-capacity overrides, explainable diff, accept supersedes);
- 08 Project page current state + Tasks + Workstreams + Activity log +
  next-action invariant enforcement;
- 09 Questions/Decisions — open Questions separate from Tasks; immutable Decisions
  (statement/context/rationale/alternatives/evidence/assumptions/consequences/
  reversal conditions); recording a Decision can answer the Question keeping both
  records; correction/supersession/reversal creates a linked record, never rewrites
  the prior Decision;
- 10 Dependencies — open Dependencies mark affected Tasks honestly Blocked/Waiting
  while surfacing alternative work; resolving **proposes** unblocking which the user
  must accept; cancel/reopen preserves history + affected relationships.
- 16 Topic, search, and context resurfacing — exact and deterministic semantic
  knowledge search, durable private Topics, Topic bundles, integrity-visible
  Project/Focus Note resurfacing, weak-match omission, dismissal feedback, and
  Today exclusion for standalone Topics.
- 17 Calendar constraints and Routines — manual fixed events, flexible work,
  protected work, optional work, buffer, available capacity, routine recurrence
  and minimum versions, approved overcommitment, fixed-event protection,
  flexible movement, and conflict source/sync/resolution metadata on Today plans.
- 18 Explainable AI plan — deterministic, inspectable plan recommendations
  show recommendation, reason, evidence, effect, confidence, and reversal path;
  capacity, Main outcome, fixed constraints, next actions, duration, energy,
  buffer, and Project health influence the proposal; users can protect, reduce,
  exclude, replace, and reorder before acceptance; stale accepted-plan revisions
  disable acceptance; accepted changes can be undone; the manual path remains
  complete when no external AI runtime is connected.

**Suite baseline after Tickets 11–13:** 294 vitest, 47 production e2e, API and
web typecheck clean, web build clean, and migrations 0000–0012 apply from a fully
reset DB. The API browser-target build error remains the documented pre-existing
monorepo-restructure issue.

### Ticket 11 — DONE

`docs/planning/trekie-v1/issues/11-project-notes-and-files.md` — Project-linked
Notes and file references, retrievable from current-state and Resume views.
Non-destructive unlinking; missing files show a recoverable unavailable state;
source and origin visible.

Completed work on disk:
- `api/src/domain/notes.ts` — Note/File draft validation, `NoteStatus`
  (draft/active/archived), `SourceIntegrityType`, `FileAvailability`
  (available/unavailable), link/unlink rules.
- `api/src/domain/notes.test.ts` — unit tests.
- `api/src/trpc/routers/notes.ts` — createNote, linkNoteToProject,
  unlinkNoteFromProject, listProjectNotes, createFileReference, linkFileToProject,
  unlinkFileFromProject, listProjectFiles.
- `api/src/db/schema.ts` — `notes`, `fileReferences`, `projectNotes`, `projectFiles`
  tables added.
- `api/drizzle/0010_narrow_wrecker.sql` + meta snapshot — migration generated.
- Project page `Notes & files` tab wiring is the current edit point.

Evidence: `docs/evidence/ticket-11-work-report.json`; the actual E2E file is
`e2e/notes-files.spec.ts`.

### Ticket 12 — DONE

`docs/planning/trekie-v1/issues/12-complete-project-with-artifact.md` — Project
completion records a result, final summary, lessons, definition-of-done check,
Artifact details, and explicit disposition for every unfinished Task. The final
record, Artifact, next-action invalidation, activity history, and remaining-work
disposition survive reload; terminal Projects no longer expose Complete Project.

Evidence: `docs/evidence/ticket-12-work-report.json`; fresh visual captures are
in `.scratch/ticket-12-completion-dialog.png` and
`.scratch/ticket-12-completion-record.png`.

### Ticket 13 — DONE

`docs/planning/trekie-v1/issues/13-governed-inbox-processing.md` — Inbox
classification is proposal-first and user-governed. Original capture wording and
provenance remain intact while editable suggestions can be accepted or replaced
for Task, Note, Idea, Question, Source, Decision, or Project destinations.
Individual and batch processing persist only explicit confirmed destinations;
Task/Project activation shows an attention trade-off against the accepted plan,
and rejection leaves the capture in Inbox. Archive is retrievable and Delete is
soft/recoverable, with neither path creating a commitment.

Completed work on disk:
- `api/src/domain/inbox.ts`, `api/src/domain/inbox.test.ts` — governed
  classification, suggestion editing, confirmation/rejection, batch entries,
  promotion trade-off, archive/delete recovery, provenance, and transactional
  routing rules.
- `api/src/trpc/routers/inbox.ts`, `api/src/db/schema.ts`,
  `api/drizzle/0011_lowly_mach_iv.sql` — durable suggestions and protected
  Inbox mutations, including recoverable deleted-capture loading.
- `web/src/routes/inbox.tsx`, `web/src/components/inbox-destination-form.tsx` —
  explicit suggestion/edit/confirm flows, batch processing, trade-off cards,
  readable Inbox layout, unique form labels, and accessible batch-dialog focus
  entry/restoration.
- `e2e/inbox.spec.ts` — five real-browser journeys for trade-off approval,
  override persistence, explicit batch edits, archive/recovery, soft-delete
  recovery, and untouched Project batch trade-offs.

Evidence: `docs/evidence/ticket-13-work-report.json`; fresh visual captures are
in `.scratch/ticket-13-inbox-375.png`, `.scratch/ticket-13-inbox-768.png`,
`.scratch/ticket-13-inbox-1280.png`, `.scratch/ticket-13-tradeoff-1280.png`,
`.scratch/ticket-13-batch-1280.png`, `.scratch/ticket-13-batch-edit-1280.png`,
and `.scratch/ticket-13-archived-1280.png`.

### Ticket 14 — DONE

`docs/planning/trekie-v1/issues/14-multiformat-capture-provenance.md` — Captures
now support text, voice, link, image, file, and shared-content inputs. Original
content/reference, received time, source, attachment metadata, and explicit
extraction state persist. Failed or unavailable extraction keeps the original
Capture recoverable without inventing content; Inbox cards and converted Projects
show the provenance and integrity state. Project section controls wrap cleanly on
mobile widths.

Evidence: `docs/evidence/ticket-14-work-report.json`; fresh screenshots are in
`.scratch/ticket-14-visual/` and were independently reviewed at 375/768/1280.

### Ticket 15 — DONE

`docs/planning/trekie-v1/issues/15-sourced-note-integrity.md` — Notes now support
classification-free writing with ordered mixed-integrity blocks, explicit source
record links, canonical reference metadata, local-first recovery, quotation
locators, and backlink-preserving conversion into Tasks, Projects, Decisions, and
Draft Notes. The shared shell also follows the documented desktop rail, compact
collapsible menu, and mobile bottom-navigation/floating-Capture behavior.

Evidence: `docs/evidence/ticket-15-work-report.json`; fresh CJK/long-citation
captures are in `.scratch/ticket-15-visual-cjk/` and state captures are in
`.scratch/ticket-15-states/`; both were independently gate-reviewed.

## 6. Ticket process (the non-negotiables)

`docs/planning/trekie-v1/HANDOFF.md` is the operating manual — read it in full.
Summary of what binds every agent:

- **Work only the frontier.** A ticket starts only when every ticket in its
  **Blocked by** field is `done`. `ready-for-agent` means "specified", not
  "unblocked". Recalculate the frontier from blockers after each completion;
  ticket number alone never grants permission.
- **One ticket = one vertical slice** through durable state, app behavior, UI,
  permissions/privacy boundary, applicable empty/loading/error/recovery/stale/
  offline/return states, automated verification, and manual use through the real
  surface. Never split a ticket into "database", "API", "frontend", "tests" slices.
- **Keep the slice narrow.** No prebuilding later tickets, no speculative
  abstraction, no unrelated cleanup. Discovered work → reported *future item*.
- **Never revert work you did not author.** Other agents and the user edit
  concurrently; re-read overlapping files before editing. The working tree is
  intentionally dirty — never `git reset`, `checkout`, `stash`, or commit.
- **Definition of done:** every checkbox passes, behavior works through the real
  surface, durable state survives reload/restart, prohibited silent mutations are
  tested as well as successful transitions, relevant empty/loading/error/recovery
  states work, accessibility proportional to the change, targeted + full applicable
  tests and build pass, no test deleted or weakened, evidence referenced in the
  ticket, Work Report submitted.
- **Blocker protocol:** stop broad work, preserve completed work + evidence, mark
  the ticket `blocked`, name the exact missing Decision/dependency/permission/
  external state/failing invariant, submit a Work Report. Do NOT start a downstream
  ticket or invent Trekie state to work around a blocker.

### Frontier after 20

Tickets **21, 22, 23, 31, 33** are unblocked (each depends only on done
tickets) and may run in any order / in parallel — their implementation areas are
independent:

- 21 Weekly Review + commitments
- 22 Project Review on drift
- 23 Artifact-first progress
- 31 Invite a co-founder to a shared Project
- 33 Pair an agent + one receipt-only Work Report (MCP ingestion surface)

Ticket 12 is complete after 09+10+11; Ticket 16 is complete after 15; 34 needs 33.
Ticket 42 is the final real-workday grill.

## 7. Verification gates (run in this order, fix until green)

1. `bun run typecheck` — both packages clean.
2. `bun run test` — full vitest passes including new domain tests.
3. `bun run build` — web build passes. **The api package's `bun build --target bun`
   failure is a PRE-EXISTING monorepo-restructure issue — do NOT fix it**, do not
   treat it as your regression.
4. Migration from FULL reset — the corrected gate:
   ```bash
   docker exec trekie-postgres psql -U trekie -d trekie \
     -c "DROP SCHEMA public CASCADE; DROP SCHEMA drizzle CASCADE; CREATE SCHEMA public;"
   bun run db:migrate
   ```
   **You must drop BOTH schemas.** Dropping only `public` leaves
   `drizzle.__drizzle_migrations` behind; the migrator then sees stale hashes,
   skips 0000–000N, and your new migration fails on missing enum types. This was
   discovered on Ticket 09 and is a confirmed trap.
5. `bun run test:e2e` — full suite passes, existing tests do not regress.

## 8. Work Report

Every ticket ends with a structured JSON report at
`docs/evidence/ticket-NN-work-report.json`. Normative schema:
`docs/product-design-bible/08-mcp-work-report-gateway.md#normative-input-schema`.
Key points:

- Top-level: `summary`, `work_kinds`, `completion` (`completed` |
  `meaningful_progress` | `blocked` | `interrupted` | `no_change`), `changes[]`,
  `decisions[]`, `verification[]` (method/result/command/summary), `blockers[]`,
  `open_questions[]`, `artifacts[]`, `future_items[]`.
- **Future items use the field name `agent_priority` (integer 1–5), NOT
  `priority`** — each also needs kind/title/description/priority_rationale/
  expected_value/consequence_if_ignored/urgency/estimated_effort/confidence.
- No secrets, no raw prompt transcripts, no source dumps. Agent-reported priority
  is evidence, never accepted Trekie priority.

## 9. Evidence line convention (agents repeatedly get this wrong)

The ticket file ends with a compact Evidence line, not prose:

```markdown
**Evidence:** [ticket-NN-work-report.json](../../evidence/ticket-NN-work-report.json) — full e2e suite NN/NN pass, vitest NN/NN, typecheck + web build + DB reset migrate clean.
```

Tickets 06, 07, 08, and 10 all shipped with a missing or prose Evidence line and
had to be fixed. Write it correctly the first time.

## 10. Conventions and gotchas (pay for these in advance)

- **No `any`, no `@ts-ignore`/`@ts-expect-error`**, no silent data changes, no
  empty catch blocks.
- tRPC errors: `TRPCError({ code: 'BAD_REQUEST', message: 'That X could not be found.' })`.
- **tRPC options-proxy query keys are `[pathSegments, input]`** — invalidate with
  prefix `[['path']]`, e.g. `[['questions']]`. `['questions']` alone does NOT match.
- UI: `aria-busy` loading, one primary action per screen, error color token is
  `--color-critical` (there is no `--color-danger`).
- e2e: scope post-reload text assertions to region locators + exact text to avoid
  strict-mode violations. If a new tab/UI makes an existing selector ambiguous,
  harden the assertion to a more precise region (Ticket 10 did this legitimately:
  `getByText('CI')` → `Workstream: CI` region) — never weaken it.
- Every object carries: stable id, owner, visibility (private|shared),
  shared-Project id when shared, timestamps, lifecycle status, **origin**
  (user|import|integration|AI draft), revision metadata, soft-deletion timestamp.
- Decisions are **immutable**; correction/reversal/supersession creates a *linked*
  Decision. Work Reports are immutable provenance.
- **Consequential data** (Goal/Project/Task status + deadlines, accepted Today
  plan, recorded Decisions, external calendar events, subscription state,
  deletion/merge/share/communication) can never be changed by AI without explicit
  approval at the moment of change. Resolving a Dependency PROPOSES unblocking;
  the user must accept.
- **Frozen product constraints:** desktop-first responsive, one primary action per
  screen, no dashboard-first, no dense widget grid, no permanent AI chat sidebar
  (AI appears contextually), familiar productivity terminology, no fantasy visuals,
  no shame mechanics, no arbitrary customization initially, no auto-changing
  consequential data, every active Project needs a valid next action, every Focus
  session ends with continuity, Today never shows the entire system.
- Design system: 4px base, spacing 4/8/12/16/24/32/48/64, type 13/14/16/18/24/32/40
  (base 16), control radius 8px, card radius 12px, borders before shadows, critical
  color reserved for destructive/time-critical only, status meaning never color alone.

## 11. Work log

Append every ticket run to `.scratch/nightly-work-journal.md` (same style as the
existing Session 1/2 entries). Do not rewrite or trim existing entries.

## 12. Environment notes

- Background implementation tasks run as deep sub-agents; the free-tier model
  (`opencode/deepseek-v4-flash-free`) exhausts/503s and tasks complete on the paid
  fallback (`opencode-go/deepseek-v4-flash`). This is normal — do not treat a
  503/retry as a failure.
- Postgres container name: `trekie-postgres`. DB `trekie`, user `trekie`,
  host localhost:5434. Override with `DATABASE_URL`.
- The working tree contains an unrelated in-progress monorepo restructure
  (renames `src/` → `api/src/`, etc.) — the current code lives at the
  `api/src/...` paths; do not touch or revert the restructure.

## 13. Immediate next step

1. Tickets 11, 12, 13, 14, 15, 16, 17, and 18 are complete; their work reports and journal
   entries are on disk.
2. Recalculate the frontier from ticket blockers. Then continue with the next
   unblocked tickets: 20, 22, 23, 31, or 33.

---

## 2026-08-04 — Ticket 16 closed

### Ticket 16 — Search Topics and resurface relevant knowledge ✅ done
- Added durable private Topics and a deterministic knowledge search surface that
  searches Notes, Topics, Questions, and Projects while separating exact matches
  from semantic lexical matches with explicit relevance explanations.
- Topic detail gathers current Questions, important Notes, source references,
  user-claim blocks, related Projects, and draft Notes without making standalone
  Topics executable Today work.
- Project and Focus context now resurface strongly relevant Notes with visible
  relevance, integrity labels, source references, and a Dismiss control. Dismissal
  suppresses the exact suggestion and similar future resurfacing without deleting
  the underlying Note.

### Gates
- `bun run typecheck` ✓.
- `bun run test` ✓ 310/310.
- Reset migration 0000→0015 ✓ after dropping both `public` and `drizzle` schemas.
- `bunx playwright test e2e/topic-search.spec.ts` ✓ 1/1.
- `bun run test:e2e` ✓ 53/53.
- `bun run --filter @trekie/web build` ✓.
- `git diff --check` ✓.
- Fresh screenshots: `.scratch/ticket-16-search-results.png`,
  `.scratch/ticket-16-project-context.png`, `.scratch/ticket-16-topic-page.png`.
  Root build still prints the documented pre-existing API browser-target
  `tls`/`perf_hooks` warning.

### Next
- Historical frontier after 16 was 17, 19, 20, 22, 23, 31, 33. Ticket 17 is
  now complete; see the Ticket 17 section below for the current frontier.

---

## 2026-08-04 — Ticket 17 closed

### Ticket 17 — Plan around calendar constraints and Routines ✅ done
- Added a manual calendar/routine planning layer for Today plans: fixed events,
  flexible work, protected work, optional work, buffer, available capacity,
  conflict source/sync metadata, and explicit overcommitment approval persist in
  the Plan schedule snapshot.
- Calendar items visibly distinguish Fixed event, Flexible work, Protected work,
  Routine, Buffer, and Optional work. Routines expose recurrence and minimum
  version; optional work drops before impossible capacity is consumed.
- Accepted plans can move flexible work by direct user action, persist the moved
  plan item, refuse fixed-event movement, and record conflict resolution choices.

### Gates
- `bun run --filter @trekie/api test -- src/domain/plan.test.ts src/domain/calendar-plan.test.ts` ✓ 47/47.
- `bun run typecheck` ✓.
- `bun run test` ✓ 318/318.
- Temporary fresh DB migration 0000→0016 with `DATABASE_URL=postgresql://trekie:trekie@localhost:5434/trekie_ticket17 bun run --filter @trekie/api db:migrate` ✓.
- `bunx playwright test e2e/calendar-constraints-routines.spec.ts` ✓ 1/1.
- `bun run test:e2e` ✓ 54/54.
- `bun run --filter @trekie/web build` ✓; existing large-chunk warning remains.
- `git diff --check` ✓.
- Fresh screenshots: `.scratch/ticket-17-calendar-desktop.png` and `.scratch/ticket-17-calendar-mobile.png`.

### Next
- Ticket 18 is now complete; see the Ticket 18 section below for the current
  frontier.

---

## 2026-08-04 — Ticket 18 closed

### Ticket 18 — Receive and override an explainable AI plan ✅ done
- Added deterministic explainable recommendation metadata for Today proposals.
  The product does not claim an external model is connected: the UI states that
  no external AI runtime is required and exposes an explicit accept-capable
  Manual fallback proposal path.
- Proposal metadata records recommendation, reason, evidence, effect,
  confidence, reversal path, manual fallback, override summary, and a complete
  stale-input fingerprint.
- Capacity, Main outcome, fixed constraints, next actions, duration, energy,
  buffer, and Project health all feed the recommendation evidence.
- Replan controls now support protecting work, reducing the current task,
  excluding work, replacing the Main outcome, and reordering work before
  proposal acceptance.
- Acceptance now requires the expected proposal revision and rejects proposals
  whose accepted-plan basis, Project health, ready actions, schedule/capacity
  summary, or override fingerprint changed. The UI consumes the server stale flag
  and disables Accept changes until recalculation.
- Accepted changes are undoable through `undoLastAcceptedPlan`, which restores
  the prior superseded accepted plan through the API boundary.

### Gates
- Focused domain tests: `bun run --filter @trekie/api test -- src/domain/plan-explainability.test.ts src/domain/plan.test.ts` ✓ 46/46.
- `bun run typecheck` ✓.
- `bun run test` ✓ 325/325.
- Focused E2E: `bunx playwright test e2e/replan.spec.ts --reporter=line` ✓ 7/7 with screenshots
  `.scratch/ticket-18-manual-fallback.png`,
  `.scratch/ticket-18-explainable-proposal.png`,
  `.scratch/ticket-18-stale-prevention.png`, and
  `.scratch/ticket-18-undo-restored.png`.
- Isolated rerun of a transient unrelated inbox-processing full-suite failure:
  `bunx playwright test e2e/inbox-processing.spec.ts --reporter=line` ✓ 2/2.
- Final `bun run test:e2e` ✓ 56/56.
- `bun run --filter @trekie/web build` ✓ with the existing large-chunk warning.
- `git diff --check` ✓.

### Review
- Required `/code-review` pass was performed directly because no subagent tool is
  exposed in this session. No blocking standards/spec issue remained after final
  gates. Review artifact: `.scratch/ticket-18-code-review.md`.

### Evidence
- `docs/evidence/ticket-18-work-report.json`
- `.scratch/ticket-18-manual-fallback.png`
- `.scratch/ticket-18-explainable-proposal.png`
- `.scratch/ticket-18-stale-prevention.png`
- `.scratch/ticket-18-undo-restored.png`
- `.scratch/ticket-18-code-review.md`

### Next
- Frontier after 20: 21, 22, 23, 31, 33. Ticket 34 remains
  blocked by its declared dependency.

## Ticket 19 completion record

Recovery Today is complete. The API assembles the latest Focus progress,
unresolved issues, current Project constraints, and open Questions with strict
owner filtering. Today presents current capacity choices and one small valid
action, while explicit Continue, Pause, Reduce, and End decisions preserve the
Project next-action invariant. Accepting the reduced plan hands off to Focus
with fresh resume data. Copy stays neutral about absence.

Evidence: `docs/evidence/ticket-19-work-report.json`; focused E2E:
`e2e/recovery-today.spec.ts`.

## Ticket 20 completion record

Daily Review now summarizes the day’s Main outcome, Focus sessions, Project
movement, Decisions, Captures, and decision-relevant open loops. Each loop gets
an explicit resolve or carry-forward decision, Review progress resumes at its
last completed step, and closing stores an editable tomorrow proposal without
mutating accepted Plans, Projects, or Tasks.

Evidence: `docs/evidence/ticket-20-work-report.json`; focused E2E:
`e2e/daily-review.spec.ts`; full E2E 58/58.

## 2026-08-05 — Ticket 21 closed

### Ticket 21 — Govern commitments with Weekly Review ✅ done
- Added a private, owner-scoped Weekly Review with five ordered, resumable stages:
  Process, Understand, Decide, Plan, and Improve.
- Process snapshots Inbox items and Projects without valid next actions; Decide
  snapshots explicit Active, Paused, Dropped, Waiting, Blocked, and At-risk
  commitment choices.
- Plan stores weekly capacity, fixed constraints, protected commitments, one Main
  direction, administration/support, and the next workday’s first Task.
- Improve stores at most one operational experiment, while preserving the
  deliberate no-experiment path described by the screen specification.
- Revision checks reject stale review saves and Project-revision mismatches;
  review data remains private and no underlying Inbox, Project, or daily Plan is
  mutated silently.

### Gates
- `bun run --filter @trekie/api test -- src/domain/weekly-review.test.ts src/trpc/weekly-review-rules.test.ts` ✓ 8/8.
- `bun run test` ✓ 345/345.
- `bun run typecheck` ✓.
- Full-reset migration 0000→0020 ✓.
- Focused E2E `bun run test:e2e -- e2e/weekly-review.spec.ts --reporter=line` ✓ 1/1.
- Full E2E `bun run test:e2e -- --reporter=line` ✓ 59/59.
- `bun run --filter @trekie/web build` ✓; existing large-chunk warning remains.
- Root parallel API build retains the documented pre-existing browser-target
  `tls`/`perf_hooks` failure; no unrelated build workaround was added.
- `git diff --check` ✓.

### Evidence
- `docs/evidence/ticket-21-work-report.json`
- `.scratch/ticket-21-code-review.md`

### Next
- Frontier after 21: 22, 23, 31, and 33. Ticket 34 remains blocked by 33.

## Ticket 23 completion record

Ticket 23 is complete. Progress leads with completed Projects and Artifacts,
followed by non-punitive Momentum, concrete Skill evidence, and explained XP.
Meaningful Focus, Project advancement/completion, Decisions, Artifacts,
Reviews, scope reduction, return, and Recovery events are persisted with
owner/idempotency guards. Task creation and app opening do not award XP;
Momentum declines gradually and Recovery does not reset it. Active Focus has no
progression UI.

Evidence: `docs/evidence/ticket-23-work-report.json`; focused E2E:
`e2e/progress.spec.ts`; full E2E 61/61; review:
`.scratch/ticket-23-code-review.md`.

### Next
- Frontier after 23: Tickets 24, 31, and 33. Ticket 34 remains blocked by 33.

## Ticket 24 completion record

Ticket 24 is complete. Goals and Areas are now private, inspectable context
surfaces with explicit lifecycle state. Goals store a desired result, reason,
time horizon, success criteria, and status; Projects link to Goals and can also
carry a direct Area. When no direct Area exists, the Project inherits the
Goal's Area and the UI labels that relation explicitly.

Goal and Area progress is derived from owner-scoped Project evidence, valid Next
Actions, and recorded Artifacts. The hierarchy surfaces do not create Today
work. Pausing a Goal or archiving an Area changes only that hierarchy object;
the linked Project remains executable and its Next Action remains intact.

### Gates

- Focused Goal/Area domain tests: 4/4.
- `bun run typecheck` ✓.
- `bun run test` ✓ 360/360.
- Full-reset migration 0000→0023 ✓.
- Focused Goals/Areas E2E ✓ 2/2; full E2E ✓ 63/63.
- Web production build ✓. Root build retains the pre-existing API
  browser-target `tls`/`perf_hooks` failure.
- Fresh Goals, Areas, and Project screenshots cover 375/768/1280.
- Direct two-axis `/code-review` against `72fab69` ✓; no blocking findings.

Evidence: `docs/evidence/ticket-24-work-report.json`; focused E2E:
`e2e/goals-areas.spec.ts`; visual captures: `.scratch/ticket-24-visual/`;
review: `.scratch/ticket-24-code-review.md`.

### Current frontier after 24

Tickets 31 and 33 are unblocked. Ticket 34 remains blocked by Ticket 33.

## Ticket 25 completion record

Ticket 25 is complete. New accounts enter a private, resumable work-first
onboarding that asks for current real work before Goals, Areas, extensive
preferences, or arbitrary customization. Desired result and definition of done
produce an active Project with a ready Task and valid first Next Action. Working
reality shapes capacity and fixed commitments in the first explainable Plan;
Skip leaves the core path intact.

Plan acceptance remains explicit. The accepted plan hands directly to Focus
preparation with the first action and a ten-minute duration, and the browser
proof reaches Active Focus from account creation. Deferred, empty, validation,
reload/resume, recovery, and cross-workspace privacy paths are covered.

### Gates

- Focused onboarding domain tests: 3/3; full Vitest: 366/366.
- API and web typechecks: pass.
- Full-reset migration 0000→0025: pass.
- Focused onboarding E2E: 4/4; full E2E: 68/68.
- Root API + web build: pass; web emits the existing large-chunk warning.
- `git diff --check`: pass.
- Direct two-axis `/code-review` against `b637433`: no blocking findings.

Evidence: `docs/evidence/ticket-25-work-report.json`; focused E2E:
`e2e/onboarding.spec.ts`; review: `.scratch/ticket-25-code-review.md`.

### Current frontier after 25

Tickets 26, 27, 28, 30, 32, 33, 40, and 41 are unblocked. Tickets 29 and 34
remain blocked by their declared dependencies.

## 2026-08-10 — Ticket 26 closed

Ticket 26 is complete. Onboarding now supports an explicit `trekie-json-v1`
file import or Skip. Valid rows enter the ordinary owner-scoped Inbox as
private `origin=import` Captures with unchanged original content, source,
available timestamps, and durable item/run provenance. Invalid rows retain raw
payload and error state for retry with another file or safe continuation.
Imported Notes retain ordered source-integrity blocks and source records after
explicit Inbox routing; no import creates active commitments silently.

Gates: full API Vitest 370/370, focused onboarding/import E2E 6/6, full E2E
70/70, API/web typecheck clean, root build clean, full-reset migration through
0026 clean, and two-axis review clean. Evidence:
`docs/evidence/ticket-26-work-report.json`; review:
`.scratch/ticket-26-code-review.md`.

Current frontier after Ticket 27: 28, 29, 30, 32, 33, 40, and 41 are
unblocked. Ticket 34 remains blocked by Ticket 33.

## 2026-08-10 — Ticket 27 closed

Ticket 27 is complete. Commercial access is now durable and owner-scoped: new
eligible accounts receive a full fourteen-day trial with exact end date and
remaining days, Today-only reminders, expiry read-only routing, transparent
monthly/annual paywall terms, retained-data export, and account controls.
Checkout is explicitly local test mode because no payment provider exists; a
failed attempt preserves data and creates no subscription, a successful
idempotent attempt records one test subscription and receipt, and the saved
return path restores an interrupted Focus session. Subscription settings
exposes renewal, cancellation, restoration, amount, interval, and receipts.

Gates: commercial domain tests 3/3, full Vitest 373/373, typecheck clean,
full-reset migration 0000→0027 clean, focused commercial E2E 1/1, full E2E
71/71, API + web build clean, and `git diff --check` clean. Evidence:
`docs/evidence/ticket-27-work-report.json`; review:
`.scratch/ticket-27-code-review.md`.

Current frontier after Ticket 27: 28, 29, 30, 32, 33, 40, and 41 are
unblocked. Ticket 34 remains blocked by Ticket 33.
