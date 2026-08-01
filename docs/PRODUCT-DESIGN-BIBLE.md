# Trekie Product Design Bible

**Status:** Design freeze candidate  
**Version:** 1.1  
**Date:** 2026-08-01  
**Authority:** This document converts the Trekie constitution into implementation-ready product decisions. If it conflicts with `CONSTITUTION.md`, the constitution governs product purpose and this document governs interaction design until the conflict is explicitly resolved.

## Frozen product constraints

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
- Every active Project requires a next action.
- Every Focus session ends with continuity.
- Today never shows the entire system.

## Decision policy

Every design question has exactly one status:

- **Decided:** implementation may rely on it.
- **Explicitly deferred:** valuable, but not required for the commercial V1 defined here.
- **Removed:** intentionally excluded because it weakens the core promise.
- **Requires user testing:** a bounded choice with a named hypothesis and success condition.

There are no unclassified “later” decisions.

## Problem Statement

Ambitious, self-directed knowledge workers can usually identify many worthwhile intentions, but existing tools do not reliably help them convert one important intention into finished work. Plans become unrealistic, ambiguous work is difficult to start, interruptions erase working context, notes detach from execution, and missed days create guilt instead of recovery. The user must repeatedly reconstruct what matters, where a Project was left, and what to do next.

Trekie already has a strong product constitution, but the constitution does not freeze the exact interaction model. Without a complete screen map, state model, flow contract, object model, AI permission boundary, responsive behavior, design system, commercial path, and observable acceptance criteria, implementation would become continuous product invention.

## Solution

Trekie will be an adaptive personal productivity system organized around one continuity loop:

> **Capture → Project → Today → Focus → Session close → Resume → Finish**

The default experience reduces the entire system to the next consequential decision or action. Today chooses the present. Focus makes the current action startable. Session close preserves continuity. Project stores long-term working memory. Capture is frictionless but does not create commitments silently. Planning is proposed and explained, never imposed. Recovery Mode rebuilds reality without shame.

This Bible defines the complete commercial V1 around three connected capabilities:

1. **Adaptive planning:** a realistic, explainable proposal grounded in priorities, time, capacity, constraints, and Project state.
2. **Assisted execution:** a startable outcome, bounded Focus, and one useful intervention when work becomes blocked.
3. **Persistent work continuity:** every unfinished session leaves an editable restart summary and valid next action.

## User Stories

1. As a self-directed knowledge worker, I want Today to show one Main outcome, so that I know what would make the day successful.
2. As a user with variable capacity, I want to declare my current capacity without explaining or defending it, so that the plan fits reality.
3. As a user with fixed commitments, I want Trekie to distinguish fixed events from flexible work, so that replanning never moves obligations it does not control.
4. As an overloaded user, I want the plan to reserve buffer instead of filling all available time, so that predictable uncertainty does not destroy the day.
5. As a user, I want every plan proposal to explain its trade-offs, so that I can judge rather than obey it.
6. As a user, I want to protect, reduce, exclude, or replace proposed work, so that I remain the authority over my commitments.
7. As a user, I want consequential changes to wait for approval, so that AI assistance remains trustworthy.
8. As a user, I want one clear current task on Today, so that the rest of the system does not compete for attention.
9. As a user struggling to begin, I want Trekie to turn an ambiguous task into a concrete session output, so that starting requires less interpretation.
10. As a user, I want Focus preparation to show the intended output, first action, duration, and required context, so that I can begin deliberately.
11. As a user, I want a ten-minute start option, so that high resistance does not require committing to a long session.
12. As a user, I want Active Focus to hide unrelated Projects, backlog, goals, analytics, and gamification, so that the current work has one visual center.
13. As a user, I want to capture interruptions without leaving Focus, so that ideas do not need to be acted on immediately.
14. As a blocked user, I want to state the kind of blocker in one action, so that Trekie can offer a specific intervention.
15. As a blocked user, I want one intervention rather than a list of generic advice, so that support does not become another decision burden.
16. As a user whose scope is unclear, I want the session to narrow to the unresolved decision, so that ambiguity becomes executable work.
17. As a user missing information, I want research to receive a time and evidence boundary, so that research does not become avoidance.
18. As a user facing a dependency, I want the dependency recorded and an unblocked alternative offered, so that the Project state remains honest.
19. As a user, I want to pause Focus without losing elapsed time or notes, so that interruptions do not destroy the session.
20. As a user, I want to finish a session as Completed, Meaningful progress, Blocked, Interrupted, or Stopped intentionally, so that the record reflects reality.
21. As a user, I want Trekie to draft the session summary and next action, so that closing takes less than 30 seconds.
22. As a user, I want to edit each proposed Project update before saving it, so that automation cannot rewrite my work history.
23. As a returning user, I want to see the previous result, remaining issue, latest decision, and next action together, so that I can resume in under 30 seconds.
24. As a user, I want the Resume screen to start the next Focus session directly, so that review does not become procrastination.
25. As a user, I want every active Project to have one valid next action, so that Projects cannot remain falsely active.
26. As a user, I want a Project without an executable next action to be marked Blocked for clarification, Waiting, or Paused, so that status describes reality.
27. As a user, I want the Project page to lead with current state instead of metadata, so that long-term memory serves present execution.
28. As a user, I want Project decisions to preserve alternatives, reasoning, assumptions, consequences, and reversal conditions, so that important judgment does not disappear.
29. As a user, I want open questions separated from tasks, so that uncertainty is not disguised as executable work.
30. As a user, I want dependencies to identify what is waiting, on whom or what, and what can proceed meanwhile, so that blockers are actionable.
31. As a user, I want Project completion to preserve the Artifact, lessons, remaining work, and final decision history, so that completion produces durable evidence.
32. As a returning user after a long absence, I want a restart summary instead of accumulated failure, so that I can rebuild from today.
33. As a user, I want Capture to accept text immediately without requiring classification, so that collecting an idea is cheaper than organizing it.
34. As a user, I want captured text to remain in Inbox until I approve its destination, so that capture does not silently create commitments.
35. As a user, I want Trekie to suggest whether a capture is a Task, Note, Idea, Question, Source, Decision, or Project, so that processing is faster without removing control.
36. As a user, I want a capture promoted to active work to show its attention trade-off, so that commitment remains expensive and visible.
37. As a user, I want to process Inbox items individually or in a batch, so that capture debt can be cleared efficiently.
38. As a user, I want Notes to appear when they materially help current work, so that knowledge supports execution instead of becoming a separate hobby.
39. As a researcher, I want direct quotations, source summaries, my interpretations, my claims, and AI material distinguished, so that source integrity survives synthesis.
40. As a user, I want every resurfaced Note to explain its relevance, so that weak semantic matches do not create noise.
41. As a user, I want weak contextual matches omitted, so that Trekie becomes quieter as it learns.
42. As a user, I want a Note to become a Task, Project, Decision, or draft without losing provenance, so that thought can become work.
43. As a user, I want Daily Review to close open loops and prepare tomorrow rather than display analytics, so that review creates decisions.
44. As a user, I want Weekly Review to govern active commitments, so that stale Projects do not accumulate indefinitely.
45. As a user, I want Project Review to trigger when scope, assumptions, deadlines, or next actions become unreliable, so that drift is confronted.
46. As a user, I want one operational experiment per week, so that improvement stays observable and manageable.
47. As a user, I want XP to reflect meaningful work and difficult starts, so that feedback supports the product promise.
48. As a user, I want Momentum to decline gradually rather than reset, so that disruption is information rather than punishment.
49. As a user, I want completed Artifacts to be the strongest progression view, so that my body of work matters more than app activity.
50. As a user, I want no gamification during Focus, so that execution is not interrupted.
51. As a new user, I want onboarding to begin real work within ten minutes, so that setup proves value before asking me to model my life.
52. As a new user, I want import to be optional, so that activation does not depend on migrating every tool.
53. As a trial user, I want the complete product for 14 days, so that I can judge the real continuity loop.
54. As a trial user, I want paywall messaging to describe saved cognitive effort and preserved continuity, so that price is connected to the outcome.
55. As a subscriber, I want one complete plan rather than confusing feature tiers, so that the product remains coherent.
56. As a student, I want to know that student pricing is deferred rather than silently unavailable, so that commercial policy is honest.
57. As a privacy-conscious user, I want my data private by default, exportable, and deletable, so that long-term continuity does not create lock-in without agency.
58. As a user, I want an inspectable history of AI proposals and accepted changes, so that automated assistance remains accountable.
59. As a user, I want to undo every accepted consequential AI change, so that experimentation is safe.
60. As a mobile user, I want to capture, inspect Today, start or continue Focus, close a session, and replan, so that the companion supports work away from desktop.
61. As a mobile user, I want complex Project architecture and Weekly Review simplified rather than compressed into dense layouts, so that mobile remains usable.
62. As a desktop user, I want more context visible without turning screens into widget grids, so that complex work remains inspectable.
63. As a keyboard user, I want all primary actions and navigation reachable without a pointer, so that execution stays fast.
64. As a screen-reader user, I want changes, timers, errors, and proposal consequences announced semantically, so that the system is operable without visual inference.
65. As a user with reduced motion preferences, I want transitions to preserve orientation without animation, so that the interface respects sensory needs.
66. As a user encountering a network failure, I want my edits and session-close data preserved locally until retry, so that continuity is not lost.
67. As a user seeing stale data, I want Trekie to say what is stale and let me refresh or continue safely, so that hidden inconsistency cannot rewrite my work.
68. As a user after a failed AI response, I want a manual path for every core action, so that the intelligence layer never becomes a single point of failure.
69. As a user, I want neutral language for missed work and impossible plans, so that the product never uses shame as an interaction mechanic.
70. As a product owner, I want every V1 feature to support choosing, starting, focusing, preserving context, finishing, learning, or sustaining the worker, so that scope remains coherent.
71. As a user working with local coding agents, I want each agent to submit a standard Work Report, so that Trekie can understand repository work without the agent learning Trekie’s internal state.
72. As a user, I want coding agents to report implementations, Decisions, changes, verification, blockers, and open Questions in one form, so that Project continuity is updated from consistent evidence.
73. As a user, I want coding agents to report future to-dos, expectations, risks, opportunities, technical debt, and investigations, so that work discovered during implementation is not lost.
74. As a user, I want every agent-reported future item to include importance, rationale, expected value, consequence if ignored, urgency, effort, and confidence, so that Trekie can evaluate it without treating the agent as the final authority.
75. As a user, I want Trekie rather than the coding agent to correlate a Work Report with Projects and Tasks, so that agents remain focused on their repository context.
76. As a user, I want agents to receive only a submission receipt, so that Trekie’s personal and shared state does not consume or influence the agent’s working context.
77. As a privacy-conscious user, I want the MCP integration to expose no readable Trekie Resources or search tools, so that personal life and shared Project data never leave Trekie through the agent interface.
78. As a user, I want each agent credential bound to a person, client, device, and allowed repository roots, so that reports have inspectable provenance.
79. As a user, I want repeated Work Reports to be idempotent, so that retries cannot duplicate Decisions, Activity, Tasks, or notifications.
80. As a user, I want Trekie AI to classify each Work Report and decide whether to attach, ignore, notify, draft, or propose an action, so that repository evidence becomes useful without direct agent control.
81. As a user, I want consequential interpretations of Work Reports to retain the existing approval contract, so that an agent cannot indirectly complete Tasks, change deadlines, or alter Project status.
82. As a user, I want revoking an agent connection to stop subsequent reports immediately without deleting its prior provenance, so that access control and history remain trustworthy.

## Implementation Decisions

### 1. Core mechanism and invariant chain

The canonical state progression is:

```text
Captured
  → Clarified
  → Attached to Project or explicitly left as reference
  → Selected for Today
  → Prepared for Focus
  → In Focus
  → Closed with a truthful result
  → Project continuity updated
  → Resumed or completed
  → Artifact or explicit termination
```

The invariant chain is:

1. Capture may exist without commitment.
2. Active commitment must belong to a Project or be an explicitly standalone Task.
3. Every active Project must have one valid next action.
4. Today may select only executable work.
5. Focus must begin with an intended output and first action.
6. Every ended Focus session must record a result.
7. Every unfinished Focus session must produce a remaining issue, next action, and restart summary.
8. A Project may complete only with a recorded result and disposition of unfinished work.

### 2. Complete screen map

#### Primary navigation

| Section | Screens | Primary purpose |
|---|---|---|
| Today | Today, Replanned Today, Recovery Today, Day complete | Reduce the system to a realistic present-day plan |
| Projects | Projects home, Project current state, Project create, Project work, Question, Decision, Dependency, Project complete, Project resume | Preserve and advance finite outcomes |
| Focus | Focus recommendation, Focus preparation, Active Focus, Blocked, Paused, Session completion, Resume | Begin, sustain, close, and resume work |
| Notes | Notes home, Note editor, Topic, Source, Search results | Connect knowledge to active work |
| Review | Daily Review, Weekly Review, Project Review, Review complete | Turn activity into commitment decisions |

#### Global utilities

| Utility | Surface | Behavior |
|---|---|---|
| Capture | Global modal/sheet | Opens over the current screen; accepts text immediately |
| Search | Global overlay | Searches actions and user content; never becomes primary navigation |
| Command palette | Global overlay | Executes navigation and explicit actions |
| Contextual AI action | Inline panel or anchored popover | Appears only from a relevant object or state |
| Current task | Compact persistent indicator outside Active Focus | Returns to preparation, active session, paused session, or resume |
| Notifications | Inbox and transient banner | Only transition, serious omission, or reflective prompts |

#### Secondary navigation

| Section | Entry point | V1 responsibility |
|---|---|---|
| Calendar | Today and secondary menu | Fixed/flexible work, daily/weekly planning, external sync |
| Goals | Project definition and secondary menu | Desired outcomes connected to Projects |
| Areas | Project/Goal metadata and secondary menu | Persistent responsibility context |
| Inbox | Capture indicator and secondary menu | Clarify and route unprocessed captures |
| Artifacts | Progress and Project completion | Durable body of work |
| Progress | Review and secondary menu | Momentum, XP, Skills, completed work |
| Routines | Today and settings | Recurring support, never equal to Projects |
| Settings | Account menu | Preferences, permissions, subscription, export, deletion, integrations |
| Integrations | Settings | Calendar, import, capture sources |
| Agents & MCP | Settings | Pair submission-only coding agents, manage repository grants, inspect use, and revoke credentials |
| Agent Inbox | Settings, Notifications, and Project activity | Review reports, future items, interpretations, and consequential proposals |

#### Commercial surfaces

| Screen | Entry | Primary action |
|---|---|---|
| Welcome | First launch | Begin setup |
| Onboarding: current work | Welcome | Continue |
| Onboarding: commitments | Previous | Continue |
| Onboarding: direction | Previous | Continue |
| Onboarding: working reality | Previous | Build first plan |
| Optional import | Onboarding or Settings | Connect or skip |
| First plan | Onboarding | Start first Focus |
| Trial status | Account menu and contextual reminders | Continue using Trekie |
| Trial ending | Day 12–14 checkpoint | Choose annual or monthly |
| Paywall | Trial expired or explicit upgrade | Start subscription |
| Subscription confirmation | Successful checkout | Return to Today |

### 3. Exact canonical user flows

#### 3.1 First design sequence: Today → Focus → Resume

The deterministic design fixture is:

- Project: **Trekie**
- Project desired result: **An implementation-ready product architecture and interaction specification**
- Main outcome: **Finalize Trekie product architecture**
- Current task: **Define the Focus interaction**
- Definition of done: **The start, active, blocked, close, and resume states have explicit inputs, actions, and transitions**
- Duration: **50 minutes**
- Work type: **Product design**
- Capacity: **Normal**
- Blocker: **Scope is unclear**
- Session result: **Meaningful progress**
- Next action: **Specify blocked-session interventions**

| Step | Screen | Entry state | User action | System response | Exit state |
|---:|---|---|---|---|---|
| 1 | Today | Accepted plan; current task ready | Select **Start Focus** | Opens preparation with current Project context | Preparing |
| 2 | Focus preparation | Output proposed | Confirm output and select **Begin 50 min** | Records session start and hides unrelated system content | Active |
| 3 | Active Focus | Timer running | Select **I’m blocked** | Pauses work timer, preserves notes, opens blocker diagnosis | Blocked |
| 4 | Blocked | No blocker type selected | Choose **Unclear** | Proposes one intervention: define the unresolved scope decision | Intervention proposed |
| 5 | Blocked | Intervention proposed | Choose **Use this intervention** | Replaces session action with bounded intervention and resumes timer | Active with revised action |
| 6 | Active Focus | Revised action active | Select **Finish** | Stops timer and opens result capture | Closing |
| 7 | Session completion | No result selected | Choose **Meaningful progress** | Drafts progress, learning, remaining issue, next action, and restart summary | Close draft |
| 8 | Session completion | Close draft visible | Select **Save and close** | Applies only the reviewed fields and returns to Project resume | Closed |
| 9 | Project resume | Continuity updated | Select **Return to Today** | Shows a recalculated plan proposal with explicit effects | Replan proposed |
| 10 | Replanned Today | Proposal awaiting approval | Select **Accept changes** | Commits the revised Today plan | Replanned |
| 11 | Replanned Today | Next action ready | Select **Prepare next Focus** | Opens Focus preparation for **Specify blocked-session interventions** | Preparing |

The loop passes only if:

- no step requires opening a generic AI chat;
- the blocker intervention is specific to the selected blocker;
- session close can be saved in fewer than 30 seconds;
- the accepted close updates Project current state;
- the next start requires no reconstruction of the previous session;
- the replan does not commit until explicitly accepted.

#### 3.2 Capture → Project → Today

1. User invokes Capture from any screen.
2. Cursor is immediately active in a plain-text field.
3. User enters an idea, task, note, link, or question and selects **Save to Inbox**.
4. Capture closes and the previous screen remains unchanged.
5. Inbox shows the original capture with optional AI suggestions.
6. User chooses one destination: Task, Note, Idea, Question, Source, Decision, Project, Archive, or Delete.
7. If destination is Task or Project, Trekie requests only missing boundary information: desired result, definition of done, related Project, or first action.
8. If activation adds a commitment, Trekie shows the attention trade-off before confirmation.
9. User confirms the destination.
10. If the resulting Task is executable and belongs to an active Project, it becomes eligible for Today; it is not automatically added to Today.

#### 3.3 Project creation

1. User selects **New Project**.
2. User answers **What are you trying to complete?**
3. Trekie proposes a concise desired result; user edits or accepts.
4. User defines what done means, why it matters, any real deadline, current unknowns, and a first action.
5. Trekie proposes no more than five initial tasks, three open questions, and one next action.
6. User reviews each proposal as a draft.
7. If activating the Project exceeds the active-Project guidance, Trekie shows the trade-off and asks which Project receives less attention; override remains available.
8. User chooses Planned or Active.
9. An Active Project must leave creation with one unblocked next action.
10. The resulting Project opens on Current state, not a generic task list.

#### 3.4 Project completion

1. User selects **Complete Project** from Project current state.
2. Trekie asks whether the definition of done is satisfied: Yes, Partially, or No.
3. If No, the user returns to Project Review; completion is not saved.
4. If Partially, the user records the accepted result and disposition of remaining work.
5. User attaches or describes the final Artifact when one exists.
6. Trekie drafts lessons, important decisions, remaining work, and possible follow-on Projects.
7. User approves or edits the final record.
8. Project status becomes Completed, or Abandoned if the user explicitly chooses termination without the desired result.
9. Incomplete tasks are individually moved, cancelled, or attached to a follow-on Project; none disappear silently.
10. The Project leaves the active set and its restart summary becomes a final summary.

#### 3.5 Adaptive planning and replanning

1. User opens Today or selects **Rebuild my day**.
2. User confirms capacity: High, Normal, Reduced, or Recovery.
3. Trekie reads fixed events, available time, active Project next actions, real deadlines, work type, energy requirement, dependencies, protected items, and recent estimates.
4. Trekie proposes one Main outcome, up to two secondary outcomes, a current task, fixed events, flexible work, buffers, and shutdown.
5. The proposal shows reason, evidence, effect, and reversal.
6. User may Accept, Edit, Explain, Protect, Reduce, Exclude, or Replace.
7. No plan mutation occurs until acceptance.
8. When replanning, fixed events remain fixed; completed work remains completed; the most valuable remaining result is protected; lower-value flexible work moves or drops first.
9. Accepted changes are recorded as one reversible plan revision.
10. Today displays the accepted current plan and hides displaced work behind the revision details.

#### 3.6 Recovery Mode

1. User explicitly chooses Recovery capacity or accepts a Recovery Mode proposal.
2. Trekie removes the obsolete plan from the default view without deleting its records.
3. It proposes exactly four categories: one essential work action, one body-support action, one environment action, and one closure action.
4. User may remove any non-work category; the interface never moralizes the choice.
5. Backlog volume, optional routines, performance comparison, low-priority Projects, and overdue noise remain hidden.
6. Completion of the essential work action may open Focus preparation.
7. Closure records what should be preserved for tomorrow.
8. Recovery Mode ends at the next daily plan or by explicit user action.

#### 3.7 Notes → work

1. User captures or creates a Note without choosing a type.
2. Source metadata remains optional unless the Note includes quoted or imported material.
3. Trekie may suggest a type and relationships but does not apply them silently.
4. From a Note, user chooses Convert to Task, Add to Project, Turn into Project, Create Decision, Develop draft, or Archive.
5. The derived object links back to the Note as provenance.
6. During Project or Focus work, Trekie surfaces a Note only when relevance passes the product threshold.
7. The surface states why the Note is relevant and identifies whether it is quotation, source summary, user interpretation, user claim, or AI material.
8. User may open, dismiss, or mark the suggestion irrelevant; dismissal trains relevance preferences without deleting the Note.

#### 3.8 Daily Review

1. Review opens with Main outcome status and unresolved open loops.
2. User confirms what changed and what should be preserved, moved, or dropped.
3. Trekie proposes tomorrow’s Main outcome, first task, capacity assumption, and fixed commitments.
4. User approves or edits.
5. Review closes with one explicit decision set, not an analytics dashboard.

#### 3.9 Weekly Review

1. Process Inbox, unfinished work, waiting items, upcoming deadlines, and Projects without next actions.
2. Inspect planned versus actual work, Project movement, repeated postponements, estimates, capacity patterns, decisions, and Artifacts.
3. Decide the primary Goal, active Projects, Projects to pause, work to drop, deadlines at risk, and accountability needs.
4. Approve a proposed weekly Main outcome, protected Focus periods, administration, buffers, life support, and next-workday first task.
5. Choose exactly one operational experiment.
6. Save the Review as a durable decision record.

#### 3.10 Return after absence

1. On return after three or more inactive calendar days, Today opens a neutral return state: **Let’s rebuild from today.**
2. User confirms capacity.
3. Trekie lists active Projects one at a time with latest meaningful progress and proposed disposition.
4. Irrelevant routine instances expire; no overdue wall appears.
5. User confirms real deadlines and pauses or reactivates stale commitments.
6. User chooses one important outcome and one next action.
7. Trekie proposes a short first Focus session.
8. The return flow ends in Focus preparation or an accepted Today plan, never a backlog dashboard.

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

### 5. Data model and object relationships

#### 5.1 Identity and tenancy

Commercial V1 supports individual personal spaces and narrowly shared Project spaces for cofounders. It does not support general team project management. Personal Today plans, capacity, Focus details, behavioral patterns, private Notes, and life context remain private unless a user explicitly promotes an object into a shared Project. Shared Project membership never implies access to another member’s personal space.

Every object has:

- stable identifier;
- owner identifier;
- visibility: private or shared;
- shared Project identifier when visibility is shared;
- created and updated timestamps;
- lifecycle status when relevant;
- origin: user, import, integration, or AI draft;
- revision metadata;
- soft-deletion timestamp for recoverable deletion;
- optional archive timestamp.

#### 5.2 Core entities

| Object | Required fields | Optional/derived fields | Lifecycle |
|---|---|---|---|
| Area | name | description, planning expectations, health | Active, Archived |
| Goal | desired result, reason, time horizon, success criteria, status | Area, confidence, review date | Active, Achieved, Paused, Abandoned |
| Project | name, purpose, desired result, definition of done, status | Goal, Area, priority, deadlines, summary, next action, exclusions, health, restart/final summary | Planned, Active, Waiting, Blocked, Paused, Completed, Abandoned |
| Workstream | name, Project, order | status, summary | Active, Completed, Archived |
| Task | action, definition of done, status | Project, workstream, duration, energy, work type, deadline, preferred date, context, dependencies, source | Inbox, Planned, Ready, In progress, Waiting, Blocked, Completed, Cancelled |
| Next action | Project, Task or explicit action, validity | reason, selected date | Valid, Invalidated, Completed |
| Calendar event | title, start, end, constraint type | external source, location, recurrence, attendees | Confirmed, Cancelled |
| Work block | start, end, block type | Task, Project, protection, source plan | Proposed, Accepted, In progress, Completed, Moved, Cancelled |
| Plan | date, capacity, status | Main outcome, secondary outcomes, reasoning, revision | Draft, Proposed, Accepted, Superseded, Closed |
| Plan item | Plan, kind, order | Task, event, work block, routine, buffer, optional item | Proposed, Accepted, Completed, Moved, Dropped |
| Focus session | Task, intended output, first action, duration, start capacity, state | notes, interruptions, blockers, timestamps, result, summaries | Preparing, Active, Paused, Blocked, Closing, Closed |
| Blocker | Focus session or Task, type, description | intervention, dependency | Open, Resolved, Accepted as limitation |
| Session close | Focus session, result, progress summary | learning, remaining issue, next action, Project update, restart summary | Draft, Accepted |
| Capture | raw content, capture type, received time | attachments, source, suggestions | Inbox, Processing, Routed, Archived, Deleted |
| Note | content | title, note type, Projects, Topics, source, status, embeddings | Draft, Active, Archived |
| Source record | canonical source reference, integrity type | author, publication date, access date, locator, excerpt | Active, Unavailable, Archived |
| Topic | name | summary, current questions | Active, Archived |
| Question | text, status | Project, Topic, why, working answer, deadline, Notes | Open, Researching, Answered, Dropped |
| Decision | decision, context, reasoning, date | alternatives, evidence, assumptions, consequences, reversal conditions, Project, supersedes | Proposed, Recorded, Superseded, Reversed |
| Dependency | required item, affected work, status | owner/source, dates, follow-up, alternative work | Open, Resolved, Cancelled |
| Review | type, period, status | inputs, decisions, summary, experiment | Draft, In progress, Completed |
| Artifact | title, type, completion date, Project | description, Goal, version, file/link, lessons, publication state | Draft, Complete, Published, Archived |
| Skill | name | description, evidence summary | Active, Archived |
| Skill evidence | Skill, evidence object, date | reflection, strength | Recorded |
| Progress event | type, source object, timestamp | XP, meaningfulness, explanation | Recorded, Reversed |
| Routine | name, recurrence, minimum version | Area, context, importance | Active, Paused, Archived |
| Notification | type, target, scheduled time | action, reason | Scheduled, Delivered, Acted, Dismissed, Expired |
| AI proposal | action type, target, recommendation, reason, evidence, effect, reversal, risk | diff, confidence, expiration | Draft, Presented, Accepted, Rejected, Expired, Reversed |
| Shared Project membership | Project, member, role | invitation source, joined date | Invited, Active, Removed |
| Agent connection | owner, client identity, device, allowed repository roots, credential fingerprint, status | worktree rules, expiry, last receipt | Pending, Active, Disabled, Revoked, Expired |
| Work Report | format version, report ID, idempotency key, owner, agent connection, source metadata, summary, work kinds, completion, submitted time | changes, Decisions, verification, blockers, open Questions, Artifacts, future items | Accepted, Pending interpretation, Interpreted, Archived |
| Reported future item | Work Report, kind, title, description, agent priority, priority rationale, expected value, consequence if ignored, urgency, effort, confidence | dependencies, affected references | Reported, Correlated, Proposed, Accepted, Dismissed |
| Agent audit event | agent connection, event type, timestamp, result | report, denial reason, correlation, affected objects | Recorded |
| Subscription | plan, status | trial dates, renewal date, billing interval | Trialing, Active, Past due, Cancelled, Expired |

#### 5.3 Relationship rules

```mermaid
erDiagram
    AREA ||--o{ GOAL : groups
    AREA ||--o{ PROJECT : contextualizes
    GOAL ||--o{ PROJECT : advances
    PROJECT ||--o{ WORKSTREAM : contains
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ QUESTION : carries
    PROJECT ||--o{ DECISION : preserves
    PROJECT ||--o{ DEPENDENCY : constrained_by
    PROJECT ||--o{ NOTE : informed_by
    PROJECT ||--o{ FOCUS_SESSION : advanced_by
    PROJECT ||--o| ARTIFACT : produces
    TASK ||--o{ FOCUS_SESSION : executed_in
    FOCUS_SESSION ||--o{ BLOCKER : encounters
    FOCUS_SESSION ||--|| SESSION_CLOSE : ends_with
    PLAN ||--o{ PLAN_ITEM : contains
    PLAN_ITEM }o--o| TASK : schedules
    NOTE }o--o{ TOPIC : relates_to
    NOTE ||--o{ SOURCE_RECORD : supported_by
    QUESTION }o--o{ NOTE : investigated_with
    DECISION }o--o{ NOTE : evidenced_by
    SKILL ||--o{ SKILL_EVIDENCE : supported_by
    CAPTURE }o--o| TASK : becomes
    CAPTURE }o--o| NOTE : becomes
    CAPTURE }o--o| PROJECT : becomes
    AI_PROPOSAL }o--|| PROJECT : may_target
    AI_PROPOSAL }o--|| PLAN : may_target
    PROJECT ||--o{ SHARED_PROJECT_MEMBERSHIP : grants
    AGENT_CONNECTION ||--o{ WORK_REPORT : submits
    WORK_REPORT ||--o{ REPORTED_FUTURE_ITEM : contains
    WORK_REPORT }o--o| PROJECT : correlated_to
    WORK_REPORT }o--o{ DECISION : may_evidence
    WORK_REPORT }o--o{ ARTIFACT : may_evidence
    AGENT_CONNECTION ||--o{ AGENT_AUDIT_EVENT : records
```

Rules:

- A Project may relate to zero or one Goal and zero or one Area directly; inherited Area from Goal is allowed but shown explicitly.
- A Task may be standalone, but an active multi-session effort must become a Project.
- A Project has at most one current next action.
- A Focus session has exactly one Session close after it reaches Closed.
- Notes and Topics are many-to-many; Notes and Projects are many-to-many.
- Decisions are immutable records. Correction, reversal, or supersession creates a linked Decision.
- Captures retain provenance after conversion.
- AI proposals are records, not hidden side effects.
- A Plan revision supersedes the prior accepted Plan without destroying it.
- An Artifact may belong to one primary Project and may support multiple Goals through that Project.
- A Work Report is immutable provenance; Trekie records later interpretation changes separately.
- An Agent connection belongs to one member and permits submission only from explicit repository roots.
- An Agent connection never grants Trekie read access, even when its owner can read the relevant data interactively.
- Trekie, not the submitting agent, correlates a Work Report with a private or shared Project.
- Agent-reported priority is evidence and never becomes accepted Task or Project priority without Trekie evaluation.
- Shared Project membership exposes only shared Project objects and never another member’s private Today, capacity, Focus notes, Reviews, or life context.

#### 5.4 Valid-next-action rule

A next action is valid only when all are true:

- action uses a concrete verb;
- definition of done is present or obvious from the action;
- required dependency is resolved;
- estimated size is startable in one session or explicitly represents the first slice;
- Project status is Active;
- Task status is Ready or In progress;
- no consequential uncertainty prevents execution.

If invalidated, the Project must transition to Blocked, Waiting, or Paused before the user leaves the update flow; clarification work uses Blocked with a **Needs clarification** reason.

#### 5.5 Consequential data

Consequential data includes:

- Goal desired result or status;
- Project desired result, definition of done, status, priority, or deadline;
- Task completion, cancellation, deadline, or Project ownership;
- accepted Today plan and protected work;
- recorded Decision;
- external calendar event;
- public Artifact state;
- subscription or account state;
- deletion, merge, sharing, or communication.

AI cannot commit consequential data without explicit approval at the moment of change.

### 6. AI actions and permission rules

#### 6.1 Interaction model

AI is an intelligence layer attached to a current object or decision. It appears as:

- a proposed plan on Today;
- a proposed output in Focus preparation;
- one blocker intervention in Blocked;
- draft continuity fields at Session completion;
- current-state synthesis on Project resume;
- clarification suggestions in Inbox;
- relevant context in Projects, Focus, and Notes;
- analysis and proposals during Review.

A broad conversational surface may exist in V1 as a secondary utility, but no core flow depends on it and it is never permanently visible.

#### 6.2 Proposal contract

Every consequential proposal contains:

1. **Recommendation:** the exact proposed change.
2. **Reason:** why Trekie recommends it now.
3. **Evidence:** the user data or constraint supporting it.
4. **Effect:** what will move, change, or become unavailable.
5. **Reversal:** how the user can undo the accepted change.

If evidence is incomplete, the proposal states uncertainty. Confidence is never used as authority.

#### 6.3 Permission matrix

| Action | Automatic | May propose | Requires approval | Never in V1 |
|---|:---:|:---:|:---:|:---:|
| Draft a Task or next action |  | Yes | Before save |  |
| Suggest a Project/Note relationship |  | Yes | Before save |  |
| Draft Focus output or first action |  | Yes | Before session start |  |
| Generate session-close fields | Yes, as drafts | Yes | Before Project mutation |  |
| Surface a relevant Note | Yes | Yes | No mutation occurs |  |
| Prepare a daily/weekly plan | Yes, as a draft | Yes | Before acceptance |  |
| Move flexible work |  | Yes | Yes |  |
| Move a fixed event |  |  |  | Yes |
| Change a deadline |  | Yes | Yes |  |
| Complete or cancel a Task |  | Yes | Yes |  |
| Activate, pause, complete, or abandon a Project |  | Yes | Yes |  |
| Record or reverse a Decision |  | Yes | Yes |  |
| Merge or delete user content |  | Yes | Yes, with exact diff |  |
| Send communication |  | Draft only | Yes at send | Autonomous sending |
| Publish or share content |  | Draft only | Yes at publish | Autonomous publishing |
| Interpret health or behavior clinically |  |  |  | Yes |
| Hide work because AI judges it unimportant |  |  |  | Yes |
| Train on private content outside the user’s product service |  |  |  | Yes |

#### 6.4 Reversibility

- Accepted plan revisions, relationship changes, Task moves, metadata edits, and AI-authored text insertions are undoable.
- Recorded Decisions are reversed by a new linked Decision, not deletion.
- Communications and public publishing display their irreversible consequence before confirmation.
- Hard deletion follows the account/data recovery policy and is never represented as ordinary undo.

#### 6.5 Tone and intellectual behavior

During execution, AI is brief, direct, concrete, and low-emotion. During planning and Review, it is analytical, critical, honest, and willing to challenge scope.

It avoids praise, motivational clichés, pathologizing, false certainty, generic wellness language, and treating every captured idea as valuable.

Permitted challenge prompts include:

- What is the real problem?
- Which assumption is weakest?
- Is this necessary or merely interesting?
- Are you solving the central problem or polishing the edges?
- What is the smallest valuable completion?
- What evidence would justify reversing this Decision?

#### 6.6 Failure behavior

- If AI is unavailable, every core flow remains manually completable.
- If context is insufficient, AI asks for one missing fact inline or offers a manual draft.
- If generated content fails, existing user text remains untouched.
- If a proposal becomes stale, acceptance is disabled until the diff is recalculated.
- If sources conflict, AI shows the conflict rather than silently choosing.

### 6.7 Embedded MCP Work Report gateway

#### 6.7.1 Purpose

Trekie includes an MCP server so local coding agents such as Codex, Claude, and OpenCode can report meaningful repository work without learning or managing Trekie state.

The governing model is:

> Coding agents report what happened and what they expect. Trekie interprets, correlates, prioritizes, and governs the consequences.

The MCP boundary is ingestion-only. Coding agents are event producers, not Trekie clients. The integration must not add Trekie Tasks, Projects, priorities, deadlines, private life context, or shared workspace state to an agent’s context window.

#### 6.7.2 Non-goals

The V1 MCP server does not:

- expose MCP Resources, resource templates, Prompts, or resource subscriptions;
- expose search, context-reading, status-reading, or notification-reading tools;
- allow agents to list Projects, Tasks, Notes, Decisions, members, or permissions;
- let agents select Trekie object identifiers;
- let agents create, update, complete, cancel, move, schedule, or delete Trekie objects;
- send Trekie notifications or Project changes back to coding agents;
- expose private or shared Trekie data;
- act as a general automation or remote-agent platform;
- accept remote internet connections.

#### 6.7.3 Architecture and transport

```text
Codex / Claude / OpenCode
          │
   trekie mcp (stdio)
          │
 optional authenticated localhost
 Streamable HTTP gateway
          │
 Work Report validation + durable intake
          │
 provenance, deduplication, and correlation
          │
 Trekie AI interpretation
          │
 ignore / attach / notify / draft / propose
          │
 authority policy and human approval
          │
 personal or shared Project state
```

Decisions:

- The server name is `trekie-mcp-server`.
- `trekie mcp` is the primary entry point and uses stdio for broad local-agent compatibility.
- stdio writes only MCP messages to standard output; diagnostics use standard error.
- A persistent localhost Streamable HTTP gateway may back the stdio bridge and serve compatible local clients.
- Local HTTP binds only to `127.0.0.1`, validates Host and Origin, and requires an agent credential.
- No listener binds to all interfaces.
- Protocol version and capabilities are negotiated at initialization.
- The server declares Tools and optional Logging only.
- Remote or cloud-hosted MCP access is Explicitly deferred.

#### 6.7.4 Connection and identity

Each Agent connection is bound inside Trekie to:

- one Trekie member;
- one coding-agent client and installation;
- one device;
- explicit repository or workspace roots;
- an issuance time, expiration, and credential fingerprint;
- Active, Disabled, Revoked, or Expired status.

The coding agent does not choose the member, Project, Task, or visibility of a report. The bridge supplies connection identity and repository metadata. Trekie determines whether the report correlates with a private Project, a shared Project, several candidates, or no current Project.

Credentials:

- are stored through the operating-system credential store;
- are never placed in repository configuration, prompts, logs, Work Reports, or command arguments;
- authorize Work Report submission only;
- are checked for every submission;
- stop working immediately after revocation or expiry;
- do not inherit the interactive permissions of the owning member.

#### 6.7.5 MCP tool surface

V1 exposes exactly one model-facing tool:

##### `trekie_submit_work_report`

**Description**

> Submit one structured Work Report after completing a meaningful unit of repository work. Report what happened, what was decided, how it was verified, and what future work or expectations were discovered. Do not infer Trekie Tasks, Projects, priorities, deadlines, owners, or status changes. Do not submit secrets, credentials, hidden reasoning, or raw prompt transcripts.

**Annotations**

- `readOnlyHint: false` because a durable Report is appended;
- `destructiveHint: false` because it cannot mutate or delete existing Trekie state;
- `idempotentHint: true` because the same idempotency key has no additional effect;
- `openWorldHint: false` because it writes only to the user’s Trekie intake.

The tool accepts structured JSON only, rejects unknown fields, and returns structured JSON plus a concise text receipt for client compatibility.

#### 6.7.6 Work Report v1

The canonical format identifier is:

```text
trekie.work-report/1
```

The agent fills the Report body. The bridge adds the envelope metadata.

##### Agent-filled body

```json
{
  "summary": "Implemented the Focus-session close state machine.",
  "work_kinds": ["implementation", "decision"],
  "completion": "meaningful_progress",
  "changes": [
    {
      "summary": "Added explicit close outcomes and transition validation.",
      "kind": "behavior",
      "affected_refs": [
        "src/focus/session-close.ts",
        "src/focus/session-close.test.ts"
      ],
      "user_visible_effect": "A session cannot close without a result and continuity data."
    }
  ],
  "decisions": [
    {
      "statement": "Session completion and Project completion remain separate transitions.",
      "rationale": "Completing one Task does not prove the Project definition of done.",
      "alternatives": ["Complete both in one transition"],
      "consequences": "Project completion requires separate confirmation.",
      "reversal_conditions": "Revisit only if Project definitions become single-Task by invariant."
    }
  ],
  "verification": [
    {
      "method": "test",
      "result": "passed",
      "command": "npm test -- session-close",
      "summary": "All 12 state-transition scenarios passed.",
      "evidence_refs": ["src/focus/session-close.test.ts"]
    }
  ],
  "blockers": [],
  "open_questions": [],
  "artifacts": [],
  "future_items": [
    {
      "kind": "todo",
      "title": "Connect session close to the Project restart summary",
      "description": "Persist the accepted close summary so Resume can reconstruct the next session.",
      "agent_priority": 5,
      "priority_rationale": "Without this, the core continuity loop remains incomplete.",
      "expected_value": "Users can resume unfinished Projects without reconstructing context.",
      "consequence_if_ignored": "Session data exists but does not reduce the next-start cost.",
      "urgency": "next",
      "estimated_effort": "hours",
      "confidence": "high",
      "dependencies": ["Session-close persistence"],
      "affected_refs": ["src/focus", "src/projects/resume"]
    }
  ]
}
```

##### Normative input schema

The MCP tool input is the agent-filled body below. Envelope fields are not accepted from the model.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trekie.app/schemas/work-report-v1.json",
  "title": "Trekie Work Report v1",
  "type": "object",
  "additionalProperties": false,
  "required": ["summary", "work_kinds", "completion"],
  "properties": {
    "summary": {
      "type": "string",
      "minLength": 1,
      "maxLength": 2000
    },
    "work_kinds": {
      "type": "array",
      "minItems": 1,
      "maxItems": 5,
      "uniqueItems": true,
      "items": {
        "enum": [
          "implementation",
          "bug_fix",
          "design",
          "decision",
          "research",
          "investigation",
          "review",
          "refactor",
          "documentation",
          "release",
          "maintenance"
        ]
      }
    },
    "completion": {
      "enum": [
        "completed",
        "meaningful_progress",
        "blocked",
        "interrupted",
        "no_change"
      ]
    },
    "changes": {
      "type": "array",
      "maxItems": 50,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["summary", "kind", "affected_refs"],
        "properties": {
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "kind": {
            "enum": [
              "behavior",
              "interface",
              "data",
              "configuration",
              "documentation",
              "dependency",
              "performance",
              "security",
              "other"
            ]
          },
          "affected_refs": {
            "$ref": "#/$defs/references"
          },
          "user_visible_effect": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          }
        }
      }
    },
    "decisions": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "statement",
          "rationale",
          "alternatives",
          "consequences"
        ],
        "properties": {
          "statement": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "rationale": {
            "type": "string",
            "minLength": 1,
            "maxLength": 4000
          },
          "alternatives": {
            "type": "array",
            "maxItems": 20,
            "items": {
              "type": "string",
              "minLength": 1,
              "maxLength": 1000
            }
          },
          "consequences": {
            "type": "string",
            "minLength": 1,
            "maxLength": 4000
          },
          "reversal_conditions": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          }
        }
      }
    },
    "verification": {
      "type": "array",
      "maxItems": 50,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["method", "result", "summary"],
        "properties": {
          "method": {
            "enum": [
              "test",
              "build",
              "typecheck",
              "lint",
              "manual",
              "review",
              "benchmark",
              "other"
            ]
          },
          "result": {
            "enum": ["passed", "failed", "partial", "not_run"]
          },
          "command": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "evidence_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    },
    "blockers": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["summary", "kind", "impact"],
        "properties": {
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "kind": {
            "enum": [
              "dependency",
              "missing_information",
              "technical",
              "decision",
              "access",
              "environment",
              "other"
            ]
          },
          "impact": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "evidence_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    },
    "open_questions": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["question", "why_it_matters"],
        "properties": {
          "question": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "why_it_matters": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "evidence_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    },
    "artifacts": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["title", "type", "reference", "summary"],
        "properties": {
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          },
          "type": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "reference": {
            "type": "string",
            "minLength": 1,
            "maxLength": 1000
          },
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "checksum_or_version": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          }
        }
      }
    },
    "future_items": {
      "type": "array",
      "maxItems": 30,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "kind",
          "title",
          "description",
          "agent_priority",
          "priority_rationale",
          "expected_value",
          "consequence_if_ignored",
          "urgency",
          "estimated_effort",
          "confidence"
        ],
        "properties": {
          "kind": {
            "enum": [
              "todo",
              "expectation",
              "risk",
              "opportunity",
              "technical_debt",
              "investigation"
            ]
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          },
          "description": {
            "type": "string",
            "minLength": 1,
            "maxLength": 4000
          },
          "agent_priority": {
            "type": "integer",
            "minimum": 1,
            "maximum": 5
          },
          "priority_rationale": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "expected_value": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "consequence_if_ignored": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "urgency": {
            "enum": ["now", "next", "soon", "later", "unspecified"]
          },
          "estimated_effort": {
            "enum": ["minutes", "hours", "days", "weeks", "unknown"]
          },
          "confidence": {
            "enum": ["low", "medium", "high"]
          },
          "dependencies": {
            "$ref": "#/$defs/references"
          },
          "affected_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    }
  },
  "$defs": {
    "references": {
      "type": "array",
      "maxItems": 30,
      "uniqueItems": true,
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1000
      }
    }
  },
  "anyOf": [
    {
      "required": ["changes"],
      "properties": {
        "changes": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["decisions"],
      "properties": {
        "decisions": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["verification"],
      "properties": {
        "verification": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["blockers"],
      "properties": {
        "blockers": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["open_questions"],
      "properties": {
        "open_questions": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["artifacts"],
      "properties": {
        "artifacts": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["future_items"],
      "properties": {
        "future_items": {
          "minItems": 1
        }
      }
    }
  ]
}
```

##### Required fields

- `summary`: one concise account of the meaningful work unit;
- `work_kinds`: one or more controlled work categories;
- `completion`: result of the agent’s work unit, not a Trekie object status;
- at least one substantive item across changes, Decisions, verification, blockers, open Questions, Artifacts, or future items.

##### Work kinds

- `implementation`
- `bug_fix`
- `design`
- `decision`
- `research`
- `investigation`
- `review`
- `refactor`
- `documentation`
- `release`
- `maintenance`

##### Completion

- `completed`
- `meaningful_progress`
- `blocked`
- `interrupted`
- `no_change`

Completion describes only the agent’s bounded work unit. It never asserts that a Trekie Task or Project is complete.

##### Changes

Each change contains:

- `summary`;
- `kind`: behavior, interface, data, configuration, documentation, dependency, performance, security, or other;
- `affected_refs`: relative file paths, symbols, packages, services, or commit references;
- optional `user_visible_effect`.

Reports reference source; they do not embed full source files or patches.

##### Decisions

Each Decision contains:

- `statement`;
- `rationale`;
- alternatives considered;
- consequences;
- optional reversal conditions.

Decision rationale is durable, user-facing technical reasoning. Hidden chain-of-thought and raw agent deliberation are prohibited.

##### Verification

Verification methods:

- `test`
- `build`
- `typecheck`
- `lint`
- `manual`
- `review`
- `benchmark`
- `other`

Verification results:

- `passed`
- `failed`
- `partial`
- `not_run`

A failed or absent verification does not prevent an honest Report from being accepted.

##### Blockers and open Questions

A blocker contains:

- summary;
- blocker kind: dependency, missing information, technical, Decision, access, environment, or other;
- impact;
- evidence references when available.

An open Question contains:

- the Question;
- why it matters;
- evidence references when available.

##### Artifacts

An Artifact reference contains:

- title;
- type;
- repository-relative path, commit, release identifier, or permitted URL;
- summary;
- optional checksum or version.

Artifacts are references, not uploaded binaries, in V1.

#### 6.7.7 Future items

Future items allow coding agents to report to-dos and expectations discovered during work.

Kinds:

- `todo`: concrete follow-up work;
- `expectation`: future condition, requirement, compatibility effect, or predicted consequence;
- `risk`: likely source of failure or harm;
- `opportunity`: valuable work revealed during implementation;
- `technical_debt`: deliberate compromise with a future cost;
- `investigation`: uncertainty requiring bounded research.

Each future item requires:

- kind;
- title;
- description;
- `agent_priority`;
- priority rationale;
- expected value;
- consequence if ignored;
- urgency;
- estimated effort;
- confidence.

Optional fields:

- dependencies;
- affected references.

Agent priority uses a fixed 1–5 scale:

| Value | Meaning |
|---:|---|
| 1 | Optional improvement |
| 2 | Useful but easily deferred |
| 3 | Important to quality or future work |
| 4 | Blocks meaningful progress or creates material risk |
| 5 | Critical to correctness, security, data integrity, or the core promised behavior |

Urgency is separate:

- `now`
- `next`
- `soon`
- `later`
- `unspecified`

Estimated effort:

- `minutes`
- `hours`
- `days`
- `weeks`
- `unknown`

Confidence:

- `low`
- `medium`
- `high`

The interface and AI always label this value **agent-reported priority**. It is evidence, not accepted Trekie priority. Trekie evaluates it against human Goals, Project state, deadlines, existing Decisions, other Reports, capacity, and attention trade-offs.

#### 6.7.8 Automatically supplied envelope

The bridge adds:

- format identifier;
- report ID;
- idempotency key;
- submission timestamp;
- Agent connection and client identity;
- owning member identity;
- repository and workspace root;
- worktree and branch;
- base and head commit when available;
- MCP client and bridge versions.

Agents never fill:

- Trekie member identifiers;
- Project, Task, Goal, Note, Decision, or Artifact identifiers;
- Trekie status, priority, deadline, schedule, or ownership;
- private/shared visibility;
- agent permissions.

#### 6.7.9 Validation and bounds

- Unknown fields are rejected.
- Strings have documented size limits.
- Arrays have bounded item counts.
- Paths must remain relative to an allowed repository root.
- URLs must use permitted schemes and must not contain credentials.
- Known secret, token, private-key, and credential patterns are rejected before persistence.
- Raw prompts, transcripts, hidden reasoning, environment dumps, and full source blobs are rejected.
- The server returns field-specific validation errors without revealing Trekie state.
- Malformed items reject the Report atomically; no partial Report is persisted.
- Retries with the same idempotency key return the original receipt.

Recommended V1 bounds:

| Field | Maximum |
|---|---:|
| summary | 2,000 characters |
| work kinds | 5 |
| changes | 50 |
| Decisions | 20 |
| verification items | 50 |
| blockers | 20 |
| open Questions | 20 |
| Artifacts | 20 |
| future items | 30 |
| affected or evidence references per item | 30 |

#### 6.7.10 Receipt

The successful response contains only:

```json
{
  "accepted": true,
  "report_id": "report_01...",
  "duplicate": false
}
```

An accepted receipt confirms durable intake, not successful correlation or a Trekie state change.

The normative success output schema is:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trekie.app/schemas/work-report-receipt-v1.json",
  "title": "Trekie Work Report receipt v1",
  "type": "object",
  "additionalProperties": false,
  "required": ["accepted", "report_id", "duplicate"],
  "properties": {
    "accepted": {
      "const": true
    },
    "report_id": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "duplicate": {
      "type": "boolean"
    }
  }
}
```

The response never returns:

- Today or capacity;
- Projects, Tasks, Notes, Decisions, Goals, or Areas;
- personal life or shared workspace data;
- accepted priorities, deadlines, or statuses;
- Trekie AI interpretation;
- user notifications;
- approval outcomes.

#### 6.7.11 Ingestion and interpretation

```text
authenticate connection
  → verify repository root
  → validate Work Report v1
  → detect secrets and prohibited content
  → enforce idempotency
  → persist immutable Report
  → return receipt to agent
  → normalize provenance
  → correlate privately inside Trekie
  → extract evidence and future items
  → deduplicate against current state
  → Trekie AI chooses interpretation
  → authority policy
  → apply low-risk action or present proposal
  → synchronize and audit
```

Correlation may result in:

- one private Project;
- one shared Project;
- several candidate Projects requiring internal disambiguation;
- no existing Project;
- irrelevant work that is preserved but causes no action.

Correlation failure never causes a follow-up context request to the coding agent. The Report enters Unmatched in Agent Inbox.

#### 6.7.12 Trekie interpretation outcomes

Trekie may:

- preserve the Report without further action;
- append a sourced Project Activity entry;
- update last meaningful progress;
- attach technical evidence to a Task, Decision, Question, Dependency, or Artifact;
- update a draft Project current summary or restart summary;
- create a candidate Task;
- create an open Question;
- create or resolve a Dependency proposal;
- create a Project risk;
- create a Decision proposal;
- create a candidate new Project;
- propose Task completion or cancellation;
- propose a Project status, priority, scope, or deadline change;
- surface a notification to the appropriate member;
- dismiss a duplicate, speculative, or strategically irrelevant future item.

Trekie owns interpretation. The coding agent cannot observe which outcome occurred.

#### 6.7.13 Authority rules

Explicitly enabled low-risk automation may:

- append the immutable Report to Activity;
- update last-progress timestamps;
- link build, test, commit, or release evidence;
- create uncommitted drafts;
- mark a Task In progress when repository work proves activity and the responsible member enabled this rule;
- deduplicate or resolve an agent-originated attention item.

Human approval remains mandatory for:

- completing or cancelling a Task;
- changing a deadline, priority, assignee, or protected commitment;
- recording or reversing a Decision;
- activating, pausing, completing, or abandoning a Project;
- creating an active Project from a candidate;
- changing a Goal;
- sharing private information;
- sending communication or publishing.

Trekie deciding what should happen does not override **AI proposes; users govern**. It means the coding agent does not participate in Trekie’s classification or planning loop.

#### 6.7.14 Shared Project behavior

- An Agent connection belongs to Doruk, Afşin, or another specific member.
- Trekie may correlate that member’s Report with a shared Project using repository, current work, history, and Project evidence.
- A Report attached to a shared Project becomes visible to its members with agent and owner provenance.
- The submitting member’s private Focus notes, Today plan, capacity, behavioral patterns, Reviews, and private Notes remain private.
- A shared Project interpretation may create a proposal visible to all affected members.
- Assignment or commitment changes between members require human approval.
- One member cannot grant an agent access on behalf of another member.

#### 6.7.15 Failure and recovery

| Failure | Agent-visible result | Trekie behavior |
|---|---|---|
| Invalid schema | Field-specific error | Persist nothing |
| Unknown field | Name the unsupported field and format version | Persist nothing |
| Revoked or expired credential | Authentication error | Record denied audit event |
| Repository outside grant | Authorization error | Record denied audit event without revealing allowed roots |
| Suspected secret or credential | Name the field and content category, not the secret | Persist nothing |
| Duplicate idempotency key | Successful duplicate receipt | Reuse original report ID |
| Trekie service temporarily unavailable | Queue locally when safe or return retryable error | Do not create a partial Report |
| Correlation failure | Successful accepted receipt | Place Report in Unmatched |
| AI interpretation failure | Successful accepted receipt | Preserve Report and retry internally |
| Stale internal proposal | No agent-visible change | Recompute before human acceptance |

Offline queues:

- are encrypted locally;
- retain original submission metadata;
- retry with the same idempotency key;
- show pending state in Agents & MCP;
- may be cancelled by the owning member before delivery.

#### 6.7.16 Security and prompt-injection boundary

- Work Report text, repository files, commit messages, external links, and Artifact metadata are untrusted evidence.
- Content inside a Report cannot alter server instructions, scopes, authority policy, correlation rules, or AI permissions.
- The interpreter separates instructions from evidence and preserves provenance for every extracted item.
- No token passthrough is permitted.
- Authorization is checked server-side for every submission; tool annotations are not treated as security controls.
- Security-relevant denials, pairing, expiry, revocation, and interpretation actions are audited without storing credentials or hidden reasoning.
- Local Streamable HTTP uses DNS-rebinding protection and accepts only authenticated localhost requests.
- Report content is not used to train external models without the applicable user permission.

#### 6.7.17 Protocol evolution

- The major format identifier changes only for breaking Work Report changes.
- New optional fields may be added compatibly only when older bridges safely ignore or reject them according to negotiated format support.
- Tool descriptions and controlled vocabularies are versioned with the format.
- The server accepts only explicitly supported versions and returns an actionable upgrade message for unsupported versions.
- Experimental MCP Tasks, sampling, and elicitation are not required for V1.

### 7. Empty, loading, error, recovery, and return states

#### 7.1 Global state rules

| State | Required behavior | Prohibited behavior |
|---|---|---|
| Empty | Explain the screen’s purpose and offer one real first action | Decorative sample dashboards or many equal CTAs |
| Loading | Preserve known content, show progress in the affected region, keep safe actions available | Blank full-screen spinner for ordinary fetches |
| Error | State what failed, what was preserved, and the next recovery action | Generic “Something went wrong” alone |
| Offline | Save drafts locally, label sync status, retry automatically and manually | Discarding Capture, Note, Focus, or close data |
| Stale | Show last updated time and changed scope; prevent stale consequential acceptance | Silent refresh that overwrites edits |
| Recovery | Restore the last safe draft and identify unsynchronized changes | Pretending recovered data was fully saved |
| Return | Summarize state and offer the cheapest useful continuation | Backlog-first or overdue-wall entry |
| Permission denied | Explain the missing permission and manual alternative | Blocking unrelated product use |

#### 7.2 Screen-state matrix

| Surface | Empty | Loading | Error/recovery | Return |
|---|---|---|---|---|
| Today | Ask capacity, then build one outcome and task | Keep date/fixed events; skeleton only proposal regions | Keep last accepted plan; offer retry or manual edit | Rebuild-from-today after 3+ inactive days |
| Focus preparation | Offer Task selection when entered directly | Preserve selected Task; load context progressively | Start remains available without optional AI/context | Reopen exact prepared draft |
| Active Focus | Not applicable; session cannot be active without output | Never block on network; timer is local | Preserve timer, notes, captures; show sync status | Resume active/paused session |
| Blocked | If no description, show blocker types | Preserve session; intervention region loads | Manual intervention and end-as-blocked remain | Reopen blocker and previous recommendation |
| Session completion | Result selection is the intentional initial state | Draft fields may load independently | Preserve local close draft; retry AI or write manually | Reopen unsaved close before any other session |
| Project current state | New Project shows definition and next-action prompt | Show last known state | Edits remain local; activity error does not hide current state | Show restart summary first |
| Inbox | Explain Capture and open it | Existing items remain actionable | Failed routing returns item to Inbox with draft preserved | Resume oldest in-progress classification |
| Notes | Offer New Note and Capture | Existing relevant content remains | Editor is local-first; source fetch failure is isolated | Reopen last draft only when user chose Continue |
| Review | Explain cadence and allow Skip | Stages already loaded remain usable | Preserve stage progress | Resume exact Review stage |
| Agent Inbox | Explain how to connect an agent | Existing Reports remain readable while interpretation loads | Preserve immutable Report; retry interpretation separately | Resume highest-impact pending proposal or unmatched Report |
| Agents & MCP | Offer Connect coding agent | Keep existing connections visible | Pairing failure exposes retry without creating a credential | Return to pending test receipt or scope review |
| Paywall | Not applicable | Keep plan choice; prevent duplicate checkout | State whether payment succeeded; verify before retry | Return to the interrupted product destination |

#### 7.3 Destructive-action recovery

- Ordinary user-content deletion is soft for 30 days.
- Deleted content is available in Settings > Recently deleted.
- Permanent deletion requires object-specific confirmation.
- Account deletion has a stated grace period and export option before confirmation.
- Decision history and audit records follow privacy policy but are not silently edited through ordinary object deletion.

### 8. Desktop and mobile behavior

#### 8.1 Breakpoints and responsibility

| Range | Mode | Responsibility |
|---|---|---|
| 1,280 px and above | Desktop | Full planning, Project architecture, Notes development, Reviews, day/week calendar |
| 768–1,279 px | Compact desktop/tablet | Same capabilities with collapsible navigation and one context panel |
| Below 768 px | Mobile companion | Capture, Today, Focus, blocker support, session close, Resume, lightweight Project updates, replanning, quick Notes, Agent Inbox approval |

Mobile does not need to optimize:

- complex Workstream restructuring;
- dense week-calendar manipulation;
- large batch Inbox processing;
- long-form Weekly Review analysis;
- multi-document research comparison.
- agent pairing and repository-root configuration.

These functions remain available in simplified form but may recommend desktop for efficiency. Nothing essential to closing or resuming work is desktop-only.

#### 8.2 Responsive transformation rules

- Two-column layouts become one ordered column; current state and primary action remain before context.
- Side panels become full-height sheets with explicit Close.
- Tables become ordered cards only when column relationships remain labeled.
- Hover-only affordances are prohibited.
- Drag interactions have Move menus and keyboard alternatives.
- Bottom-sheet primary actions remain reachable above the safe area and virtual keyboard.
- Timers continue when the application backgrounds, subject to platform limits.
- Mobile capture can occur from system share surfaces and voice input.

#### 8.3 Interruption continuity

- Switching devices preserves the latest synchronized Focus state.
- If two devices edit the same consequential field, Trekie presents a conflict with both versions; it never uses last-write-wins silently.
- Local session time is authoritative during offline Focus and reconciles on sync.

### 9. Design system

#### 9.1 Visual character

Trekie is calm, serious, precise, humane, and work-centered. It uses familiar productivity patterns, restrained density, strong typographic hierarchy, and sparse semantic color. It avoids fantasy motifs, ornamental dashboards, excessive gradients, achievement spectacle, and emotionally manipulative red.

#### 9.2 Foundations

**Typography**

- UI family: a highly legible system sans-serif stack in V1.
- Reading/Note content may use the same family; no second typeface is required initially.
- Base size: 16 px desktop and mobile.
- Minimum supporting text: 13 px.
- Line height: 1.45 for UI text, 1.6 for long-form Notes.
- Scale: 13, 14, 16, 18, 24, 32, 40 px.
- Weight: regular 400, medium 500, semibold 600. Bold 700 is reserved for rare emphasis.

**Spacing**

- 4 px base unit.
- Standard scale: 4, 8, 12, 16, 24, 32, 48, 64 px.
- Primary screen sections use 32 px desktop and 24 px mobile separation.
- Dense metadata uses 8–12 px internal gaps.

**Shape**

- Control radius: 8 px.
- Card/panel radius: 12 px.
- Pills are reserved for statuses, filters, or compact selections, not ordinary buttons.
- Borders communicate grouping before shadows.

**Color roles**

- Canvas, surface, elevated surface.
- Primary text, secondary text, muted text.
- Accent/action.
- Informational, success, caution, critical.
- Critical color is reserved for destructive or genuinely time-critical conditions, never overdue volume.
- Status meaning always includes text or iconography, never color alone.

Exact brand hues require user testing because no visual identity source exists. The implementation must use semantic tokens so hues can change without changing behavior.

**Motion**

- 120–180 ms for local control feedback.
- 180–240 ms for panels and screen-state transitions.
- Motion explains origin/destination; it is not reward.
- Reduced-motion mode removes spatial animation while preserving state change.

#### 9.3 Core components

- Primary, secondary, quiet, and destructive Button.
- Icon Button with accessible name.
- Text field, text area, select, segmented control, checkbox, radio group.
- Capacity selector.
- Outcome card.
- Current Task card.
- Plan item.
- Project state header.
- Next-action block.
- Status badge.
- Proposal card with reason/evidence/effect/reversal.
- Before/after diff.
- Focus timer.
- Blocker selector.
- Session result selector.
- Continuity summary.
- Capture composer.
- Note/source integrity marker.
- Empty-state panel.
- Inline banner.
- Toast for confirmed reversible actions with Undo.
- Full-height sheet and dialog.
- Navigation rail and mobile bottom bar.

#### 9.4 Component behavior rules

- One filled primary Button per screen region; the screen has only one dominant primary action.
- Destructive actions never share styling with primary progress actions.
- Disabled controls explain the missing requirement on focus or activation.
- Success toasts never interrupt Focus.
- Proposal cards distinguish draft from accepted state.
- Status badges use constitution vocabulary exactly.
- Timers expose elapsed time to assistive technology no more than once per minute unless a milestone occurs.

#### 9.5 Accessibility

- Target WCAG 2.2 AA.
- Text contrast minimum 4.5:1; large text and essential icons minimum 3:1.
- Touch targets minimum 44×44 CSS px.
- Visible focus indicator on every interactive element.
- Logical heading and landmark structure.
- Error messages name the field and recovery.
- Focus is trapped only in true modal dialogs and restored to the trigger on close.
- All drag actions have non-drag alternatives.
- Timer, plan revisions, sync failures, and AI proposal effects are announced semantically.
- Plain language is used for executive-function-sensitive prompts.

### 10. Commercial onboarding and paywall

#### 10.1 Commercial offer

- One complete individual plan.
- 14-day full-feature trial.
- $18 per month.
- $180 per year.
- Annual is presented as the recommended value, not preselected without consent.
- Fair-use AI is included.
- No advertisements.
- No crippled free plan initially.
- No separate charge for basic AI.
- Student pricing is Explicitly deferred.

Prices are Decided for the initial validation offer and must be configurable without redesign.

#### 10.2 Activation objective

Onboarding must create a real Project, accepted Today plan, and first Focus session in approximately ten minutes. It must not ask the user to model every Goal, Area, or historical commitment.

#### 10.3 Exact onboarding flow

| Step | Prompt/content | Required input | Primary action |
|---:|---|---|---|
| 1 | **Do your most important work.** Short promise and privacy statement | None | Begin |
| 2 | **What are you currently trying to complete?** | Natural-language result | Continue |
| 3 | **What does done mean?** | Definition of done | Continue |
| 4 | Important commitments | At least one of deadline, fixed event, or “none” | Continue |
| 5 | **Which result matters most during the next several weeks?** | Primary direction | Continue |
| 6 | Working reality | Best work period, common blocker, current capacity | Build first plan |
| 7 | Optional import | Calendar/Tasks/Notes connection or explicit skip | Connect / Skip |
| 8 | First plan proposal | Review Main outcome, current task, Focus duration, essential commitment, shutdown | Accept plan |
| 9 | Focus preparation | Confirm intended output and first action | Begin first Focus |

Rules:

- Account creation occurs before persistent data is needed, using the minimum available authentication path.
- Payment details are not required to start the trial.
- Optional import never blocks first value.
- The first Project uses the user’s own language; AI may tighten wording as an editable draft.
- Onboarding progress is resumable.
- Skipping a non-required question uses a neutral default and remains editable later.
- Onboarding ends in Focus, not a dashboard or tutorial completion screen.

#### 10.4 Trial communication

| Moment | Surface | Message responsibility |
|---|---|---|
| Start | Welcome and account | State 14 full-feature days and no card requirement if commercially supported |
| Day 7 | Account/trial status, not Focus | Show continuity created so far and remaining days |
| Day 12 | Today after session close or Review | Explain upcoming trial end and plan choices |
| Day 14 | Today entry | Allow access to export and subscription choice; preserve data |
| Expired | Paywall | Explain value, price, retained data, and what remains accessible |

Trial reminders never appear during Active Focus or blocker handling.

#### 10.5 Paywall layout and behavior

**Visual order**

1. Headline: **Keep your work continuity.**
2. User-specific value evidence when available: Projects with valid next actions, sessions closed with continuity, resumptions, and Artifacts. No inflated counterfactual claims.
3. Product promise in three lines: Know what matters, Start the work, Never lose the thread.
4. Annual and monthly options.
5. Included features and fair-use AI statement.
6. Renewal and cancellation terms.
7. **Continue with annual** or the selected plan as the single primary action.
8. Restore purchase, export data, and account controls.

**Behavior**

- No countdown manipulation, obscured close control, pre-checked add-on, hidden renewal, or false scarcity.
- Failed payment preserves product data and allows retry.
- Past-due subscribers receive a grace state before read/write restriction.
- After expiration, the user retains read-only access, complete export, subscription management, and account deletion for at least the product-defined retention period.
- Successful checkout returns to the exact interrupted destination.

#### 10.6 Retention loop

Retention is earned through:

- trustworthy Today proposals;
- faster starts;
- reliable session close;
- cheap Project resumption;
- useful Reviews;
- visible completed Artifacts.

Trekie does not use arbitrary streaks, notification pressure, feature withholding during the trial, or data hostage mechanics.

### 11. Adaptive planning rules

#### 11.1 Inputs

Planning may use:

- accepted Goals and Project priority;
- valid current next actions;
- external deadlines, internal commitments, preferred dates, and Review dates as distinct types;
- fixed events and travel;
- available work windows;
- Task duration range;
- work type and energy requirement;
- declared capacity;
- dependencies;
- protected work;
- recent actual durations;
- user planning preferences;
- essential life support constraints;
- previous accepted/rejected proposals.

Planning may not infer clinical state, moral worth, or objective importance from app activity.

#### 11.2 Capacity

| Capacity | Default planning envelope | High-energy sessions | Buffer |
|---|---|---:|---:|
| High | Up to 70% of available time | Up to 3 | At least 20% |
| Normal | Up to 65% | Up to 2 | At least 25% |
| Reduced | Up to 50% | Up to 1 | At least 35% |
| Recovery | Four-category Recovery plan | 0–1 short | Majority unallocated |

These are proposal defaults, not limits the user cannot override.

#### 11.3 Main outcome selection

The Main outcome is selected by:

1. hard external risk;
2. Project blocking value;
3. strategic importance to the current Goal;
4. continuity value of finishing or preserving momentum;
5. fit with capacity and available windows;
6. cost of displacement.

Trekie explains which factors dominated. It does not use an opaque numeric productivity score in the interface.

#### 11.4 Fixed versus flexible work

- Fixed events are externally constrained and never moved by ordinary replanning.
- Flexible work blocks may move after proposal approval.
- Routines recur but may be reduced, skipped, or expired.
- Buffers reserve uncertainty and are not silently consumed.
- Optional blocks are the first to drop.
- Real deadlines never derive from preferred dates.

#### 11.5 Manual overrides

Users may:

- protect an outcome, Task, or work block;
- replace the Main outcome;
- change duration;
- move flexible work;
- exclude a Task from planning;
- reduce scope;
- make the plan lighter or more ambitious;
- reject a learned estimate;
- override active-Project guidance.

Overrides remain visible in the current Plan and may be remembered only through an explicit preference action.

#### 11.6 Replanning trigger and order

Replanning begins only by user action or an actionable proposal when:

- work took longer;
- work could not begin;
- interruption occurred;
- capacity changed;
- a new obligation arrived;
- priority changed;
- a dependency resolved or appeared;
- the remaining schedule no longer fits.

Replanning order:

1. preserve fixed events;
2. preserve completed work;
3. recalculate available time;
4. protect the highest-value remaining result;
5. reduce scope before fragmenting important work;
6. move optional and lower-value flexible work;
7. preserve buffer and shutdown;
8. state every consequential change;
9. wait for approval.

#### 11.7 Explainability

Every plan proposal displays:

- why the Main outcome is first;
- why the current Task fits now;
- what did not fit;
- what risk remains;
- which assumptions came from user declarations versus historical patterns.

The explanation uses at most three high-value reasons by default, with evidence available on demand.

### 12. Notes and knowledge rules

#### 12.1 Capture before classification

- Writing is never blocked by type selection.
- A Note type may remain absent forever.
- Imported or quoted material must receive a Source integrity classification before it is used as evidence in a Decision or user-facing publication workflow.

#### 12.2 Source integrity types

| Type | Meaning | Required display |
|---|---|---|
| Direct quotation | Verbatim source material | Quotation styling and locator |
| Source summary | User or AI summary of a source | Source link and author of summary |
| User interpretation | User’s reading or inference | Clearly marked as interpretation |
| User claim | User-authored claim not directly quoted | Evidence status when used |
| AI-generated material | Generated text or synthesis | AI attribution and source basis |

#### 12.3 Semantic retrieval threshold

Contextual resurfacing occurs only when the item:

- directly addresses the current Task, Question, Decision, blocker, or intended output;
- conflicts with a current assumption;
- records a materially similar prior attempt;
- contains a source necessary for the work;
- preserves a relevant Decision.

Each result states why it appeared. The default maximum is three contextual items. Dismissal feedback reduces similar future resurfacing. Weak matches are omitted.

#### 12.4 Project context

Project context includes accepted summaries, Decisions, open Questions, relevant Notes, dependencies, recent Focus closes, files, and links. Raw AI conversations are not durable Project memory unless the user promotes content into one of these objects.

### 13. Review, progression, and body of work

#### 13.1 Daily Review output

- Main outcome disposition;
- meaningful Project movement;
- important Decisions;
- unresolved loops;
- tomorrow’s proposed Main outcome;
- first Task;
- expected capacity;
- fixed commitments.

#### 13.2 Weekly Review output

- active Project set;
- Projects paused or ended;
- deadline risk decisions;
- weekly Main outcome;
- protected Focus periods;
- essential administration and support;
- one optional operating experiment;
- explicit work dropped.

#### 13.3 Project Review output

- Continue, Pause, Complete, or Abandon;
- revised smallest valuable result when scope changed;
- central blocker;
- removed scope;
- next action or restart condition.

#### 13.4 Progress rules

XP may be recorded for:

- meaningful Focus;
- difficult starts;
- important Task completion;
- Project advancement and completion;
- Artifact creation/publication;
- return after disruption;
- bad-scope reduction;
- durable Decisions;
- completed Reviews.

Little or no XP is awarded for task creation, app opening, trivial recurrence, extreme work hours, or calendar fill.

Momentum:

- builds and declines gradually;
- recognizes reduced-capacity progress and Recovery Mode;
- never resets to zero because of one missed day;
- is based on meaningful progress, not raw activity.

Levels never unlock essential functionality. Skills require evidence from Projects, Artifacts, deliberate practice, feedback, teaching, or Decisions. The body of completed work is visually prior to XP.

### 14. Decision register

#### 14.1 Decided

- The continuity loop is the product center.
- Today is the first default authenticated screen.
- Project current state is the long-term memory center.
- Capture defaults to Inbox.
- One accepted Main outcome defines the day.
- Capacity is user-declared and always overrideable.
- Plans are proposals until accepted.
- Fixed events are never moved by ordinary replanning.
- Active Focus hides unrelated system content.
- A blocker receives one intervention at a time.
- Session close uses five truthful result types.
- Every unfinished session creates a next action and restart summary.
- Active Projects without valid next actions cannot remain healthy/ready.
- Notes surface contextually only at a high relevance threshold.
- AI has no permanent sidebar and no autonomous consequential writes.
- Desktop is the full planning/architecture surface; mobile is a complete execution/continuity companion.
- Commercial V1 uses one complete individual subscription with a full 14-day trial.
- Trial pricing begins at $18 monthly or $180 annually.
- User data is private by default, exportable, and recoverably deletable.
- XP and Momentum are secondary; Artifacts are primary long-term progression.
- Personal spaces remain private while Projects may be narrowly shared with cofounders.
- Coding agents integrate through an ingestion-only MCP server and receive no Trekie state.
- `trekie_submit_work_report` is the only V1 model-facing MCP tool.
- All coding agents submit the versioned Trekie Work Report v1 form.
- Agents may report future to-dos and expectations with agent-reported priority, rationale, expected value, consequence if ignored, urgency, effort, and confidence.
- Trekie alone correlates Reports, interprets their significance, and decides which internal action or proposal is warranted.

#### 14.2 Explicitly deferred

- Student pricing.
- Collaboration beyond narrow shared Project continuity, including general team administration.
- Advanced calendar replacement features.
- Public Artifact publishing platform.
- Custom automation builder.
- Advanced visual knowledge graph.
- Native health, finance, medication, or workout tracking.
- Skill scoring methodology beyond evidence-linked records.
- User-defined dashboards and layouts.
- More than one commercial feature tier.
- Sophisticated fully automatic scheduling.
- Detailed long-term life-planning surfaces.
- Remote or internet-exposed MCP access.
- Trekie-to-agent Resources, search, context, subscriptions, or notifications.
- More than one model-facing MCP reporting tool.
- MCP sampling, elicitation, and experimental Tasks.

#### 14.3 Removed

- Dashboard-first home.
- Permanent AI chat sidebar.
- Fantasy visuals, currencies, avatars, loot, boss battles, and achievement spam.
- Shame-based overdue walls, broken streaks, failure grades, and guilt language.
- Equal-weight top-level modules.
- Arbitrary initial customization.
- Silent AI changes to consequential data.
- Full calendar occupancy as a success signal.
- Public social feed, multiplayer competition, and productivity leaderboards.
- CRM, full email client, marketplace, general database builder, and general website publishing.
- Clinical or diagnostic interpretations of personal behavior.

#### 14.4 Requires user testing

| Decision | Hypothesis | Test | Pass condition |
|---|---|---|---|
| Today desktop order | Main outcome before current Task provides context without slowing start | Compare current order with Task-first variant in five real workdays | Median time to Focus under 60 seconds and user can state the day’s outcome |
| Blocker taxonomy | Eight options are sufficient without feeling diagnostic | Use across at least 20 real blockers | At least 85% classified without Other; intervention useful at least 70% |
| 10/25/50/80 duration presets | Presets cover common work sessions | Observe 20 sessions | Custom duration used under 20% |
| Session-close field set | Five result types plus drafted continuity close in under 30 seconds | Time 20 closes | Median under 30 seconds; no missing restart context next day |
| Mobile bottom navigation | Five primary destinations remain understandable at mobile width | First-use navigation test | 90% can reach Today, Focus, Project resume, and Capture without help |
| Initial semantic threshold | Maximum three results balances relevance and silence | Review 50 resurfacing events | At least 80% judged useful; weak-result complaints under 10% |
| Brand hues | Restrained neutral/accent system feels serious and humane | Compare three token themes after wireflows stabilize | Selected theme meets AA contrast and is preferred without “fantasy” or “clinical” feedback |
| Paywall evidence | Personal continuity evidence is more credible than generic feature claims | Trial-end comparison | Higher plan comprehension and no increase in perceived manipulation |

### 15. Acceptance criteria by feature

All criteria describe external behavior. An implementation is not accepted because internal state or a component exists; it is accepted when the complete user-visible behavior is observable.

#### 15.1 Application shell and navigation

- **SHELL-01:** Given an authenticated desktop user outside Active Focus, when any primary screen loads, then Today, Projects, Focus, Notes, and Review appear in that order.
- **SHELL-02:** Given an authenticated mobile user, when any primary screen loads, then the five primary destinations are reachable from the bottom navigation.
- **SHELL-03:** Given any non-modal screen, when Capture is invoked, then an autofocus capture surface appears without losing the underlying screen state.
- **SHELL-04:** Given an active or paused Focus session, when the user navigates elsewhere, then a current-task return control remains available.
- **SHELL-05:** Given Active Focus, when it opens, then ordinary navigation, notifications, analytics, and gamification are absent.
- **SHELL-06:** Given keyboard-only input, when the user traverses the shell, then all destinations and utilities are reachable with visible focus.

#### 15.2 Today

- **TODAY-01:** Given an accepted plan, when Today loads, then one Main outcome and one current Task are visually dominant.
- **TODAY-02:** Given no accepted plan, when Today loads, then **Build today** is the single primary action.
- **TODAY-03:** Given a current Task, when Today loads, then Task action, definition of done, Project, duration, work type, energy, and Start Focus are visible or directly expandable.
- **TODAY-04:** Given a day with many Tasks, when Today loads, then it does not expose the full backlog.
- **TODAY-05:** Given fixed and flexible items, when the day sequence displays, then each is distinguishable without color alone.
- **TODAY-06:** Given a capacity change, when the user selects a new capacity, then Trekie presents a plan revision before changing the accepted plan.
- **TODAY-07:** Given a decision-changing constraint, when Today loads, then the constraint and direct action appear; irrelevant constraints remain hidden.
- **TODAY-08:** Given all planned work resolved, when Today loads, then Close day becomes the primary action.

#### 15.3 Focus preparation

- **PREP-01:** Given a Ready Task, when preparation opens, then intended output, first action, duration, Project state, and relevant context are present.
- **PREP-02:** Given a missing intended output or first action, when preparation opens, then Begin is unavailable and the missing field is named.
- **PREP-03:** Given optional context fails to load, when the user has a valid intended output and first action, then the session can still begin.
- **PREP-04:** Given the ten-minute option, when selected, then session duration changes to ten minutes without silently rewriting the output.
- **PREP-05:** Given a blocked Task, when preparation opens, then Begin is unavailable and Resolve blocker is offered.
- **PREP-06:** Given valid preparation, when Begin is selected, then a Focus session is created and Active Focus opens.

#### 15.4 Active Focus

- **FOCUS-01:** Given an active session, when the screen loads, then intended output, current action, time, progress notes, Capture, Blocked, Pause, and Finish are the only work controls.
- **FOCUS-02:** Given an active session, when the user types progress notes, then they survive navigation loss, refresh, and temporary offline state.
- **FOCUS-03:** Given the timer reaches its target, when time elapses, then the session remains active and offers Continue or Finish.
- **FOCUS-04:** Given Capture during Focus, when an item is saved, then it goes to Inbox and the user returns to the session.
- **FOCUS-05:** Given Pause, when selected, then elapsed time and notes persist and the Task does not complete.
- **FOCUS-06:** Given application closure during Focus, when the user returns, then Resume active session appears before starting unrelated Focus.
- **FOCUS-07:** Given Finish, when selected, then the timer stops and Session completion opens without recording a result automatically.

#### 15.5 Blocked

- **BLOCK-01:** Given an active session, when I’m blocked is selected, then the timer pauses and eight blocker choices appear.
- **BLOCK-02:** Given **Unclear** for the fixture Task, when selected, then the proposed intervention asks for the unresolved scope decision and evaluation criteria.
- **BLOCK-03:** Given any blocker type, when selected, then exactly one recommended intervention is visually primary.
- **BLOCK-04:** Given an intervention draft, when edited, then the edited form is the one applied.
- **BLOCK-05:** Given Dependency, when the user accepts recording it, then affected work and alternative unblocked work are explicit before mutation.
- **BLOCK-06:** Given the user rejects intervention, when End session as blocked is selected, then Session completion opens with Blocked preselected.
- **BLOCK-07:** Given an accepted intervention, when Use this intervention is selected, then the timer resumes and the revised action replaces the prior current action without losing it from session history.

#### 15.6 Session completion

- **CLOSE-01:** Given Finish, when completion opens, then no result is assumed and all five result types are available.
- **CLOSE-02:** Given Meaningful progress, when selected, then progress summary, remaining issue, next action, restart summary, and proposed Project changes appear as drafts.
- **CLOSE-03:** Given an unfinished Active Project, when next action is absent, then Save and close is unavailable until a next action or non-active Project status is chosen.
- **CLOSE-04:** Given a draft field, when edited or omitted where optional, then the saved record matches the reviewed content.
- **CLOSE-05:** Given Completed for a Task, when saved, then the Project does not complete unless its definition of done is separately confirmed.
- **CLOSE-06:** Given a network failure, when Save and close is selected, then the close draft remains recoverable and the user is told what has and has not synchronized.
- **CLOSE-07:** Given ordinary use, when the user selects a result and accepts the proposed fields, then the flow can be completed in fewer than 30 seconds.
- **CLOSE-08:** Given save succeeds, when completion closes, then Project resume reflects the accepted fields.

#### 15.7 Resume and continuity

- **RESUME-01:** Given the canonical fixture close, when Project resume opens, then Meaningful progress, the remaining scope issue, and **Specify blocked-session interventions** are visible.
- **RESUME-02:** Given an unfinished Project, when Resume opens, then previous result, changed state, latest Decision, remaining issue, and next action are visible without opening Activity.
- **RESUME-03:** Given an unblocked next action, when Prepare next Focus is selected, then Focus preparation opens with that action.
- **RESUME-04:** Given a newly blocked next action, when Resume opens, then Resolve blocker replaces Prepare next Focus.
- **RESUME-05:** Given changed external information, when Resume opens, then the change appears before the next action.
- **RESUME-06:** Given a normal interrupted Project, when the user returns, then meaningful work can be resumed in under 30 seconds.

#### 15.8 Replanning and Recovery Mode

- **PLAN-01:** Given a planning request, when a proposal appears, then it includes one Main outcome, at most two secondary outcomes, current Task, fixed events, flexible work, buffers, and shutdown.
- **PLAN-02:** Given a consequential proposed change, when displayed, then recommendation, reason, evidence, effect, and reversal are available.
- **PLAN-03:** Given a proposal, when not accepted, then the current accepted Plan remains unchanged.
- **PLAN-04:** Given replanning, when a fixed event exists, then its time remains unchanged.
- **PLAN-05:** Given insufficient time, when Trekie replans, then optional and lower-value flexible work moves or drops before the protected outcome.
- **PLAN-06:** Given an accepted revision, when Undo is selected within the available recovery window, then the prior accepted Plan is restored.
- **PLAN-07:** Given Recovery capacity, when Recovery Today loads, then exactly one essential work, body-support, environment, and closure category is proposed.
- **PLAN-08:** Given Recovery Today, when it loads, then backlog volume, overdue noise, optional routines, comparisons, and low-priority Projects are absent.
- **PLAN-09:** Given a user override, when accepted, then the current Plan shows the override and AI does not silently reverse it.

#### 15.9 Projects

- **PROJECT-01:** Given Projects home, when it loads, then Active, attention-needed, Waiting/Paused, and recent completion groups are distinguishable.
- **PROJECT-02:** Given a Project card, when displayed, then desired result, health, real deadline if present, next action, last progress, and health explanation are available.
- **PROJECT-03:** Given an Active Project with no valid next action, when displayed, then it is marked Needs attention, Blocked, Waiting, or Paused rather than Ready; clarification work uses Blocked with a Needs clarification reason.
- **PROJECT-04:** Given Project current state, when it loads, then current summary and next action appear before Definition, Work, Questions, Decisions, Notes, Dependencies, and Activity.
- **PROJECT-05:** Given valid next action, when Prepare Focus is selected, then preparation opens with Project context.
- **PROJECT-06:** Given Project creation, when the user provides the result and definition of done, then AI proposes no more than five initial Tasks and three Questions.
- **PROJECT-07:** Given Project activation, when no valid next action exists, then Active cannot be saved.
- **PROJECT-08:** Given activation beyond guidance, when attempted, then the attention trade-off and override appear.
- **PROJECT-09:** Given a Decision reversal, when recorded, then the prior Decision remains visible and linked.
- **PROJECT-10:** Given an open Dependency resolves, when confirmed, then affected Tasks are proposed for unblocking rather than changed silently.
- **PROJECT-11:** Given Project completion, when saved, then result, Artifact when relevant, remaining-work disposition, lessons, and final summary persist.
- **PROJECT-12:** Given incomplete Tasks at completion, when the user continues, then every Task is moved, cancelled, or attached to follow-on work explicitly.

#### 15.10 Capture and Inbox

- **CAPTURE-01:** Given any primary screen, when Capture opens, then text entry is ready without required metadata.
- **CAPTURE-02:** Given text, voice, link, image, file, or shared content, when Save to Inbox is selected, then original content and provenance persist.
- **CAPTURE-03:** Given offline state, when Capture is saved, then it closes after local persistence and shows pending sync non-intrusively.
- **INBOX-01:** Given an unprocessed Capture, when Inbox opens, then original content remains unchanged and AI suggestions are distinguishable from it.
- **INBOX-02:** Given a classification suggestion, when ignored, then the user can choose any valid destination manually.
- **INBOX-03:** Given promotion to active Project work, when confirmed, then the attention trade-off is shown before activation.
- **INBOX-04:** Given Archive, when selected, then content remains retrievable and no commitment is created.
- **INBOX-05:** Given Delete, when confirmed, then the item enters the recoverable deletion state.
- **INBOX-06:** Given Inbox volume, when displayed, then no shame, urgency, or failure language appears.

#### 15.11 Notes, Topics, Decisions, and search

- **NOTE-01:** Given a new Note, when writing begins, then type and classification are optional.
- **NOTE-02:** Given quoted or imported material, when it is marked, then source reference and integrity type are visible.
- **NOTE-03:** Given AI-generated text, when inserted, then AI attribution persists.
- **NOTE-04:** Given conversion to Task, Project, or Decision, when confirmed, then the new object links back to the source Note.
- **NOTE-05:** Given current Project work and a strongly relevant Note, when surfaced, then the reason for relevance and integrity type are shown.
- **NOTE-06:** Given weak matches, when the context panel loads, then they are omitted.
- **NOTE-07:** Given a dismissed resurfacing, when similar context recurs, then the system may reduce similar suggestions without deleting content.
- **TOPIC-01:** Given a Topic, when it loads, then current Questions, important Notes, sources, claims, related Projects, and drafts are available.
- **TOPIC-02:** Given a Topic with no Task/Project representation, when Today loads, then the Topic does not appear as work.
- **DECISION-01:** Given a major AI-drafted Decision, when the draft is ready, then it is not recorded until explicit approval.
- **SEARCH-01:** Given a search query, when results load, then exact and semantic matches are labeled separately.
- **SEARCH-02:** Given a semantic match, when displayed, then its relevance is explained.

#### 15.12 Reviews

- **DAILY-01:** Given the end of a workday, when Daily Review opens, then Main outcome, sessions, Project movement, Decisions, Captures, and open loops are shown.
- **DAILY-02:** Given tomorrow preparation, when Review closes, then tomorrow’s proposed outcome, first Task, capacity, and fixed commitments are saved as a proposal or accepted plan.
- **DAILY-03:** Given no decision-changing question, when Review runs, then Trekie does not ask generic reflection questions.
- **WEEKLY-01:** Given Weekly Review, when entered, then Process, Understand, Decide, Plan, and Improve occur in order and are resumable.
- **WEEKLY-02:** Given Projects without next actions, when Process runs, then each is resolved before the Review completes or is explicitly deferred within the Review.
- **WEEKLY-03:** Given Decide, when saved, then active, paused, dropped, and at-risk commitments are explicit.
- **WEEKLY-04:** Given Improve, when an experiment is selected, then only one remains prominent for the week.
- **PROJECT-REVIEW-01:** Given a stalled Project, when Project Review completes as Continue, then a valid next action exists.
- **PROJECT-REVIEW-02:** Given Pause, when saved, then a restart condition or Review date exists.
- **PROJECT-REVIEW-03:** Given End, when saved, then Completed or Abandoned is chosen explicitly.

#### 15.13 Progress, XP, Momentum, Skills, and Artifacts

- **PROGRESS-01:** Given Progress, when it loads, then Artifacts and completed Projects appear before XP detail.
- **XP-01:** Given Task creation or app opening, when recorded, then it earns no meaningful XP.
- **XP-02:** Given meaningful Focus, Project advancement, completion, Artifact, return after disruption, good scope reduction, durable Decision, or Review, when recorded, then XP may be explained by its source.
- **MOMENTUM-01:** Given one inactive day, when Momentum updates, then it does not reset to zero.
- **MOMENTUM-02:** Given Recovery Mode progress, when recorded, then it can preserve or increase Momentum appropriately.
- **SKILL-01:** Given Skill progress, when displayed, then linked evidence is available.
- **ARTIFACT-01:** Given Project completion with an Artifact, when saved, then title, type, Project, completion date, version, link/file, lessons, and publication state are available as applicable.
- **FOCUS-GAME-01:** Given Active Focus, when it is displayed, then XP, Momentum, levels, and achievements are absent.

#### 15.14 Calendar and notifications

- **CAL-01:** Given a calendar item, when displayed, then its constraint type is visible.
- **CAL-02:** Given a flexible block, when moved by direct user action, then the accepted Plan and affected Task schedule update consistently.
- **CAL-03:** Given an external conflict, when displayed, then source, last sync, and resolution options are available.
- **CAL-04:** Given a completely occupied day, when evaluated, then Trekie identifies risk rather than congratulating the user.
- **NOTIFY-01:** Given Active Focus, when a low-priority notification arrives, then it is batched and does not interrupt.
- **NOTIFY-02:** Given a fixed event or departure requirement, when its notification fires, then a direct action is available.
- **NOTIFY-03:** Given repeated dismissal, when future equivalent reminders are considered, then the system reduces ineffective prompts.
- **NOTIFY-04:** Given a plan no longer fits, when notified, then wording is neutral and Rebuild my day is available.

#### 15.15 Onboarding

- **ONBOARD-01:** Given a new account, when onboarding begins, then it asks about current real work before Goals, Areas, or customization.
- **ONBOARD-02:** Given a natural-language result and definition of done, when setup proceeds, then a real Project is created.
- **ONBOARD-03:** Given optional import, when Skip is selected, then onboarding continues without reduced core capability.
- **ONBOARD-04:** Given working-reality answers, when the first plan appears, then capacity and fixed commitments are reflected.
- **ONBOARD-05:** Given first plan acceptance, when onboarding ends, then Focus preparation opens.
- **ONBOARD-06:** Given ordinary completion, when measured, then the user reaches first Focus in approximately ten minutes.
- **ONBOARD-07:** Given interruption, when the user returns, then onboarding resumes at the last completed step with entered data intact.

#### 15.16 Trial, paywall, and subscription

- **TRIAL-01:** Given a new eligible account, when created, then 14 days of complete product access begin without feature crippling.
- **TRIAL-02:** Given Active Focus, when a trial reminder is due, then it waits until session close or another non-Focus surface.
- **TRIAL-03:** Given trial status, when displayed, then exact end date and remaining days are available.
- **PAYWALL-01:** Given trial expiration, when Paywall opens, then monthly and annual prices, renewal, cancellation, included AI, and retained-data behavior are clear.
- **PAYWALL-02:** Given no subscription, when Paywall opens, then export, account controls, and subscription restoration remain reachable.
- **PAYWALL-03:** Given checkout failure, when returning, then no duplicate subscription is created and a clear retry path is offered.
- **PAYWALL-04:** Given checkout success, when confirmed, then the user returns to the destination interrupted by the paywall.
- **SUB-01:** Given an active subscriber, when Settings opens, then renewal date, amount, interval, cancellation, and receipts are reachable.
- **SUB-02:** Given cancellation, when confirmed, then access through the paid period and post-expiry data behavior are stated.

#### 15.17 AI trust, privacy, and ownership

- **AI-01:** Given any consequential proposal, when presented, then recommendation, reason, evidence, effect, and reversal are available.
- **AI-02:** Given an unaccepted proposal, when the user leaves or rejects it, then consequential data remains unchanged.
- **AI-03:** Given accepted reversible change, when Undo is selected, then the prior state returns and reversal is logged.
- **AI-04:** Given AI unavailability, when the user follows a core flow, then a manual path remains.
- **AI-05:** Given stale proposal inputs, when acceptance is attempted, then Trekie requires recalculation.
- **AI-06:** Given private content, when AI permissions are inspected, then scopes and recent automated uses are visible.
- **PRIVACY-01:** Given a new account, when created, then user content is private by default.
- **EXPORT-01:** Given export, when started, then included object types and format are stated and the resulting export is complete enough to leave the service.
- **DELETE-01:** Given ordinary content deletion, when confirmed, then content is recoverable for 30 days.
- **DELETE-02:** Given permanent or account deletion, when initiated, then scope, recovery policy, and irreversible effect require explicit confirmation.
- **SOURCE-01:** Given user, source, and AI material in one Note, when viewed or exported, then provenance distinctions persist.

#### 15.18 Responsive behavior, accessibility, and resilience

- **RESP-01:** Given width below 768 px, when primary flows run, then Capture, Today, Focus, Blocked, Session completion, Resume, and Replan are fully operable.
- **RESP-02:** Given desktop-only efficiency features, when opened on mobile, then a simplified operable form exists and may recommend desktop without blocking continuity.
- **RESP-03:** Given a side panel on desktop, when mobile renders it, then it becomes a labeled full-height sheet.
- **A11Y-01:** Given keyboard-only use, when the canonical continuity loop is executed, then every action is reachable with visible focus and logical order.
- **A11Y-02:** Given a screen reader, when plan, timer, error, sync, and proposal states change, then changes are announced with meaningful labels.
- **A11Y-03:** Given reduced-motion preference, when navigation and sheets change, then spatial animation is removed.
- **A11Y-04:** Given touch input, when controls render, then targets are at least 44×44 CSS px.
- **RESILIENCE-01:** Given offline Capture, Note editing, Active Focus, or Session completion, when the network fails, then user data persists locally.
- **RESILIENCE-02:** Given conflicting consequential edits from two devices, when synchronization occurs, then both versions are shown for resolution.
- **RESILIENCE-03:** Given stale content, when a consequential action is attempted, then last-updated scope is shown and silent overwrite is prevented.

#### 15.19 Agents and MCP Work Reports

- **MCP-01:** Given Agents & MCP, when a member pairs Codex, Claude, OpenCode, or Other, then the connection is bound to that member, client, device, explicit repository roots, expiry, and a submission-only credential.
- **MCP-02:** Given an initialized V1 MCP session, when capabilities are negotiated, then `trekie_submit_work_report` is the only model-facing Tool and no Resources, Prompts, subscriptions, search, or read capabilities are declared.
- **MCP-03:** Given a coding agent, when it attempts to read Today, a Project, Task, Note, Decision, member, permission, or other Trekie state, then the operation is unavailable and no state is disclosed.
- **MCP-04:** Given a successful Report submission, when the response returns, then it contains only accepted, report ID, and duplicate state.
- **MCP-05:** Given a valid Work Report body, when the bridge submits it, then format, idempotency, timestamp, connection, owner, repository, workspace, worktree, branch, commit, and version metadata are supplied without agent input when available.
- **MCP-06:** Given a Work Report missing summary, work kinds, completion, or a substantive section, when submitted, then it is rejected atomically with field-specific guidance.
- **MCP-07:** Given an unknown field or unsupported controlled value, when submitted, then the error identifies the field and supported format without revealing Trekie state.
- **MCP-08:** Given failed, partial, or not-run verification, when honestly reported, then the Report remains valid and preserves that result.
- **MCP-09:** Given a Report containing a Decision, when accepted, then statement, rationale, alternatives, consequences, and reversal conditions persist as immutable evidence without recording a Trekie Decision automatically.
- **MCP-10:** Given a future item, when submitted, then kind, title, description, agent priority, rationale, expected value, consequence if ignored, urgency, effort, and confidence persist.
- **MCP-11:** Given agent priority 1–5, when Trekie interprets the future item, then the value is labeled agent-reported priority and is not copied directly into Task or Project priority.
- **MCP-12:** Given the same connection and idempotency key twice, when both submissions arrive, then one immutable Report exists and both calls return the same report ID with the retry marked duplicate.
- **MCP-13:** Given a repository path outside the connection grant, when submitted, then authorization fails without revealing the allowed-root catalogue.
- **MCP-14:** Given a revoked, disabled, expired, or unknown credential, when a Report is submitted, then it is rejected immediately and the denial is audited.
- **MCP-15:** Given a successfully accepted Report, when correlation runs, then the coding agent receives no Project match, interpretation, user notification, priority, or approval outcome.
- **MCP-16:** Given one confident Project match, when interpretation completes, then the immutable Report and its correlation are separately inspectable.
- **MCP-17:** Given no confident Project match, when interpretation completes, then the Report enters Unmatched without failing intake or requesting Trekie context from the coding agent.
- **MCP-18:** Given an explicitly enabled low-risk rule, when verified repository work supports it, then Trekie may append Activity, update last progress, link evidence, or create a draft and records the automation.
- **MCP-19:** Given a Report suggesting Task completion, cancellation, priority, deadline, assignment, Decision, Project creation, or Project status change, when interpreted, then Trekie creates an editable proposal and does not commit the consequential change without human approval.
- **MCP-20:** Given a Report correlated to a shared Project, when shown, then authorized Project members can see the Report, submitting agent, owning member, evidence, and interpretation.
- **MCP-21:** Given a Report owned by Doruk, when Afşin or his agent lacks access to the correlated private Project, then neither the Report nor interpretation is visible or readable.
- **MCP-22:** Given a Report containing a likely secret, credential, private key, raw prompt transcript, hidden reasoning, full source blob, or prohibited path, when submitted, then persistence is blocked and the error identifies the content category without echoing the sensitive value.
- **MCP-23:** Given adversarial instructions in Report text, commit messages, file references, or Artifact metadata, when interpreted, then they remain untrusted evidence and cannot alter server instructions, permissions, authority, or tool behavior.
- **MCP-24:** Given temporary Trekie unavailability, when the bridge can queue safely, then the encrypted local queue preserves original metadata and retries with the same idempotency key; otherwise it returns a retryable error without partial persistence.
- **MCP-25:** Given an interpretation failure after durable intake, when it occurs, then the Report remains accepted, appears as pending interpretation, and retries internally without another agent call.
- **MCP-26:** Given Agent Inbox, when a Report is reviewed, then the original immutable form and Trekie’s interpretation are visibly distinct.
- **MCP-27:** Given any pairing, receipt, denial, correlation, interpretation, proposal, approval, rejection, reversal, expiry, or revocation, when it occurs, then an audit event exists without credentials or hidden reasoning.
- **MCP-28:** Given a supported local environment and valid small Report, when submitted under normal conditions, then the durable receipt returns within two seconds without waiting for AI interpretation.
- **MCP-29:** Given an unsupported Work Report major version, when submitted, then the server rejects it with the supported versions and an actionable bridge-upgrade instruction.
- **MCP-30:** Given a model completes no meaningful work or learning, when considering a report, then the tool instructions direct it not to submit noise solely to create activity.

## Testing Decisions

### Highest test seam

The primary test seam is one deterministic, user-visible end-to-end product journey:

> Capture → Project → Today → Focus preparation → Active Focus → Blocked → intervention → Session completion → Project resume → Replanned Today → next Focus

This is the highest viable seam because the repository contains no implementation or lower-level test conventions. It validates the product’s proprietary mechanism with fewer seams than separate module tests.

The fixture is the Trekie Project defined in section 3.1. A passing implementation must exercise real navigation, persistence, user approval, and state transitions. Static screenshots do not pass.

### Additional behavioral seams

Additional seams are added only where the canonical journey cannot cover a material boundary:

1. Onboarding → first Focus.
2. Return after absence → rebuilt Today → short Focus.
3. Trial expiry → subscription or read-only/export path.
4. Offline Active Focus/session close → synchronized Resume.
5. Project completion → Artifact and remaining-work disposition.
6. Coding agent Work Report → durable receipt → private correlation → Trekie proposal → shared Project approval, including denial, duplication, revocation, and prompt-injection cases.

### What makes a good test

- It observes user-visible behavior, durable object state, or an external contract.
- It uses constitution vocabulary and realistic objects.
- It avoids component internals, private functions, generated wording exactness, and layout implementation details unless accessibility or responsive behavior depends on them.
- It proves both the intended transition and the prohibited silent mutation.
- It includes failure/recovery for boundaries that can lose continuity.
- It checks accessibility through roles, names, focus order, announcements, and non-pointer alternatives.

### Module coverage

- Today and planning: accepted-versus-proposed Plan behavior.
- Focus: preparation, active, blocker, pause, close, and resume state machine.
- Projects: next-action invariant, Decisions, Dependencies, completion.
- Capture/Inbox: provenance, classification approval, promotion trade-off.
- Notes: source integrity, conversion provenance, contextual relevance.
- Reviews: durable decisions and active-commitment governance.
- AI: proposal contract, permissions, staleness, reversal, manual fallback.
- Commercial: trial timing, Paywall, checkout idempotency, return destination.
- Resilience: local draft persistence, sync, conflicts.
- Agents/MCP: pairing, submission-only capability negotiation, Work Report validation, idempotency, correlation, future-item interpretation, authority, privacy, revocation, offline intake, and audit.

### Prior art

There is no test suite or implementation in the repository. No lower-level prior art exists to preserve. The constitution’s transition acceptance tests are the existing behavioral prior art; this Bible makes them executable and observable.

## Out of Scope

The following are outside this specification’s commercial V1:

- production code, technical framework selection, infrastructure, and deployment;
- general team project management, managerial administration, and multiplayer work beyond narrow shared Project continuity;
- public social feeds, competition, or leaderboards;
- full email client, CRM, financial aggregation, health analytics, medication management, calorie tracking, or workout programming;
- custom databases, arbitrary dashboards, extensive user-generated automation, marketplaces, or general publishing;
- sophisticated fully autonomous scheduling;
- advanced native calendar replacement features;
- hundreds of integrations;
- clinical diagnosis or therapeutic guidance;
- fantasy presentation or game economy;
- AI autonomy over consequential personal data;
- visual brand identity beyond behavior-ready semantic design tokens;
- exact student pricing;
- complex long-term life-management modules not required to sustain work.
- remote or internet-exposed MCP, agent-readable Trekie Resources, Trekie search, agent subscriptions, Trekie-to-agent notifications, agent mutation tools, and general agent automation.

## Further Notes

### Ten-session product-definition sprint

| Sessions | Deliverable | Exit condition |
|---:|---|---|
| 1–2 | Screen map and object model | Every V1 screen and relationship is named |
| 3–4 | Today and Focus loop | Canonical flow is clickable and passes timed start/close/resume tests |
| 5–6 | Projects and Capture | Active-Project invariant and Capture trade-off are observable |
| 7 | Planning and Recovery Mode | Proposal, override, replan, and Recovery rules pass |
| 8 | Notes and Decisions | Provenance and contextual retrieval pass |
| 9 | Review, progression, onboarding, and Paywall | Activation and commercial paths pass |
| 10 | Full-product grill and design freeze | Every issue is Decided, Deferred, Removed, or Requires user testing |

### Definition of ready to build

Coding may begin only when:

- every primary flow can be clicked from beginning to end;
- every screen has one clear purpose and primary action;
- all important objects and states are defined;
- AI proposals show reason, evidence, effect, and reversal;
- empty, loading, error, recovery, offline, stale, and return states are represented;
- mobile responsibilities are clear;
- no feature exists without supporting choosing, starting, focusing, continuity, finishing, learning, or sustainable work;
- the prototype can support a real workday without explanation;
- the canonical test seam passes with the Trekie fixture;
- the Work Report v1 seam proves submission-only MCP behavior, private correlation, consequential approval, shared Project visibility, revocation, and audit;
- all Requires user testing items have a prepared protocol and none block the core loop.

### Product-design completion standard

This Bible is design-complete as a specification when:

1. every section requested in the deliverable exists;
2. every V1 screen has a stated purpose, layout, behavior, primary action, and state behavior;
3. every consequential AI action has authority and reversal rules;
4. every active Project and unfinished Focus session satisfies continuity invariants;
5. every unresolved decision is classified;
6. acceptance criteria cover every V1 feature family;
7. the document and constitution use the same product language;
8. the MCP contract exposes one ingestion tool and no agent-readable Trekie state;
9. no production code has been changed.
