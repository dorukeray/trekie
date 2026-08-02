# Screen specifications

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 4. Screen specifications

Every screen below defines its purpose, entry context, visual order, primary action, secondary actions, behavior, and exit. “Primary action” means the single visually dominant action; secondary actions are quieter and must not compete.

#### 4.1 Shared application shell

**Purpose:** maintain orientation without turning navigation into the product.

**Desktop layout**

- A 232 px left rail contains the five primary sections in order: Today, Projects, Focus, Notes, Review.
- Capture is a persistent high-availability control at the top of the rail, visually separate from navigation.
- Secondary sections live under a single **More** disclosure.
- Account, trial/subscription state, and Settings sit at the bottom.
- The content column has a maximum readable width of 1,120 px and is centered within the remaining viewport.
- A compact utility row contains Search, command palette hint, contextual AI availability, notifications, and current-task return.
- No right sidebar is permanent. Context panels open on demand and use no more than 360 px on desktop.

**Mobile layout**

- A bottom bar contains Today, Projects, Focus, Notes, and Review.
- Capture is a prominent floating control that does not obscure the primary action.
- Search, Settings, secondary sections, and notifications live in the top action menu.
- Context panels become full-height sheets.
- Mobile preserves the same object state and action names as desktop; it does not introduce a separate product model.

**Behavior**

- The shell is hidden during Active Focus except for Pause, Capture, Blocked, and Finish controls.
- The current-task indicator appears when a session is prepared, active, paused, or awaiting close.
- Navigation away from unsaved consequential edits triggers a save/discard confirmation. Ordinary draft text autosaves.

#### 4.2 Today

**Purpose:** answer what matters now and make it startable.

**Entry contexts:** accepted day plan, first plan, unplanned day, stale plan, completed day, return after absence.

**Desktop visual order**

1. Date, capacity control, available Focus time, next fixed event, and planning freshness.
2. Main outcome with Project, why it matters, expected effort, and fit confidence.
3. Current task with definition of done, duration, work type, energy, and the **Start Focus** primary action.
4. Restrained day sequence of approximately five items.
5. Only decision-changing constraints.
6. Compact active-Project pulse.

**Mobile visual order**

1. Date and capacity.
2. Current task and **Start Focus**.
3. Main outcome context.
4. Next fixed event.
5. Collapsed remaining day sequence.
6. Constraints appear only when actionable.

**Primary action:** **Start Focus** when a current task exists; **Build today** when no accepted plan exists; **Close day** when all planned work is resolved.

**Secondary actions:** Change outcome, Reduce, Protect, Explain, Make smaller, Clarify, I’m blocked, Choose another, Rebuild my day.

**Behavior**

- Today never displays the complete backlog, full Project lists, goal trees, weekly analytics, or arbitrary widgets.
- Changing capacity creates a proposal; it does not silently rewrite the plan.
- Starting Focus carries the selected Task, Project current summary, related notes, intended output proposal, and first action into preparation.
- A stale plan shows a neutral banner with **Review changes**; fixed events and completed work remain visible.
- The day plan uses three item treatments: fixed, flexible, and optional. Flexibility is never encoded by color alone.

**Exit:** Focus preparation, replanning proposal, Task clarification, Project current state, Daily Review.

#### 4.3 Focus preparation

**Purpose:** convert a selected Task into a bounded, startable work session.

**Visual order**

1. Task and Project.
2. Editable intended output answering **What should exist at the end of this session?**
3. Definition of done and editable first action.
4. Duration choices: 10, 25, 50, 80, or custom; Trekie preselects one.
5. Relevant context: current Project summary, up to three Notes or Decisions, required files or links.
6. Optional supports: open materials, distraction blocking, body doubling, audio, hide timer.
7. **Begin {duration}** primary action.

**Behavior**

- Intended output and first action are required.
- If the selected Task is blocked, Begin is disabled and the blocker flow is offered.
- Missing optional integrations never block starting.
- Relevant context defaults collapsed when no item is necessary.
- The ten-minute start changes duration only; it does not weaken the output automatically.

**Exit:** Active Focus, Blocked, Today, Project current state.

#### 4.4 Active Focus

**Purpose:** sustain attention on one intended output.

**Visual order**

1. Intended output.
2. Current action.
3. Timer or elapsed time; timer may be hidden.
4. Minimal progress-note field.
5. Quiet controls: Capture, I’m blocked, Pause.
6. **Finish** primary action.

**Behavior**

- Backlog, other Projects, Goals, Reviews, analytics, notifications, and gamification are absent.
- Capture opens a minimal field and returns focus to the session after save.
- Progress notes autosave locally and synchronize opportunistically.
- Timer completion does not end the session automatically. It announces elapsed duration and offers Continue or Finish.
- Keyboard shortcuts must not fire while the user is entering text unless modified.
- Closing the application preserves an active-session return state.

**Exit:** Blocked, Paused, Session completion.

#### 4.5 Blocked

**Purpose:** diagnose the immediate obstacle and select one concrete intervention.

**Visual order**

1. Current intended output and preserved session context.
2. Prompt: **What is preventing progress?**
3. Options: Unclear, Too large, Missing information, Avoidance, Boredom, Perfectionism, Dependency, Other.
4. After selection, one recommended intervention with reason and expected effect.
5. **Use this intervention** primary action.

**Secondary actions:** Edit intervention, Choose another blocker, End session as blocked.

**Exact intervention defaults**

| Blocker | Default intervention | Bounded result |
|---|---|---|
| Unclear | State the unresolved decision and choose the smallest evidence needed | One decision question plus evaluation criteria |
| Too large | Reduce to the smallest independently valuable slice | A narrower session output |
| Missing information | Time-box research and define evidence count | Two credible sources or one answered question within 20 minutes |
| Avoidance | Write the feared or resisted consequence without editing | One private paragraph and a next action |
| Boredom | Run one 12-minute sprint | One concrete sub-result |
| Perfectionism | Produce an internal draft without editing | One rough complete pass |
| Dependency | Record the waiting item and select unblocked work | Dependency record plus alternative next action |
| Other | Describe the obstacle in one sentence | User-authored intervention or end as blocked |

**Behavior**

- AI generates only one intervention at a time.
- The user can edit the intervention before adopting it.
- Selecting Dependency may update the Task or Project only after confirmation.
- The session timer pauses while diagnosis is open and resumes when an intervention is accepted.
- **End session as blocked** always remains available.

**Exit:** Active Focus with revised action, Session completion with Blocked result.

#### 4.6 Paused Focus

**Purpose:** preserve the session during an intentional interruption.

**Visual order:** intended output, elapsed time, last note, pause reason (optional), **Resume Focus**, Finish session.

**Behavior**

- Pause is not a failure state and does not alter Task status automatically.
- A session paused for more than 24 hours becomes a Resume state; its data remains intact.
- Starting a different Focus session requires closing or intentionally shelving the paused session.

**Exit:** Active Focus, Session completion, Project resume.

#### 4.7 Session completion

**Purpose:** record truth and create continuity in under 30 seconds.

**Visual order**

1. Result choices: Completed, Meaningful progress, Blocked, Interrupted, Stopped intentionally.
2. AI-drafted Progress summary.
3. Important learning, shown only when meaningful.
4. Remaining issue, required unless Completed with no follow-up.
5. Next action, required for unfinished active Projects.
6. Restart summary.
7. Proposed Project and Task state changes.
8. **Save and close** primary action.

**Behavior**

- Choosing a result creates drafts but applies no Project mutation.
- Each draft field can be individually accepted, edited, or omitted when optional.
- Completed may complete the Task, not the Project, unless Project definition of done is also confirmed.
- Interrupted preserves the original intended output and suggests a restart action.
- Blocked requires blocker details or an explicit **Needs clarification** blocker reason.
- Closing with unsaved data stores a local recovery draft and warns before discard.

**Exit:** Project resume when unfinished, Project completion when the Project result is achieved, Today when no Project continuity remains.

#### 4.8 Project resume

**Purpose:** make the next start inexpensive.

**Visual order**

1. Project name and current status.
2. Previous session result.
3. What changed.
4. Latest Decision.
5. Remaining issue.
6. Suggested next action.
7. Relevant changed information since the previous session.
8. **Prepare next Focus** primary action.

**Secondary actions:** Edit next action, Review Project, Return to Today, Pause Project.

**Behavior**

- Resume content is assembled from accepted records, not raw chat logs.
- If the Project changed externally, changed information appears before the next action.
- If the proposed next action is blocked, the primary action becomes **Resolve blocker**.
- A user can resume without reading Activity.

**Exit:** Focus preparation, Replanned Today, Project Review, Project current state.

#### 4.9 Replanned Today

**Purpose:** show the smallest viable revision after reality changes.

**Visual order**

1. What changed.
2. Preserved Main outcome or proposed reduced outcome.
3. Before/after plan diff.
4. Reason, evidence, effect, reversal for each consequential change.
5. **Accept changes** primary action.

**Secondary actions:** Edit, Protect an item, Make lighter, Explain, Keep previous plan.

**Behavior**

- Fixed events cannot be dragged or displaced by AI.
- Work that moved or dropped is named; nothing disappears behind “optimized.”
- Acceptance creates one undoable Plan revision.
- Keeping the previous plan is allowed even when Trekie considers it unrealistic; risk is stated neutrally once.

**Exit:** Today with accepted revision or unchanged plan.

#### 4.10 Recovery Today

**Purpose:** preserve functioning and continuity during reduced capacity.

**Visual order:** essential work action, body-support action, environment action, closure action, next fixed event.

**Primary action:** Start the essential work action.

**Behavior:** no backlog count, overdue styling, optional routines, performance comparison, or long-term prompts. The user can remove categories without explanation. The screen returns to ordinary Today only through a new plan.

#### 4.11 Projects home

**Purpose:** choose which Project needs attention, not manage every Task.

**Visual order**

1. Primary active Project.
2. Needs attention: Blocked, At risk, or missing next action.
3. Remaining Active Projects.
4. Waiting and Paused groups.
5. Recent completions.

Each card shows desired result, health, deadline when real, next action, last meaningful progress, and a one-sentence health explanation.

**Primary action:** Open the primary active Project; **New Project** is prominent only in the page header, not the visual center.

**Behavior**

- Default sort: manual priority within health urgency.
- Health states are Moving, Needs attention, Blocked, At risk, Inactive.
- Health is derived but always explained.
- Planned Projects do not compete with Active Projects by default.

#### 4.12 Project current state

**Purpose:** act as the Project’s long-term memory and present execution center.

**Desktop layout**

- Main column: Current state, Next action, blocker, latest progress, latest Decision, last Focus session, restart summary.
- Secondary tab strip: Definition, Work, Questions, Decisions, Notes & files, Dependencies, Activity.
- Optional context panel opens only when a selected object needs detail.

**Mobile layout**

- Current state and next action remain first.
- Secondary sections become a single selector; only one section is expanded at a time.

**Primary action:** **Prepare Focus** for the current next action.

**Behavior**

- An Active Project with no valid next action displays a blocking state and cannot appear as Ready on Today.
- Status changes are explicit and logged.
- Summary edits use a plain editor; AI may propose a rewrite inline.
- Activity is append-only from the user’s perspective, with corrections recorded rather than history silently replaced.

#### 4.13 Project creation

**Purpose:** define a finite result and one executable next action without generating administrative bulk.

**Layout:** one question per step on mobile; a single restrained form with progressive disclosure on desktop.

**Fields in order:** result, definition of done, reason, Goal/Area, real deadline, unknowns, first action, status.

**Primary action:** **Create Project** after validation.

**Behavior**

- Name is derived from the desired result and remains editable.
- AI suggestions are drafts.
- Trekie proposes at most five tasks and three questions.
- Active status is unavailable until a valid next action exists.
- An active-Project limit warning names the trade-off but allows override.

#### 4.14 Project work

**Purpose:** maintain execution order without making a board the default model.

**Visual order:** In progress, Ready, Waiting, Blocked, Planned, Completed.

**Primary action:** Start the top Ready Task.

**Behavior**

- Ordered list is default.
- Board and timeline are secondary views.
- Task creation requires action and definition of done; duration, energy, work type, deadline, context, and dependencies may be filled progressively.
- Reordering does not change deadlines or Today plans silently.

#### 4.15 Open Question

**Purpose:** make uncertainty explicit and bound its resolution.

**Fields:** question, why it matters, current working answer, evidence, related Notes, decision deadline when real, status.

**Primary action:** **Resolve as Decision** when answered; otherwise **Plan research**.

**Behavior:** a resolved Question links to the resulting Decision. Research Tasks retain the question as their completion boundary.

#### 4.16 Decision

**Purpose:** preserve consequential judgment.

**Fields:** decision, context, alternatives, reasoning, evidence, assumptions, consequences, reversal conditions, date, Project, supporting Notes.

**Primary action:** **Record Decision**.

**Behavior:** AI may draft but cannot record a major Decision without approval. Reversal creates a new Decision linked to the previous one; it does not overwrite history.

#### 4.17 Dependency

**Purpose:** describe why work cannot proceed and what remains possible.

**Fields:** required item, type, owner/source, requested date, expected date, affected Tasks, follow-up date, alternative work, status.

**Primary action:** **Save dependency** or **Mark resolved**.

**Behavior:** resolution proposes unblocking affected Tasks but waits for confirmation if consequences are ambiguous.

#### 4.18 Project completion

**Purpose:** convert completed effort into a durable result and cleanly dispose of remaining work.

**Visual order:** definition-of-done check, result, Artifact, remaining work disposition, Decisions, lessons, retrospective, follow-on Projects.

**Primary action:** **Complete Project** or **Abandon Project**, selected explicitly.

**Behavior:** no unresolved Task disappears. Completion produces a final summary and Artifact link when applicable.

#### 4.19 Capture

**Purpose:** collect without forcing organization.

**Layout:** one autofocus text field, optional attachment/voice controls, **Save to Inbox**.

**Behavior**

- No required type, Project, date, or priority.
- Desktop shortcut and mobile system share entry are first-class.
- Capture closes immediately after local persistence; sync may finish in the background.
- AI classification never delays save.

#### 4.20 Inbox

**Purpose:** turn captures into reference, commitment, or deliberate deletion.

**Visual order:** oldest unprocessed item first, original content, source/time, suggestions, destination actions.

**Primary action:** the selected destination’s **Confirm** action.

**Behavior**

- Batch mode groups only similar low-risk actions.
- Promotion to active work shows a trade-off.
- Archive preserves content; Delete follows the global recovery policy.
- Inbox count is informational and never uses alarm styling.

#### 4.21 Notes home

**Purpose:** surface knowledge useful to current work and continue active thinking.

**Visual order:** Relevant to current work, Continue thinking, Recent, Resurfaced, Active Topics, Inbox, Drafts.

**Primary action:** Continue the most relevant active Note; **New Note** remains available in the header.

**Behavior:** no knowledge graph is the default. Relevance sections disappear when there is no strong content.

#### 4.22 Note editor

**Purpose:** preserve and develop thought with minimal ceremony.

**Visual order:** title, content, source integrity marker, related Projects/Topics, connected Notes, history.

**Primary action:** Continue writing; editors autosave, so conversion actions remain secondary.

**Behavior**

- Type is optional.
- Pasted URLs offer source metadata extraction without replacing original text.
- AI text is visibly attributed.
- Conversions preserve a backlink and source classification.

#### 4.23 Topic

**Purpose:** organize a long-running field of inquiry without becoming a Project.

**Visual order:** current questions, important Notes, sources, claims, related Projects, drafts, recent developments.

**Primary action:** Continue the highest-priority question or Note.

**Behavior:** Topics have no completion state and do not appear on Today unless represented by a Task or active Project.

#### 4.24 Search results

**Purpose:** retrieve known or semantically related content with provenance.

**Layout:** query, filters, exact matches, semantic matches, actions/content.

**Behavior:** exact and semantic results are labeled. Semantic matches explain relevance. Search never takes consequential action.

#### 4.25 Daily Review

**Purpose:** close the day and prepare the next start.

**Visual order:** Main outcome, Focus sessions, Project movement, Decisions, Captures, open loops, tomorrow proposal.

**Primary action:** **Close day**.

**Behavior:** approximately five minutes; questions appear only when they can change tomorrow. Closing records an editable review summary.

#### 4.26 Weekly Review

**Purpose:** govern commitments.

**Layout:** five sequential stages: Process, Understand, Decide, Plan, Improve.

**Primary action:** advance the current stage; final action is **Commit the week**.

**Behavior:** stages remember progress. The user may exit and resume. One operational experiment is required only if the user chooses to run one; Trekie does not fabricate an experiment.

#### 4.27 Project Review

**Purpose:** reassess a Project whose model is no longer reliable.

**Visual order:** desired result, what changed, central blocker, scope to remove, smallest valuable completion, Continue/Pause/End.

**Primary action:** selected disposition.

**Behavior:** Continue requires a valid next action. Pause requires a restart condition or review date. End requires Completed or Abandoned.

#### 4.28 Progress

**Purpose:** make meaningful work visible without turning activity into performance theater.

**Visual order:** Artifacts, completed Projects, Momentum, Skills, XP/level detail, personal records.

**Primary action:** open the latest Artifact or current Skill evidence.

**Behavior:** no public comparison, fragile streak, hours leaderboard, or essential-feature unlock.

#### 4.29 Calendar

**Purpose:** show fixed reality and place flexible work around it.

**Views:** day and week in V1.

**Behavior**

- Items visibly identify Fixed event, Flexible work, Routine, Buffer, or Optional block.
- Dragging flexible work creates a direct user-authored change.
- External calendar conflicts show source and last sync.
- Trekie never edits an external fixed event through ordinary replanning.
- A full calendar is labeled as risk, not achievement.

#### 4.30 Goals and Areas

**Goals purpose:** define desired outcomes and connect them to Projects.  
**Areas purpose:** group persistent responsibilities and reveal neglect during Review.

**Behavior:** neither surface competes with Today. A Goal without Projects or behavioral support is flagged during Review. Areas have no completion state.

#### 4.31 Agents & MCP

**Purpose:** connect local coding agents as submission-only sources of structured Work Reports.

**Entry:** Settings > Agents & MCP.

**Visual order**

1. Connected agents with owner, client, device, allowed repository roots, status, last successful report, and credential expiry.
2. **Connect coding agent** primary action.
3. Pending, expired, and revoked connections.
4. Recent Work Report receipts and denials.
5. Link to Agent audit history.

**Pairing flow**

1. Choose the owning Trekie member.
2. Name the client: Codex, Claude, OpenCode, or Other.
3. Select allowed repository or workspace roots.
4. Choose credential lifetime.
5. Review the submission-only contract.
6. Generate client-specific stdio configuration or localhost connection instructions.
7. Confirm the first test receipt.

**Behavior**

- Pairing grants only Work Report submission. It grants no Trekie read, search, resource, notification-subscription, or mutation capability.
- Repository roots are explicit; no wildcard filesystem grant is offered.
- Credentials are stored through the operating-system credential store and never displayed again after pairing.
- Revocation is immediate and preserves prior report provenance.
- A connection may be disabled without deleting its audit history.
- The screen exposes no permanent developer dashboard and remains secondary to ordinary work.

#### 4.32 Agent Inbox

**Purpose:** show what coding agents reported and what Trekie inferred without making users manually translate repository activity.

**Entry:** a contextual notification, Project Agent activity, or Settings > Agents & MCP.

**Visual order**

1. Attention items requiring human judgment.
2. Consequential proposals awaiting approval.
3. Newly correlated Reports and future items.
4. Unmatched Reports.
5. Applied low-risk interpretations.
6. Ignored and duplicate Reports behind a disclosure.

**Primary action:** review the highest-impact pending proposal or unmatched Report.

**Behavior**

- Every item identifies the submitting agent, owner, repository, branch or worktree, commit when available, timestamp, and report ID.
- Trekie shows the original immutable Report beside its interpretation.
- Agent-reported priority is labeled as evidence, never displayed as Trekie’s accepted priority.
- Unmatched Reports remain usable and may create a proposed Project; Trekie never asks the coding agent to inspect Trekie state.
- Approval, rejection, editing, and reversal follow the ordinary AI proposal contract.
- Shared Project members see only Reports and interpretations attached to Projects they can access.

#### 4.33 Settings, trust, and subscription

**Sections:** account, appearance/accessibility, notifications, planning defaults, AI permissions, Agents & MCP, integrations, data/export, privacy, subscription.

**Behavior**

- Permissions use plain-language scopes and show recent use.
- Export states included objects and format before start.
- Account deletion states delay/recovery policy and requires explicit confirmation.
- Subscription status shows trial days remaining, renewal amount/date, and cancellation without dark patterns.

