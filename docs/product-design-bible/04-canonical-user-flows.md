# Canonical user flows

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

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

