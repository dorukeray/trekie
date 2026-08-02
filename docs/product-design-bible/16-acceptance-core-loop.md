# Acceptance criteria: core loop

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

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

