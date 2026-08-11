# Nightly Work Journal — Trekie V1 Implementation

Autonomous implementation log. One entry per work session (or per ticket when
running nonstop). Records what was done, gates verified, blockers, and next steps.

---

## 2026-08-03 — Session 1: Tickets 03–04 closed, frontier open through 08

### Context
Resumed autonomous ticket-driven implementation (in dependency order). Stack:
bun-workspaces monorepo, `api/` Bun + tRPC + better-auth + Drizzle + Postgres,
`web/` Vite + TanStack Router SPA, `e2e/` Playwright. Process per
`docs/planning/trekie-v1/HANDOFF.md`.

### Ticket 03 — Build and accept a realistic Today plan ✅ done
- Deep agent implemented the slice; I independently re-verified gates.
- Domain: `api/src/domain/plan.ts` (capacities, defaults, explainFit, accept
  transitions, supersede-without-destroying) + 19 unit tests.
- Persistence: `plans` table + enums, migration `0003_nice_hiroim.sql`
  (verified from a fully reset DB).
- API: plans router (getTodayPlan / listEligibleOutcomes / proposeTodayPlan /
  acceptTodayPlan / discardTodayProposal).
- UI: Today reworked (unplanned → build → proposal review → accepted), a11y fix
  for radio accessible-name concatenation.
- e2e: 5 new tests; full suite 17/17. Gates: typecheck ✓, vitest 54/54 ✓,
  build ✓, e2e 17/17 ✓.
- Evidence: `docs/evidence/ticket-03-work-report.json` (valid).

### Ticket 04 — First complete Focus continuity loop ✅ done
- Agent session died on free-tier model exhaustion mid-final-verification; all
  artifacts were already on disk. I independently re-verified every gate.
- Domain: `api/src/domain/focus.ts` (session lifecycle, durations 10/25/50/80,
  close-result vocabulary, validateFocusStart/SessionClose) + 16 unit tests.
- Persistence: `focus_sessions` + `session_closes` (one close per session),
  migration `0004_ordinary_thunderball.sql` (clean-reset verified, 10 tables).
- API: focus router (startFocus / getActiveFocus / finishFocus atomic close /
  getResumeState); projects router extended with lastSessionClose.
- UI: `/focus` route (prep/active/closing/resume), Active Focus hides nav,
  Today gains Start Focus, Project page shows last session; project never
  auto-completed.
- e2e: 2 new tests (full fixture loop + project-state); full suite 19/19.
  Gates: typecheck ✓, vitest 70/70 ✓, build ✓ (root; API `bun build` missing
  `--target bun` is a pre-existing monorepo-restructure note, not a T04
  regression), e2e 19/19 ✓.
- Evidence: `docs/evidence/ticket-04-work-report.json` (valid).
- Independent verification agent (bg_2a222eaa) confirmed 5/5 gates PASS, no
  scope creep, 1 cosmetic finding: `**Evidence:**` line missing from ticket
  file. **Fixed this session** (added the line, matching tickets 01–03).
- Model infra issue: agents were pinned to `opencode/deepseek-v4-flash-free`
  (exhausted). Config `~/.config/opencode/oh-my-openagent.json` now hybrid:
  free primaries + paid `opencode-go/*` fallbacks (user's edit).

### Frontier after 03–04
Unblocked: 05 (blocked Focus), 06 (pause/resume), 07 (rebuild Today),
08 (current state/Tasks/Workstreams) + 33 (MCP). HANDOFF.md updated
(current state, frontier, execution order).

### Next
- Implement 05 → verify → 06 → verify → 07 → verify → 08 → verify, in order.
- Continue journaling each ticket.

### Journal
- .scratch/nightly-work-journal.md (this file) created.

---

## 2026-08-03 — Session 1 cont.: Ticket 05 closed, pipeline to 08

### Ticket 05 — Recover a Blocked Focus session ✅ done
- Deep agent implemented the slice (41m; first attempt hit free-tier 503, retry
  on `mimo-v2.5-free` completed the work). I independently re-verified gates.
- Domain: `api/src/domain/blocked.ts` — 7 blocker types (dependency,
  missing-information, technical, decision, access, environment,
  unclear-scope; ticket's list governs over M05's 8 — divergence reported as
  open_question), deterministic interventions mapped from M05 §4.5 defaults,
  validation functions. 27 unit tests.
- Persistence: `blockerTypeEnum`, `blockerStatusEnum`, `blockers` table
  (M06 §5.6: session FK, type, description, intervention, expectedEffect,
  priorAction, status), `currentAction` column on `focus_sessions`
  (BLOCK-07: revised action replaces prior without losing it), migration
  `0005_shocking_marvel_zombies.sql` (verified from full reset).
- API: `blockSession` (active→blocked), `classifyBlocker` (one-action
  classification), `useIntervention` (blocked→active with revised
  currentAction, blocker → resolved), `getBlockedState` (reload continuity),
  `finishFocus` accepts blocked closes. Atomic transitions, session ownership,
  disclosure-safe errors.
- UI: "I'm blocked" on ActiveScreen → BlockedScreen (diagnosis → one
  intervention with reason + expected effect → Use this intervention or End
  session as blocked → closing with blocked preselected). No shame/urgency/
  congratulatory copy.
- e2e: 3 new tests (journey+resume, end-as-blocked, reload persistence);
  full suite **22/22**. Gates: typecheck ✓, vitest 97/97 ✓, build ✓ (web; api
  build still the pre-existing `--target bun` issue), migration reset ✓,
  e2e 22/22 ✓.
- Agent mid-flight bug (blocked.spec.ts test 1: `blocked.blocker` null after
  classify) was fixed before completion — confirmed by my independent e2e run.
- Evidence: `docs/evidence/ticket-05-work-report.json` (valid).
- Bookkeeping: ticket `done`, 6/6 checkboxes, Evidence line present.

### Frontier after 05
06 (pause/resume), 07 (rebuild Today), 08 (Tasks/Workstreams), 33 (MCP) all
unblocked. HANDOFF.md updated. Tickets 06→07→08 in order, nonstop.

### Next
- Implement 06 → verify → 07 → verify → 08 → verify.

---

## 2026-08-03 — Session 1 cont.: Ticket 06 closed

### Ticket 06 — Pause and resume an interrupted Focus session ✅ done
- Deep agent implemented (18m; first attempt hit free-tier 503, retry on
  `mimo-v2.5-free` completed). I independently re-verified gates.
- Domain: `api/src/domain/focus.ts` extended — validatePause, validateResume,
  computeElapsedMs (multi-pause accumulation, zero-floor; the no-double-count
  invariant), pauseAgeExceeds (24h rule), canStartNewSession, validateNotes.
  21 new unit tests (118 total).
- Persistence: `pausedAt`, `accumulatedPauseMs`, `notes` columns on
  `focus_sessions`; migration `0006_gifted_blue_blade.sql` (reset-verified).
- API: pauseSession (active→paused, saves notes), resumeSession (paused→active,
  accumulates pause), updateNotes (autosave), getActiveFocus restores paused,
  startFocus blocks when a paused session exists (M05 §4.6: must resume or
  close before a new one), finishFocus accepts paused.
- UI: PausedScreen (M05 §4.6: output + elapsed + last note + Resume/Finish,
  factual no-shame copy), notes textarea with autosave on ActiveScreen,
  interruption Capture on Active+Paused screens reusing the existing
  CaptureDialog (routes to Inbox, returns to session), useElapsed accounts for
  pauses.
- e2e: 4 new tests (pause/resume journey, reload persistence, capture
  interruption, finish-from-paused); full suite **26/26**.
- Gates (all re-verified by me): typecheck ✓, vitest 118/118 ✓, web build ✓,
  migration reset ✓, e2e 26/26 ✓.
- Bookkeeping fix: the agent's `**Evidence:**` line contained verification text
  instead of the file reference — I corrected it to the tickets 03–05
  convention. Evidence JSON valid. Ticket `done`, 5/5 checkboxes.
- Agent's open question: 24h rule implemented in domain, UI branch deferred to
  a later ticket (reported as open_question + future item).

### Frontier after 06
07 (rebuild Today), 08 (Tasks/Workstreams), 33 (MCP) unblocked. HANDOFF updated.

### Next
- Implement 07 → verify → 08 → verify.

---

## 2026-08-03 — Session 1 cont.: Ticket 07 closed

### Ticket 07 — Rebuild Today when reality changes ✅ done
- Deep agent implemented (17m; first attempt hit free-tier 503, retry on
  `mimo-v2.5-free` completed). I independently re-verified gates.
- Domain: `api/src/domain/plan.ts` extended — REPLAN_TRIGGERS (8, §11.6),
  ReplanOverrides (protect/replace/reduce/change-capacity), validateReplanProposal,
  planDiff (before/after with reason/effect/reversal per change), explainReplan
  (no numeric scores). 20 new unit tests (138 total).
- No schema change needed — plans table already carries the revision model
  (correct call; replan = new proposal that supersedes on accept).
- API: proposeReplan (validates → resolves overrides → computes diff →
  replaces transient proposal atomically), getAcceptedPlanForDate,
  getPlanHistory (superseded, never destroyed), previewReplanDiff.
  **Behavior change**: getTodayPlan now checks 'proposed' before 'accepted'
  so a pending replan proposal surfaces for review while the accepted plan
  remains "unchanged until you accept".
- UI: today.tsx gained ReplanFlow (trigger + reason + overrides + Propose) and
  ReplanReview (before/after diff, what changed, Accept changes / Keep previous
  plan); AcceptedPlanView gained Rebuild entry.
- e2e: 5 new tests (accept-supersedes+history, keep-unchanged, no-silent-
  mutation while pending, history persists, keep-main-outcome); full suite
  **31/31** — existing today-plan tests still green (no regression from the
  order change).
- Gates (all re-verified by me): typecheck ✓, vitest 138/138 ✓, web build ✓,
  e2e 31/31 ✓.
- Bookkeeping fix: Evidence line was a plain code ref; corrected to the
  tickets 03–06 link+e2e convention. Ticket `done`, 5/5 checkboxes.

### Frontier after 07
08 (Tasks/Workstreams), 33 (MCP) unblocked. HANDOFF updated next.

### Next
- Implement 08 → verify.

---

## 2026-08-03 — Session 1 end: Ticket 08 closed, run complete

### Ticket 08 — Manage Project current state, Tasks, and Workstreams ✅ done
- Deep agent implemented (42m; first attempt hit free-tier 503, retry on
  `mimo-v2.5-free` completed). I independently re-verified gates.
- Domain: `api/src/domain/tasks.ts` — Task/Workstream validation,
  completeTaskRules (the one-valid-next-action invariant: completing a Task
  that IS the current next action demands a replacement or status change),
  validateNextActionReplacement, activity append-only shape. 25 unit tests
  (163 total).
- Persistence: `taskStatusEnum`, `workstreamStatusEnum`,
  `activityEntryTypeEnum` + `workstreams`, `tasks`, `projectActivity` tables;
  migration `0007_illegal_justice.sql` (reset-verified).
- API: projects router extended — createWorkstream, createTask, updateTask,
  completeTask (atomic: task + next-action invalidation + activity),
  reorderTasks; getProject returns tasks/workstreams/activity/hasValidNextAction.
- UI: `$projectId.tsx` reworked to §4.12 (current state first: status,
  summary, next action, blockers, recent progress, Prepare Focus; Definition/
  Work/Activity tabs), task/workstream forms + grouping, empty/not-found states.
- e2e: 4 new tests (lifecycle+invariant, workstream grouping, empty state,
  not-found); full suite **35/35** — no regressions. (Agent had a long
  selector-debug session on the workstream form; resolved via htmlFor/id.)
- Gates (all re-verified by me): typecheck ✓, vitest 163/163 ✓, web build ✓,
  migration reset ✓, e2e 35/35 ✓.
- Bookkeeping: I fixed the missing `**Evidence:**` line (3rd time agents
  omitted it — noted as a recurring delegation gap; added to future prompts).
- **HANDOFF frontier corrected**: the agent's frontier (7 tickets) missed 13
  (blocked by 02+03) and 17 (blocked by 03), and left the execution-order
  section stale on Ticket 08. I fixed it: frontier is now 09, 10, 11, 13, 15,
  17, 19, 31, 33.

### Session totals (Tickets 05–08)
- 4 tickets closed, all gates independently verified.
- Suite: 163 vitest, 35 e2e, both typechecks, web build, migrations from reset.
- Agent model stability: every background task's first attempt hit
  `opencode/deepseek-v4-flash-free` 503s; all completed on the `mimo-v2.5-free`
  fallback. Config already has paid `opencode-go/*` fallbacks (user's edit).

### Frontier after 08
09, 10, 11, 13, 15, 17, 19, 31, 33 unblocked. 12 needs 09+10+11; 16 needs 15;
18 needs 17.

### Next (future session)
- Implement 09 → 10 → 11 → 13 → 15 → 17 → 19 → 31 → 33 in dependency order.
- Recurring fix for delegation prompts: demand the `**Evidence:**` line in the
  exact link+e2e format (agents omit it ~75% of the time).

---

## 2026-08-03 — Ticket 09: Resolve an open Question with a durable Decision ✅ done

### What was built
- Domain: `api/src/domain/questions.ts` — Question/Decision rules
  (drafts, resolution rules, immutable supersession rules, M06 §5.2 enums)
  + 24 unit tests in `questions.test.ts`.
- Persistence: `question_status`/`decision_status` enums, `questions`
  (text, why_it_matters, status, resolvedDecisionId) and `decisions`
  (statement/context/rationale/alternatives/evidence/assumptions/
  consequences/reversal_conditions, status, supersedesId self-FK) tables;
  migration `0008_slim_marvel_boy.sql` verified from a fully reset DB.
- API: `questionsRouter` (createQuestion, listProjectQuestions,
  recordDecision — resolves the Question in the same transaction keeping
  both records, supersedeDecision — new linked record, prior moves to
  Superseded/Reversed, listProjectDecisions, getDecisionHistory).
- UI: Questions + Decisions tabs on the Project page (§4.12 strip),
  question form, immutable chain rendering, Correct/Reverse actions,
  `decision-form-dialog.tsx` (aria-modal, focus trap, aria-busy,
  BAD_REQUEST recovery); STATUS_LABELS extended.
- e2e: `questions.spec.ts` — 2 journeys (creation→recording→resolution→
  reload durability; reversal history with the prior Decision asserted
  unchanged). Also hardened `createWorkstream` helper assertion in
  `tasks.spec.ts` from `getByText('CI')` to the `Workstream: CI` region
  (the new Decisions tab contains the substring "ci" — same assertion
  strength, precise scope).

### Gates (all verified by me)
- typecheck ✓ (api + web), vitest 187/187 ✓ (163 + 24 new),
  web build ✓ (api `--target bun` failure = pre-existing restructure issue),
  migration from reset ✓ (all 8 incl. 0008; needed `DROP SCHEMA drizzle
  CASCADE` too — stale metadata hashes otherwise skip 0000-0007, recorded
  as an open_question/future item), e2e 37/37 ✓ (35 baseline + 2 new).

### Notes for the orchestrator
- One real integration bug found and fixed: the tRPC options proxy query
  keys are `[pathSegments, input]`, so `invalidateQueries({ queryKey:
  ['questions'] })` does NOT match; the correct prefix is `[['questions']]`.
- The literal reset gate command leaves drizzle metadata hashes behind;
  recommend updating the gate to drop both schemas.
- Evidence: `docs/evidence/ticket-09-work-report.json` (schema-validated).

---

## 2026-08-03 — Session 2: Ticket 09 closed, pipeline to 10

### Ticket 09 — Resolve an open Question with a durable Decision ✅ done
- Deep agent implemented (29m; first attempt free-tier 503, completed on
  `opencode-go/deepseek-v4-flash` paid fallback). I independently re-verified.
- Domain: `api/src/domain/questions.ts` — Question (text + why it matters,
  statuses open/researching/answered/dropped) and immutable Decision rules
  (statement/context/rationale required; alternatives/evidence/assumptions/
  consequences/reversalConditions optional; supersedeRules: only a recorded
  Decision can be changed, new linked record). 24 unit tests (187 total).
- Persistence: `questionStatusEnum`, `decisionStatusEnum` + `questions`,
  `decisions` (supersedesId self-FK) tables; migration `0008_slim_marvel_boy.sql`.
- API: `questionsRouter` — createQuestion, listProjectQuestions,
  recordDecision (resolves Question in same transaction, keeps both records),
  supersedeDecision (new linked record, prior → superseded/reversed),
  listProjectDecisions, getDecisionHistory (chain walk both directions).
- UI: Questions + Decisions tabs on Project page (§4.12 strip), question form,
  immutable chain rendering, Correct/Reverse actions, `decision-form-dialog.tsx`
  (aria-modal, focus trap, aria-busy, BAD_REQUEST recovery).
- e2e: `questions.spec.ts` 2 journeys (creation→recording→resolution→reload
  durability; reversal history with prior Decision asserted unchanged); full
  suite **37/37** — no regressions. Agent also hardened a `tasks.spec.ts`
  helper assertion (getByText('CI') → `Workstream: CI` region) because the new
  Decisions tab contains the substring "ci".
- Gates (all re-verified by me): typecheck ✓, vitest 187/187 ✓, web build ✓,
  migration reset ✓ (needed `DROP SCHEMA drizzle CASCADE` too — stale metadata
  hashes otherwise skip 0000-0007; agent's open_question CONFIRMED, gate
  instruction corrected in memory), e2e 37/37 ✓.
- Evidence: `docs/evidence/ticket-09-work-report.json` — validated against the
  M08 normative schema (future items use `agent_priority` 1–5, not `priority`).
  Ticket file: done, 5/5 checkboxes, Evidence line in exact convention.
- HANDOFF.md updated: frontier now 10, 11, 13, 15, 17, 19, 31, 33.

### Next
- Implement 10 → verify → 11 → verify → 13 → verify → 15 → verify → 17 →
  verify → 19 → 31 → 33, in dependency order.

---

## 2026-08-03 — Session 3: Ticket 10 closed, pipeline to 11

### Ticket 10 — Manage a Dependency from blocked to resolved ✅ done
- Domain: `api/src/domain/dependencies.ts` — Dependency
  (whatIsRequired/ownerOrSource/followUp/alternativeWork, statuses
  open/resolved/cancelled), affected-work join (blocked/waiting), immutable
  unblock proposals (proposed/accepted/rejected, fromStatus/toStatus,
  reason/effect/reversal); resolve/cancel/reopen rules, proposal building
  (only blocked/waiting Tasks propose, always to ready),
  decideUnblockProposalRules (only proposed decidable),
  reopenReappliesStatusRules (never re-marks completed/cancelled).
  30 unit tests (217 total).
- Persistence: `dependencyStatusEnum`, `dependencyAffectedStatusEnum`,
  `unblockProposalStatusEnum` + `dependencies`,
  `dependency_affected_tasks`, `dependency_unblock_proposals` tables;
  migration `0009_flimsy_ikaris.sql` verified from a fully reset DB
  (both schemas dropped per ticket 09's finding).
- API: `dependenciesRouter` — createDependency (transaction inserts
  Dependency + affected links and honestly marks Tasks blocked/waiting
  with revision bumped via raw sql), listProjectDependencies (with
  affectedTasks + unblockProposals), resolveDependency (→ resolved +
  inserts 'proposed' proposals — never silently changes Task status),
  decideUnblockProposal (accept → Task ready; reject → Task untouched;
  ownership via join to dependencies since proposals carry no ownerId),
  cancelDependency, reopenDependency (re-marks executable Tasks only).
- UI: Dependencies tab on Project page (§4.12 strip, between Decisions
  and Activity), create form with all fields + blocked/waiting choice +
  executable-Task multi-select, DependencyCard (recorded fields, affected
  Tasks, pending proposal with Accept/Reject, decided-proposal history,
  Cancel/Reopen actions); STATUS_LABELS extended (resolved/cancelled/
  accepted/rejected/ready); errors use `--color-critical` (the
  `--color-danger` token does not exist).
- e2e: `dependencies.spec.ts` — 2 journeys (create→honest Waiting→reload
  durability→resolve→proposal appears while Task stays Waiting (prohibited
  silent mutation asserted)→accept→Ready→reload durability; cancel→
  history preserved→reopen→Task honestly re-marked Blocked→reload
  durability); full suite **39/39** — no regressions.
- Gates (all verified): typecheck ✓ (api + web), vitest 217/217 ✓
  (187 + 30 new), web build ✓ (api `--target bun` failure = pre-existing
  restructure issue), migration reset ✓ (all 9 incl. 0009), e2e 39/39 ✓.
- Evidence: `docs/evidence/ticket-10-work-report.json` (M08 schema, same
  shape as ticket 09). Ticket file: done, 5/5 checkboxes, Evidence line
  in exact convention.

### Notes for the orchestrator
- One e2e fix during verification: post-reload assertions had to scope to
  the Dependency region (`getByRole('region', { name: 'Dependency' })`)
  with exact text — unscoped `getByText('Resolved'/'Open')` triggered
  strict-mode violations against unrelated page text.
- Open question recorded: alternatives are free-text on the card (M05
  §4.17 honest-minimal reading); a structured "use alternative" action
  could be a later ticket.

### Next
- Implement 11 → verify → 13 → verify → 15 → verify → 17 → verify → 19 →
  31 → 33, in dependency order.

## 2026-08-03 — Ticket 11: Project Notes and Files ✅ done

### Context
Implemented Ticket 11 (frontier, blocked by 08 only). Built on the pre-existing
Ticket 11 schema/draft-validation partial attempt: `notes`, `file_references`,
`project_notes`, `project_files` tables + enums (note_status, note_source_integrity,
file_availability) in migration `0010_narrow_wrecker.sql`, and
`api/src/domain/notes.ts` draft validators + `notes.test.ts` (16 tests). I added
the missing layers and verified every gate.

### What I added
- Domain (`notes.ts`): `linkNoteToProjectRules` / `linkFileToProjectRules`
  (soft-deleted records cannot be linked; one link per Project — M06 §5.3
  many-to-many), `changeFileAvailabilityRules` (only available/unavailable;
  both directions allowed so unavailable is recoverable, never removed).
  12 new unit tests → 28 in `notes.test.ts`.
- API: `api/src/trpc/routers/notes.ts` (createNote, linkNoteToProject,
  unlinkNoteFromProject, listProjectNotes, listNotes, createFileReference,
  linkFileToProject, unlinkFileFromProject, listProjectFiles,
  listFileReferences, setFileAvailability), registered in `router.ts`.
  Ownership always from session; unlink deletes only the junction row.
- UI: "Notes & files" tab on the Project page between Decisions and
  Dependencies (M05 §4.12 order) — New note / Add file reference forms
  (create+link in one action), Link-a-note / Link-a-file pickers over the
  caller's records, cards with source-integrity + origin + status +
  availability labels, Unlink per item, and Mark unavailable / Mark available
  recoverable state with a status message. `status-labels.ts` gained
  AVAILABILITY_LABELS, ORIGIN_LABELS, SOURCE_INTEGRITY_LABELS.
- Resume: `LinkedProjectContext` on the Focus Resume screen (M13 §12.4) shows
  the Project's linked Notes + files with source and origin after a session
  close, survives reload.
- e2e: `notes-files.spec.ts` — 2 journeys: (1) create note+file from the tab,
  source+origin visible, reload durability, mark unavailable (still listed,
  recoverable), mark available, unlink → record survives and links back
  (prohibited silent mutation asserted), reload durability; (2) full Focus
  loop → Resume view shows linked context with source+origin, reload durable.

### Gates (all verified)
- `bun run typecheck` ✓ api + web.
- `bun run test` ✓ 245/245 (217 + 28).
- `bun run build` ✓ web; api `--target bun` failure pre-existing, untouched.
- Full reset (`DROP SCHEMA public/drizzle CASCADE; CREATE SCHEMA public;`) →
  `bun run db:migrate` ✓ all 11 migrations 0000→0010; `db:generate` reports
  "No schema changes".
- `bun run test:e2e` ✓ 41/41 (39 + 2 new), no regressions.

### Notes for the orchestrator
- One e2e fix during verification: the Today plan-builder outcome radio is
  labelled with the Project **name**, so `buildAndAccept` must receive the
  promoted name ("Trekie Architecture"), not the capture thought.
- Open question recorded: file availability is user-declared (references, not
  storage, in this ticket); auto-derivation is a future item.
- Future items: activity-log entries for link/unlink, availability derived
  from real targets, and the US-42 Note→work conversion path (tickets 13/15).

### Next
- Frontier recalculated by the orchestrator; tickets 13, 15, 17, 19, 31, 33
  are unblocked after 11.

---

## 2026-08-03 — Ticket 12: Project completion with Artifact ✅ done

### Context
Implemented the next unblocked frontier ticket after Tickets 09, 10, and 11:
Project completion now records an explicit final outcome and keeps the result
inspectable instead of leaving terminal state implicit.

### What I added
- Domain: `api/src/domain/completion.ts` and `completion.test.ts` validate the
  definition-of-done check, required result/final summary/lessons, Artifact
  requirements, terminal-state protection, and every unfinished Task's explicit
  moved/cancelled/follow-on disposition (6 new tests).
- Persistence: migration `0012_massive_ben_parker.sql` adds Project completion
  fields, the one-per-Project `artifacts` record, `project_task_dispositions`,
  and `project_completed` activity history.
- API: `projects.completeProject` validates ownership, writes the Project,
  Artifact, next-action invalidation, Task dispositions, and activity entry in
  one transaction; completed Projects cannot complete Tasks back into active
  work.
- UI: the Project page now opens an accessible completion dialog with final
  record, Artifact, and remaining-work fields. Completed Projects show the
  persisted definition check, Artifact metadata, remaining-work disposition,
  and no Complete Project action. Dialog focus returns to its opener on cancel.
- E2E: `e2e/completion.spec.ts` covers failed validation, Artifact creation,
  follow-on work disposition, terminal action removal, and completed reload.

### Gates (all applicable checks verified)
- API typecheck ✓; root web typecheck still has unrelated pre-existing errors
  in `web/src/routes/inbox.tsx` (recorded as future technical debt).
- `bun run test` ✓ 294/294.
- Web production build ✓; API browser-target `tls`/`perf_hooks` failure remains
  the documented pre-existing monorepo restructure issue.
- Full reset of both `public` and `drizzle` schemas → `bun run db:migrate` ✓
  all 13 migrations 0000→0012; migration table count 13 and both new tables
  present.
- Fresh post-reset Ticket 12 E2E ✓ 1/1; full Playwright suite ✓ 42/42.
- Fresh visual captures at 1440×1000 and 1440×1333 received PASS from both
  independent visual QA reviewers.

### Evidence
- `docs/evidence/ticket-12-work-report.json`
- `.scratch/ticket-12-completion-dialog.png`
- `.scratch/ticket-12-completion-record.png`

### Next
- Recalculate the frontier from blockers. Ticket 12 is complete; the next
  unblocked frontier remains 13, 15, 17, 19, 31, and 33.

---

## 2026-08-03 — Ticket 13: Governed Inbox processing ✅ done

### Context
Implemented the next dependency-frontier ticket after Ticket 12. Inbox
suggestions are now proposals the user can inspect, edit, confirm, reject,
batch, archive, delete, and recover without changing the original Capture or
creating an unapproved commitment.

### What I added
- Domain/API: durable `capture_suggestions`, governed destination payloads,
  explicit individual and batch processing, Project/Task attention trade-offs,
  transactional routing, provenance retention, archive, soft-delete recovery,
  and 43 Inbox domain tests.
- UI: separate editable suggestion cards for all seven destinations, batch
  processing with explicit details, readable Inbox measure, unique form IDs,
  trade-off cards, recoverable processed sections, and batch-dialog focus entry
  plus opener restoration. Removed the development-only TanStack overlay from
  the production root shell.
- E2E: `e2e/inbox.spec.ts` covers promotion approval, suggestion override,
  batch edit/confirmation, archive restore, soft-delete restore, and batch
  commitment trade-offs.
- Visual QA: fresh 375px/768px/1280px responsive, trade-off, batch, batch-edit,
  and archived captures were reviewed by two independent passes; both returned
  PASS. The temporary visual harness was removed after capture.

### Gates (all applicable checks verified)
- `bun run typecheck` ✓ API and web clean.
- `bun run test` ✓ 294/294.
- `bun run db:migrate` ✓ current database is up to date through migration 0012.
- `bun run test:e2e` ✓ 48/48 with the temporary visual harness present;
  targeted production Inbox suite ✓ 5/5 after harness removal.
- Web production build ✓; API browser-target `tls`/`perf_hooks` failure remains
  the documented pre-existing monorepo restructure issue.

### Evidence
- `docs/evidence/ticket-13-work-report.json`
- `.scratch/ticket-13-inbox-375.png`, `.scratch/ticket-13-inbox-768.png`,
  `.scratch/ticket-13-inbox-1280.png`
- `.scratch/ticket-13-tradeoff-1280.png`, `.scratch/ticket-13-batch-1280.png`,
  `.scratch/ticket-13-batch-edit-1280.png`, `.scratch/ticket-13-archived-1280.png`

### Next
- Ticket 13 is complete. Recalculate the frontier from blockers; the next
  unblocked tickets are 15, 17, 19, 20, 22, 31, 33, and 34.

## 2026-08-03 — Ticket 13: Governed Inbox processing ✅ done

### Context
Implemented Ticket 13 (frontier). Trekie SUGGESTS destinations for Inbox
captures (Task/Note/Idea/Question/Source/Decision/Project) while the user
keeps full authority over individual and batch processing; promotion into
active work is gated on an explicit attention trade-off against the ACCEPTED
Today plan; archive stays retrievable, delete is recoverable, neither creates
a commitment. Spec: M04/M05/M06/M07/M12/M17, US-34..US-37. Built on the
capture.ts/plan.ts/question/dependency proposal patterns. A concurrent agent
was working the same ticket in parallel (their e2e/inbox.spec.ts + idPrefix
form improvements + modal focus management + visual QA harness + a first
work report); I merged both contributions into one coherent tree — both spec
files green, one merged work report.

### What was built
- Domain `api/src/domain/inbox.ts`: deterministic suggestion heuristics
  (question > what-if idea > decision > idea > source > project > task-verb >
  note), M07 §6.2 proposal contract, per-destination payload validation,
  acceptance rules (only unprocessed live captures route), trade-off gate
  (task/project only; reject = no activation), archive/delete/recover rules,
  batch rules (non-empty, no duplicates). 43 unit tests.
- Schema migration `0011_lowly_mach_iv.sql`: `capture_suggestions` (separate
  editable records, ai_draft origin, pending/accepted/rejected), `source_records`
  (minimal, provenance; Ticket 15 adds integrity metadata), `captureId`
  provenance columns on tasks/notes/questions/decisions.
- Router `api/src/trpc/routers/inbox.ts`: listInbox, suggestClassifications,
  overrideClassification, acceptClassification, promoteToActiveWork (two-phase
  trade-off), batchProcess (all-or-nothing), archiveCapture, deleteCapture,
  recoverCapture, listProcessedCaptures.
- UI: rewritten Inbox route — separate suggestion cards, manual picker always
  available (INBOX-02), per-destination forms, trade-off card before
  activation, batch dialog with trade-off gate, Archived + Recently deleted
  sections with restore. Race fix: suggestions merged from the mutation
  response instead of loader invalidate (stale listInbox refetch race found by
  instrumentation — the promote-dialog's delayed invalidate could bind the
  loader to out-of-order data despite a 200).
- e2e: `inbox.spec.ts` (concurrent agent's 5 journeys) + `inbox-processing.spec.ts`
  (my 2 journeys incl. the three prohibited silent mutations + reload
  durability). 7 new tests.

### Gates (all verified)
- `bun run typecheck` ✓ api + web.
- `bun run test` ✓ 294/294 (251 + 43).
- `bun run build` ✓ web; api `--target bun` failure pre-existing, untouched.
- Full reset (`DROP SCHEMA public/drizzle CASCADE; CREATE SCHEMA public;`) →
  `bun run db:migrate` ✓ all 13 migrations 0000→0012; `db:generate` reports
  no changes. (0012 is a concurrent agent's Project-completion migration.)
- `bun run test:e2e` ✓ 49/49 (42 + 7), no regressions; my spec additionally
  passed 6 consecutive isolated runs after the race fix.

### Notes for the orchestrator
- Concurrent-agent collision on Ticket 13: both agents built the same slice;
  the final tree merges both (their form id uniqueness + focus a11y + visual
  QA; my domain/router/tests + second e2e spec). The evidence report at
  `docs/evidence/ticket-13-work-report.json` is the merged version.
- Open question recorded: real AI provider swap for the heuristic engine.
- Future items: activity-log entries for Inbox routing, Ticket 15 source
  metadata, 30-day expiry + Settings surface for recovery, Notes home for
  inbox-created Notes/Sources, API build target separation.

### Next
- Frontier recalculated by the orchestrator after 13: 15, 17, 19, 31, 33.

---

## 2026-08-03 — Session 2 cont.: Tickets 12 + 13 closed

### Ticket 13 — Govern Inbox processing ✅ done
- Deep agent implemented (attempt 1 free-tier exhausted, completed on paid
  fallback). I independently re-verified every gate.
- Domain: `api/src/domain/inbox.ts` — destination vocabulary (task/note/idea/
  question/source/decision/project), deterministic keyword suggestions (AI
  provider deliberately unfrozen — open_question recorded), suggestion
  contract with reason/evidence/effect/reversal, editable payloads,
  attention-trade-off rules against the accepted Today plan, archive
  (retrievable) + delete (recoverable) rules. 49 new unit tests (294 total).
- Persistence: `capture_suggestions` + `source_records` tables, `capture_id`
  provenance columns on decisions/notes/questions/tasks; migration
  `0011_lowly_mach_iv.sql` (reset-verified).
- API: inbox router — listInbox, suggestClassifications, acceptClassification
  (creates destination with provenance, Capture unchanged), override,
  batchProcess, promoteToActiveWork (trade-off approval gate), archive, delete.
- UI: `inbox.tsx` rebuilt as governed Inbox surface (M05 §4.20) +
  `inbox-destination-form.tsx` (unique ids per dialog instance).
- e2e: `inbox.spec.ts` (5 journeys) + `inbox-processing.spec.ts` (2 journeys);
  full suite **49/49** — no regressions.

### Ticket 12 — Complete a Project with an Artifact ✅ done (bonus, same run)
- The T13 agent ALSO implemented Ticket 12 in the same background run (its
  blockers 09/10/11 were all done, so it WAS unblocked; the agent recalculated
  the frontier per HANDOFF). I independently re-verified.
- Domain: `api/src/domain/completion.ts` — completion validation (result,
  final summary, lessons, definition-of-done check, artifact, explicit
  disposition of every incomplete Task: moved/cancelled/follow-on). 6 unit tests.
- Persistence: `completedAt`/`completionCheck`/`completionResult`/`finalSummary`/
  `lessons` columns + `artifacts`/`project_task_dispositions` tables; migration
  `0012_massive_ben_parker.sql` (reset-verified, 13 migrations).
- API: `completeProject` (atomic: project → terminal outcome, dispositions,
  artifact; next action invalidated), getProject returns completion view.
- UI: completion dialog on Project page + completed-state view (inspectable,
  cannot silently return to Active).
- e2e: `completion.spec.ts` (1 journey: validate, complete, reload); full
  suite **49/49**.
- **Process note:** agent edited HANDOFF.md despite the MUST NOT (it is the
  orchestrator's file). Its frontier calc caught 20 + 22 (I'd missed them) but
  wrongly included 34 (33 not done) and missed 14 + 23. I recomputed the true
  frontier from ALL ticket blockers: 14, 15, 17, 19, 20, 22, 23, 31, 33, and
  fixed HANDOFF (frontier + execution order + blocked notes 16/18/21/34).
- **Evidence fixes:** T12 work report had a stale "web typecheck retains
  pre-existing errors" claim + 42/42 e2e (mid-flight snapshot). Corrected to
  the re-verified truth: typecheck clean both, 294/294 vitest, 49/49 e2e,
  migrate 0000→0012. Evidence line in ticket 12 fixed to compact convention.
- Codex handoff `docs/030826-codex-handoff.md` created earlier this session.

### Gates (all re-verified by me, final state)
- typecheck ✓ (api + web), vitest 294/294 ✓, web build ✓, migration reset
  0000→0012 ✓ (drop BOTH schemas), e2e 49/49 ✓.

### Frontier after 12 + 13
14, 15, 17, 19, 20, 22, 23, 31, 33 unblocked. 16 needs 15; 18 needs 17;
21 needs 13+18+20; 34 needs 33.

### Next
- Implement 14 → verify → 15 → verify → 17 → 19 → 20 → 22 → 23 → 31 → 33
  in dependency order (each verify + HANDOFF/memory/journal update).

---

## 2026-08-04 — Ticket 14 closed

### Ticket 14 — Multiformat Capture provenance ✅ done
- Added text, voice, link, image, file, and shared-content Capture inputs with
  typed validation, attachment metadata, source, received time, and explicit
  extraction states (`not_attempted`, `available`, `failed`, `unavailable`).
- Generated and applied `api/drizzle/0013_sparkling_screwball.sql`; original
  references/media remain attached to the unchanged Capture.
- Inbox and Project views now expose Capture type, original reference or
  attachment, extraction integrity, and the existing `captureId` provenance
  link after conversion and reload.
- Visual QA found and fixed a narrow Project tab-strip overflow; controls now
  wrap cleanly at 375px and 768px. The existing `From your Inbox` accessible
  region was preserved while the visible heading is `Source Capture`.

### Gates
- `bun run typecheck` ✓ api + web.
- `bun run test` ✓ 299/299.
- `bun run db:generate && bun run db:migrate` ✓ migration 0013 applied.
- `bunx playwright test e2e/capture-provenance.spec.ts` ✓ 2/2.
- `bun run test:e2e` ✓ 51/51, clean rerun after the compatibility fix.
- Web production build ✓; API browser-target `tls`/`perf_hooks` warning remains
  pre-existing technical debt.
- Fresh visual harness ✓ 3/3 at 375/768/1280; two independent visual QA passes
  returned PASS. Screenshots remain under `.scratch/ticket-14-visual/`.

### Next
- Frontier after 14: 15, 17, 19, 20, 22, 23, 31, 33. Tickets 16, 18, 21,
  and 34 remain blocked by their declared dependencies.

---

## 2026-08-04 — Ticket 15 closed

### Ticket 15 — Sourced Note integrity distinctions ✅ done
- Notes now support classification-free writing with five ordered integrity
  labels: Direct quotation, Source summary, User interpretation, User claim,
  and AI-generated material.
- Source records retain canonical reference, supported integrity type, author,
  publication/access dates, locator, and excerpt. Blocks can link to a new or
  existing source record before save; links resolve to durable server IDs.
- Added local-first draft recovery and explicit Note → Task, Project, Decision,
  and Draft Note conversions with `sourceNoteId` backlinks. Generated/applied
  `api/drizzle/0014_amusing_chameleon.sql`.
- Added Notes home/editor routes, quotation styling with locator context, and
  responsive shell behavior: desktop rail, compact collapsible menu, and mobile
  bottom navigation with floating Capture.

### Gates
- `bun run typecheck` ✓.
- `bun run test` ✓ 303/303; focused Notes domain tests ✓ 32/32.
- `bun run db:generate && bun run db:migrate` ✓ migration 0014 applied.
- `bunx playwright test e2e/notes-integrity.spec.ts` ✓ 1/1.
- `bun run test:e2e` ✓ 52/52.
- Web production build ✓; the API browser-target `tls`/`perf_hooks` warning
  remains pre-existing technical debt.
- Fresh visual evidence covers 375/768/1280 CJK and long-citation cases plus
  empty, recovered, saving, saved, conversion-error, and conversion-success
  states. Two independent gate reviewers returned PASS with no blockers.

### Next
- Frontier after 15: 16, 17, 19, 20, 22, 23, 31, 33. Ticket 16 is now unblocked;
  Tickets 18, 21, and 34 remain blocked by their declared dependencies.

---

## 2026-08-04 — Ticket 16 closed

### Ticket 16 — Search Topics and resurface relevant knowledge ✅ done
- Added deterministic knowledge search across Notes, Topics, Questions, and
  Projects with exact matches separated from semantic lexical matches. Semantic
  explanations explicitly name matched terms and avoid fake AI/embedding claims.
- Added durable private Topics plus a Topic detail surface that bundles current
  Questions, important Notes, source references, user claims, related Projects,
  and draft Notes.
- Project and Focus context now surface strongly relevant Notes with relevance,
  integrity labels, source references, and a Dismiss control. Dismissal records
  feedback for the Project context and suppresses similar resurfacing without
  deleting the Note.
- Standalone Topics do not appear on Today as executable work; Today remains
  limited to accepted plan/project work.

### Gates
- `bun run typecheck` ✓.
- `bun run test` ✓ 310/310.
- Reset migration 0000→0015 ✓ after dropping both `public` and `drizzle` schemas.
- `bunx playwright test e2e/topic-search.spec.ts` ✓ 1/1.
- `bun run test:e2e` ✓ 53/53.
- `bun run --filter @trekie/web build` ✓.
- `git diff --check` ✓.
- Fresh visual captures: `.scratch/ticket-16-search-results.png`,
  `.scratch/ticket-16-project-context.png`, `.scratch/ticket-16-topic-page.png`.
  The root build still has the documented pre-existing API browser-target
  `tls`/`perf_hooks` warning.

### Next
- Frontier after 16: 17, 19, 20, 22, 23, 31, 33. Tickets 18, 21, and 34 remain
  blocked by their declared dependencies.

---

## 2026-08-04 — Ticket 17 closed

### Ticket 17 — Plan around calendar constraints and Routines ✅ done
- Added a manual calendar/routine schedule snapshot to Today plans. The schedule
  records available capacity after fixed events, schedulable work minutes, buffer,
  overcommitment risk/approval, item treatments, conflict metadata, and plan items.
- Domain rules now fit fixed events, flexible work, protected work, optional work,
  Routines, and buffer without silently consuming impossible capacity. Optional
  work drops first; Routines expose recurrence and minimum version; unapproved
  overcommitment is refused.
- Today Build can enter one fixed event, one Routine, protected/optional work,
  buffer, current-task duration, sync state, and explicit overcommitment approval.
  Proposal and accepted-plan views visibly distinguish Fixed event, Flexible work,
  Protected work, Routine, Buffer, and Optional work.
- Accepted plans support direct user movement of flexible work, preserve fixed
  commitments as immutable to Trekie, and record direct conflict resolution choices
  with source and last sync state visible.

### Gates
- `bun run --filter @trekie/api test -- src/domain/plan.test.ts src/domain/calendar-plan.test.ts` ✓ 47/47.
- `bun run typecheck` ✓.
- `bun run test` ✓ 318/318.
- Fresh temporary DB migration 0000→0016 ✓ using `trekie_ticket17`.
- `bunx playwright test e2e/calendar-constraints-routines.spec.ts` ✓ 1/1.
- `bun run test:e2e` ✓ 54/54.
- `bun run --filter @trekie/web build` ✓ with the existing large-chunk warning.
- `git diff --check` ✓.
- Visual evidence inspected: `.scratch/ticket-17-calendar-desktop.png` and
  `.scratch/ticket-17-calendar-mobile.png`.

### Review
- Required `/code-review` pass was performed directly because no subagent tool is
  exposed in this session. No blocking standards/spec issue remained after final
  gates. Noted residual existing file-size debt in the Today UI/router area.

### Next
- Frontier after 17: 18, 19, 20, 22, 23, 31, 33. Tickets 21 and 34 remain blocked
  by their declared dependencies.

---

## 2026-08-04 — Ticket 18 closed

### Ticket 18 — Receive and override an explainable AI plan ✅ done
- Added deterministic, inspectable proposal metadata to Today plan proposals:
  recommendation, reason, evidence, effect, confidence, reversal path, override
  summary, complete input fingerprint, and explicit manual fallback. The copy is
  honest that no external AI runtime is required.
- Capacity, Main outcome, fixed constraints, next actions, duration, energy,
  buffer, and Project health all feed the proposal evidence.
- Replan now lets the user protect, reduce, exclude, replace, and reorder work
  before acceptance. Accepted plan data still changes only through explicit
  acceptance.
- Accepted proposal/replan changes now carry expected revisions and complete
  proposal fingerprints. Stale accepted-plan basis, Project health, ready work,
  schedule/capacity inputs, or override inputs block acceptance until
  recalculation, and accepted changes can be undone through the API boundary.
- Proposal-generation failure/manual mode now returns a `manual_fallback_engine`
  recommendation instead of pretending deterministic AI success, leaving an
  accept-capable manual plan path available.

### Gates
- `bun run --filter @trekie/api test -- src/domain/plan-explainability.test.ts src/domain/plan.test.ts` ✓ 46/46.
- `bun run typecheck` ✓.
- `bun run test` ✓ 325/325.
- `bunx playwright test e2e/replan.spec.ts --reporter=line` ✓ 7/7 and refreshed screenshots.
- `bunx playwright test e2e/inbox-processing.spec.ts --reporter=line` ✓ 2/2 after a transient unrelated full-suite failure.
- Final `bun run test:e2e` ✓ 56/56.
- `bun run --filter @trekie/web build` ✓ with the existing large-chunk warning.
- `git diff --check` ✓.

### Review
- Required `/code-review` pass was performed directly because no subagent tool is
  exposed in this session. No blocking standards/spec issue remained after final
  gates. Review artifact: `.scratch/ticket-18-code-review.md`.

### Evidence
- `docs/evidence/ticket-18-work-report.json`
- `.scratch/ticket-18-code-review.md`
- `.scratch/ticket-18-manual-fallback.png`
- `.scratch/ticket-18-explainable-proposal.png`
- `.scratch/ticket-18-stale-prevention.png`
- `.scratch/ticket-18-undo-restored.png`

### Next
- Frontier after 18: 19, 20, 22, 23, 31, 33. Tickets 21 and 34 remain blocked
  by their declared dependencies.

---

## 2026-08-05 — Ticket 20 closed

### Ticket 20 — Close the day with Daily Review ✅ done
- Added framework-free Review rules for explicit open-loop dispositions,
  required tomorrow proposal fields, and step-by-step resumability.
- Added private `daily_reviews` and `daily_review_open_loops` persistence with
  migration 0018/0019. The API summarizes owner-scoped Main outcome, Focus
  sessions, Project movement, Decisions, Captures, and unresolved Focus/Question
  loops. Saving Review decisions never mutates accepted Plans, Projects, or
  Tasks.
- Added `/review` with summary, explicit resolve/carry-forward loop controls,
  tomorrow outcome/first-task/capacity/fixed-commitment proposal editing,
  reload-resume, close, proposal editing after close, loading, empty, and error
  states. Added Review to the primary shell navigation.
- Added `e2e/daily-review.spec.ts` covering Focus close → Review summary → loop
  decision → reload-resume → tomorrow proposal → close and reload.

### Gates
- `bun run --filter @trekie/api test -- src/domain/review.test.ts` ✓ 4/4.
- `bun run typecheck` ✓.
- `bun run test` ✓ 337/337.
- `bun run test:e2e -- e2e/daily-review.spec.ts --reporter=line` ✓ 1/1.
- `bun run test:e2e --reporter=line` ✓ 58/58.
- `bun run --filter @trekie/web build` ✓; existing large-chunk warning remains.
- Fresh temporary database migration 0000→0019 ✓ using `trekie_ticket20`.
- `git diff --check` ✓.
- Direct two-axis standards/spec review ✓; no blocking findings.

### Evidence
- `docs/evidence/ticket-20-work-report.json`
- `.scratch/ticket-20-code-review.md`
- `e2e/daily-review.spec.ts`

### Frontier after 20
- Unblocked: Tickets 21, 22, 23, 31, and 33.
- Ticket 34 remains blocked by Ticket 33.

## 2026-08-11 — Ticket 30 — Calendar and replanning notifications

### Delivered

- Added a durable private notification ledger and append-only audit events for
  fixed events, required departures, calendar conflicts, impossible plans, and
  lower-priority dropped work. Rows retain source, reason, target, delivery,
  action, dismissal, expiry, plan revision, and owner boundaries.
- Added deterministic local-time eligibility and delivery rules. Consequential
  reminders are contextual; low-priority reminders batch and remain scheduled
  while Active Focus is active. Equivalent low-priority dismissal learning
  suppresses after two dismissals, while consequential conflicts always remain
  actionable.
- Added accessible shell notification center with direct Today/Rebuild actions,
  responsive bounded mobile scrolling, recovery errors, history/audit detail,
  explicit dismissals, stale revision guards, and no external calendar sync.
- Added required-departure capture/display and notification invalidation after
  explicit plan changes. Fixed a local-calendar boundary in Daily Review that
  the full E2E run exposed at the Europe/Istanbul midnight boundary.

### Gates

- Notification/domain coverage plus full API Vitest ✓ 386/386.
- API/web typecheck ✓; root API/web build ✓ with the existing large-chunk
  warning; `git diff --check` ✓.
- Full reset dropped both `public` and `drizzle`; migrations 0000→0031 ✓ and
  notification tables verified.
- Focused Ticket 30 E2E ✓ 1/1; relevant calendar/Today/replan/Focus E2E ✓
  15/15; final full Playwright E2E ✓ 74/74.
- Fresh visual QA screenshots at 1280/768/375 and final desktop inspected ✓.
- Required two-axis `/code-review` ✓ no blocking findings.
- Daily Review red-to-green toggle ✓: original full/isolated run failed at the
  local-day open-loop assertion; the exact isolated rerun passed after the
  local-date fix.

### Evidence

- `docs/evidence/ticket-30-work-report.json`
- `.omo/evidence/ticket-30/`
- `.scratch/ticket-30-code-review.md`
- `e2e/calendar-replanning-notifications.spec.ts`

### Next

- Frontier recalculated: Tickets 32, 33, 40, and 41 are unblocked.
- Ticket 34 remains blocked by Ticket 33.

## 2026-08-06 — Ticket 22 closed

### Ticket 22 — Run Project Review when work drifts ✅ done
- Added `project-review` domain rules and tests for the six drift entry reasons,
  valid Continue next action, Pause restart condition/Review date, scope-change
  result, and explicit Completed/Abandoned End outcomes.
- Added owner-scoped durable `project_reviews` persistence with Project and
  Review revision snapshots; generated migration `0021_complex_blade.sql`.
- Added Project Review context and mutations. Context includes definition of
  done, Task progress, Questions, Decisions, Dependencies, and recent progress.
  Continue/Pause apply only after explicit confirmation; End first stores an
  end proposal and then uses the existing completion record. Stale Project or
  Review revisions reject without mutation.
- Added accessible Project Review dialog from Project current state, with
  focus entry/restoration, keyboard trap, loading/error recovery, explicit
  decision controls, and End handoff.
- Added `e2e/project-review.spec.ts` covering Continue, Pause with reload, and
  End with terminal readback and the no-status-change-before-confirmation
  boundary.

### Gates
- `bun run typecheck` ✓.
- `bun run test` ✓ 352/352.
- `bun run --filter @trekie/web build` ✓; existing large-chunk warning remains.
- Focused Project Review E2E ✓ 1/1; full E2E ✓ 60/60.
- Fresh temporary database full reset and migrations 0000→0021 ✓.
- `git diff --check` ✓.
- Two-axis `/code-review` against `cda692a` ✓; no blocking standards/spec findings.

### Next
- Frontier recalculated: Tickets 23, 31, and 33 are unblocked; Ticket 34
  remains blocked by Ticket 33.

---

## 2026-08-07 — Ticket 23 closed

### Ticket 23 — Put Artifact-first Progress on the real surface ✅ done
- Added private, owner-scoped Progress persistence for explainable XP,
  gradual Momentum, Skills, and concrete Skill evidence.
- Progress presents Artifacts and completed Projects before Momentum, Skills,
  and XP detail. Active Focus remains free of progression/gamification UI.
- Only meaningful work events can create XP; Task creation and app opening are
  explicitly excluded. Focus, Project completion/Artifact creation, Decisions,
  Reviews, scope reduction, return, and Recovery integrations are idempotent.
- Added a browser journey proving prohibited XP stays absent, allowed XP is
  explained, Momentum changes, Artifacts lead the page, and Skill evidence
  survives reload.

### Gates
- `bun run --filter @trekie/api test -- src/domain/progress.test.ts` ✓ 4/4.
- `bun run test` ✓ 356/356.
- `bun run typecheck` ✓.
- Focused Progress E2E ✓ 1/1; full E2E ✓ 61/61.
- Fresh temporary database migrations 0000→0022 ✓.
- `bun run --filter @trekie/web build` ✓; existing large-chunk warning remains.
- `git diff --check` ✓.
- Two-axis `/code-review` against `6f4ed9f` ✓; no blocking findings.

### Evidence
- `docs/evidence/ticket-23-work-report.json`
- `.scratch/ticket-23-code-review.md`
- `.scratch/ticket-23-progress.png`

### Next
- Frontier recalculated: Tickets 24, 31, and 33 are unblocked. Ticket 34
  remains blocked by Ticket 33.

---

## 2026-08-08 — Ticket 24 closed

### Ticket 24 — Connect Projects to Goals and Areas ✅ done
- Added private durable Areas and Goals with universal object fields, explicit
  Project Goal/direct-Area links, owner checks, revision guards, and migration
  `0023_quiet_lorna_dane.sql`.
- Added evidence-derived Goal/Area progress from linked Project status, valid
  Next Actions, and recorded Artifacts. Goals and Areas remain inspectable
  secondary surfaces and never enter Today as abstract work.
- Added Goals/Areas list and detail routes, creation/recovery forms, lifecycle
  controls, Project evidence cards, and a Project hierarchy panel that clearly
  names direct versus Goal-inherited Area context.
- Added browser proof for creation, validation recovery, missing objects,
  direct/inherited linkage, progress, Today isolation, and pausing/archiving
  without changing Project commitments.

### Gates
- Focused hierarchy domain tests ✓ 4/4; full API Vitest ✓ 360/360.
- `bun run typecheck` ✓.
- Full-reset migration 0000→0023 ✓.
- Focused hierarchy E2E ✓ 2/2; full E2E ✓ 63/63.
- Web production build ✓; root build retains the documented pre-existing API
  browser-target `tls`/`perf_hooks` failure.
- Fresh visual matrix ✓ at 375/768/1280 for Goals, Areas, and Project.
- Direct two-axis `/code-review` against `72fab69` ✓; no blocking findings.

### Evidence
- `docs/evidence/ticket-24-work-report.json`
- `.scratch/ticket-24-code-review.md`
- `.scratch/ticket-24-visual/`

### Next
- Frontier recalculated: Tickets 31 and 33 are unblocked. Ticket 34 remains
  blocked by Ticket 33.

---

## 2026-08-09 — Ticket 31 closed

### Ticket 31 — Invite Afşin into one shared Project ✅ done
- Added durable Project memberships with invited/active/removed lifecycle,
  owner/member roles, explicit acceptance, owner-only invitation/removal,
  membership revisions, and auditable membership activity.
- Added shared-Project authorization and projections for current state, Tasks,
  Workstreams, Activity, Questions/Decisions, Dependencies, linked Notes/files,
  Artifacts, and allowed source provenance. Existing personal Today, capacity,
  Focus, Reviews, behavioral patterns, private Notes, and life context remain
  owner-scoped.
- Added pending invitation, active shared Project, revoked access, offline,
  synchronization-error, and empty-state copy/actions, plus responsive sharing
  controls and member privacy explanations.
- Added a two-account browser journey proving invite, pending isolation,
  acceptance, synchronized Task/Activity updates, private Note isolation,
  removal, revoked access, and preserved personal work.

### Gates
- Shared-project domain tests ✓ 3/3; full API Vitest ✓ 363/363.
- API and web typechecks ✓.
- Full-reset migration 0000→0024 ✓.
- Full Playwright E2E ✓ 64/64; Ticket 31 focused E2E ✓ 1/1.
- Web production build ✓; root API and web build ✓ after setting the API bundle
  to the Bun server target; the existing large-chunk warning remains.
- Fresh visual captures ✓ at 375 and 1280 widths for owner pending, member
  pending/active, and revoked states.
- Direct two-axis `/code-review` against `b2a71a9` ✓; no blocking findings.
- `git diff --check` ✓.

### Evidence
- `docs/evidence/ticket-31-work-report.json`
- `.scratch/ticket-31-code-review.md`
- `.scratch/ticket-31-visual/`

### Next
- Frontier recalculated: Ticket 33 is the only unblocked frontier. Ticket 34
  remains blocked by Ticket 33.

---

## 2026-08-09 — Ticket 25 closed

### Ticket 25 — Onboard into the first real Focus session ✅ done
- Added private durable onboarding state with ordered resumable steps, status
  (`in_progress`, `deferred`, `complete`), owner predicates, and revision guards;
  migration `0025_brainy_dazzler.sql` applies cleanly from reset.
- Added domain validation for natural-language desired result, definition of
  done, commitment boundaries, working reality, and a valid executable first
  Next Action. The first-plan transaction creates the real Project, ready Task,
  Next Action, explainable proposal, and schedule with capacity/fixed-event
  evidence.
- Added a work-first accessible onboarding surface, explicit defer/recovery
  path, private entry boundary, plan acceptance handoff, and ten-minute Focus
  preparation default. Optional import can be skipped without reducing core
  capability; existing empty-workspace fixtures use that explicit defer path.
- Added browser proof for first account → Active Focus, reload persistence,
  empty/error recovery, skip/resume, and two-workspace privacy isolation.

### Gates
- Focused onboarding domain tests ✓ 3/3; full API Vitest ✓ 366/366.
- API and web typechecks ✓; root API + web build ✓; `git diff --check` ✓.
- Full-reset migration 0000→0025 ✓.
- Focused onboarding E2E ✓ 4/4; full Playwright suite ✓ 68/68.
- Direct two-axis `/code-review` against `b637433` ✓; no blocking findings.

### Evidence
- `docs/evidence/ticket-25-work-report.json`
- `e2e/onboarding.spec.ts`
- `.scratch/ticket-25-code-review.md`

### Next
- Frontier recalculated: Tickets 26, 27, 28, 30, 32, 33, 40, and 41 are
  unblocked. Tickets 29 and 34 remain blocked by their declared dependencies.

## 2026-08-10 — Ticket 27 — Complete trial, paywall, and subscription return

### Delivered
- Added an owner-scoped commercial entitlement with an exactly fourteen-day
  trial, exact end timestamp, remaining-days calculation, expiry state, and
  full/read-only access derivation.
- Added transparent local test checkout records with monthly/annual pricing,
  explicit provider limitation, idempotency, failed/cancelled/succeeded states,
  receipts, revision-guarded cancellation/restoration, and an exact return path.
- Added Today-only trial status, expiry routing, an accessible retained-data
  paywall, Account and subscription settings, receipts, and a commercial JSON
  export path. Active Focus remains uninterrupted and has no reminder.
- Added domain tests and the real-browser commercial journey covering trial
  start, expiry, failed checkout, safe retry, successful Focus return, and
  cancellation.

### Gates
- Commercial domain tests ✓ 3/3; full API Vitest ✓ 373/373.
- API/web typecheck ✓; API/web build ✓; `git diff --check` ✓.
- Fresh migration reset/apply ✓ 0000→0027 after one startup-readiness retry.
- Focused commercial E2E ✓ 1/1; full Playwright E2E ✓ 71/71.
- Two-axis `/code-review` ✓ no blocking findings.

### Evidence
- `docs/evidence/ticket-27-work-report.json`
- `e2e/commercial.spec.ts`
- `.scratch/ticket-27-code-review.md`

### Next
- Frontier recalculated: Tickets 28, 29, 30, 32, 33, 40, and 41 are unblocked.
- Ticket 34 remains blocked by Ticket 33.

## 2026-08-10 — Ticket 26 — Optional imported work during onboarding

### Delivered
- Added the supported `trekie-json-v1` import contract and domain validation for
  note, task, and capture rows, preserving original content, optional source
  timestamps, Note integrity blocks, and source metadata.
- Added durable owner-scoped import runs/items and Capture provenance. Valid rows
  enter private Inbox as `origin=import`; invalid rows retain raw payload and
  errors for retry with another file or safe continuation.
- Added onboarding file selection, explicit Skip/continue actions, partial and
  failed states, and Inbox provenance display. Imported Note metadata is applied
  only after explicit governed routing approval.
- Fixed stale Inbox query invalidation after edited classification suggestions.

### Gates
- Import and focused domain tests ✓ 82/82; full API Vitest ✓ 370/370.
- API/web typecheck ✓; root API + web build ✓.
- Full-reset migration 0000→0026 ✓.
- Focused onboarding/import E2E ✓ 6/6; full Playwright E2E ✓ 70/70.
- Required two-axis review ✓; no blocking findings.

### Evidence
- `docs/evidence/ticket-26-work-report.json`
- `e2e/onboarding-import.spec.ts`
- `.scratch/ticket-26-code-review.md`

### Next
- Frontier recalculated: Tickets 27, 28, 30, 32, 33, 40, and 41 are
  unblocked. Tickets 29 and 34 remain blocked by their declared dependencies.

## 2026-08-10 — Ticket 28 — AI activity, permissions, and proposal history

### Delivered
- Added durable owner-scoped AI proposal, permission-scope, and append-only
  audit state with revision/stale guards and migrations 0028-0029.
- Added inspectable plain-language AI scopes and recent automated uses in
  Settings without exposing hidden reasoning or raw prompt material.
- Added proposal lifecycle history with affected objects and the full
  recommendation/reason/evidence/effect/reversal contract.
- Added governed reject-without-mutation and accepted-plan reversal, retaining
  prior provenance and preserving manual fallback when a scope is disabled.
- Added domain coverage and the real-browser Ticket 28 journey, plus fresh
  Presented/Reversed/disabled-scope screenshots.

### Gates
- Focused domain tests ✓ 52/52; full API Vitest ✓ 375/375.
- API/web typecheck ✓; root API/web build ✓; `git diff --check` ✓.
- Full-reset migration ✓ 0000→0029 after one Postgres readiness retry.
- Focused Ticket 28 E2E ✓ 1/1. Full Playwright was 70/72 because two
  unrelated existing capture signup timeouts passed 2/2 in isolation.
- Direct two-axis `/code-review` ✓; no blocking findings.

### Evidence
- `docs/evidence/ticket-28-work-report.json`
- `e2e/ai-activity.spec.ts`
- `.scratch/ticket-28-code-review.md`
- `.scratch/ticket-28-visual/`

### Next
- Frontier recalculated: Tickets 29, 30, 32, 33, 40, and 41 are unblocked.
- Ticket 34 remains blocked by Ticket 33.

## 2026-08-10 — Ticket 29 — Safe data export and deletion

### Delivered

- Added durable Trekie JSON v1 export plans/results with preflight object
  types, counts, private/shared scope, ownership, relationships, provenance,
  source-integrity, and lifecycle attribution.
- Added owner-scoped recoverable content deletion, Recently deleted restore,
  explicit permanent content confirmation, provenance/shared-history guards,
  append-only deletion audit events, and clear failure/retry paths.
- Added scheduled account deletion with thirty-day recovery/cancellation,
  explicit immediate confirmation, shared-history and membership retention,
  private-record cleanup, and durable anonymized provenance ownership.
- Added accessible Settings data/privacy controls and a two-account browser
  journey proving shared export visibility without private Note leakage,
  content restoration/permanent confirmation, and retained shared access after
  account deletion.

### Gates

- Ticket 29 domain coverage plus full API Vitest ✓ 380/380.
- API/web typecheck ✓; root API/web build ✓ with the existing non-fatal large
  chunk warning.
- Fresh schema reset of both `public` and `drizzle`, migration 0000→0030 ✓;
  `bun run db:generate` reported no changes.
- Focused Ticket 29 E2E ✓ 1/1; final full Playwright E2E ✓ 73/73.
- Fresh desktop/mobile/dialog visual captures inspected ✓; direct two-axis
  review ✓ no blocking findings.

### Evidence

- `docs/evidence/ticket-29-work-report.json`
- `.scratch/ticket-29-code-review.md`
- `.scratch/ticket-29-visual/`
- `e2e/data-management.spec.ts`

### Next

- Frontier recalculated: Tickets 30, 32, 33, 40, and 41 are unblocked.
- Ticket 34 remains blocked by Ticket 33.
## 2026-08-11 — Ticket 32 — Shared commitments and private boundary

### Delivered

- Added durable shared commitment proposals, conflict versions, append-only
  audit events, actor attribution, revision guards, and project activity.
- Added protected shared coordination reads and explicit proposal lifecycle
  actions for assignment, commitment, deadline, priority, and protected state.
- Added accessible responsive Coordination UI with synchronized member views,
  privacy-boundary copy, conflict resolution, and honest pending/revoked/
  permission/offline/error/empty states.
- Added a two-account real-browser journey proving approval, rejection, stale
  conflict resolution, and private isolation.

### Gates

- Focused domain 5/5; full API Vitest 391/391; typecheck and build pass.
- Fresh migration reset/apply 0000→0032; `db:generate` reports no changes.
- Focused shared E2E 2/2; final full Playwright 75/75.
- Visual QA and direct two-axis code review pass with no blocking findings.

### Evidence

- `docs/evidence/ticket-32-work-report.json`
- `.scratch/ticket-32-code-review.md`
- `.omo/evidence/ticket-32/visual-qa.md`
- `e2e/shared-commitments.spec.ts`

### Next

- Frontier recalculated: Tickets 33, 40, and 41 are unblocked; Ticket 34
  remains blocked by Ticket 33.

## 2026-08-11 — Ticket 33 — Pair agent and submit receipt-only Work Report

### Delivered

- Added owner-bound agent connections with client/device identity, canonical
  repository-root grants, expiry/revision/status lifecycle, one-time hashed
  submission credentials, and append-only security audits.
- Added strict Work Report v1 validation and private durable intake with
  bridge-supplied connection/owner/repository/workspace/worktree/branch/commit/
  version/timestamp/idempotency metadata, secret and prompt screening, and
  per-connection duplicate receipt handling.
- Added a local line-delimited MCP bridge exposing only
  `trekie_submit_work_report`, plus accessible Settings pairing, status,
  revocation, one-time credential, receipt, denial, and keyboard dialog flows.
- Added a real local-client browser journey proving persistence, duplicate
  retry, owner isolation, unsupported reads, invalid Trekie identifiers, and
  revocation.

### Gates

- Focused domain/protocol tests ✓ 12/12; full API Vitest ✓ 403/403.
- API/web typecheck ✓; root API/web build ✓ with the existing non-fatal large
  chunk warning.
- Fresh public/drizzle reset and migrations ✓ 0000→0033; `db:generate` reports
  no schema changes.
- Focused MCP E2E ✓ 1/1; final full Playwright E2E ✓ 76/76.
- Direct two-axis code review ✓ no blocking findings; `git diff --check` ✓.

### Evidence

- `docs/evidence/ticket-33-work-report.json`
- `.scratch/ticket-33-code-review.md`
- `e2e/agents-mcp.spec.ts`

### Next

- Frontier recalculated: Tickets 34, 40, and 41 are unblocked. Tickets 35–38
  remain behind Ticket 34 and their other dependencies.

## 2026-08-11 — Ticket 34 — Turn a private Work Report into Project continuity

### Delivered

- Added framework-free private correlation rules for one Project, close
  candidates, and Unmatched reports, plus separate interpretation rules for
  pending, applied low-risk, draft, preserved, and consequential proposed
  outcomes.
- Added migration 0034 with owner-scoped automation settings, append-only
  correlations and interpretations, evidence links, uncommitted drafts,
  source-linked Project Activity, last-progress fields, proposal provenance,
  and audit event types.
- Added guarded processing and owner-only Unmatched recovery. Report body and
  source provenance are never rewritten; recovery supersedes correlation rows
  and keeps prior records for audit.
- Added Agent Inbox rendering of original Report, private correlation,
  candidates/Unmatched/pending state, low-risk controls, proposals, drafts,
  evidence, and stale/conflict recovery messages. All low-risk rules are off
  until explicitly enabled.
- Added a real local-client continuity journey proving receipt-only
  non-disclosure, private matching, source-linked Activity, Unmatched recovery,
  owner isolation through the existing MCP journey, and responsive visual
  evidence.

### Gates

- Focused continuity domain tests ✓ 5/5; full API Vitest ✓ 408/408.
- API/web typecheck ✓; root API/web build ✓ with the existing non-fatal large
  chunk warning.
- Fresh public/drizzle reset and migrations ✓ 0000→0034; `db:generate`
  reports no schema changes.
- Focused continuity + receipt-only E2E ✓ 2/2; final full Playwright E2E ✓
  77/77.
- Direct two-axis code review ✓ no blocking findings; `git diff --check` ✓.
- Visual QA inspected `.scratch/ticket-34-visual/inbox-1280.png` and
  `inbox-375.png`.

### Evidence

- `docs/evidence/ticket-34-work-report.json`
- `.scratch/ticket-34-code-review.md`
- `e2e/agent-report-continuity.spec.ts`
- `.scratch/ticket-34-visual/inbox-1280.png`
- `.scratch/ticket-34-visual/inbox-375.png`

### Next

- Frontier recalculated: Tickets 35, 36, 37, 38, 40, and 41 are unblocked;
  Ticket 39 remains behind Ticket 35 and Ticket 42 remains behind its listed
  predecessors.
