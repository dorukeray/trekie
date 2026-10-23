# Define Agent-native planning and prioritization

Type: grilling
Status: resolved
Blocked by: 02, 03

## Question

How should Trekie turn Goals, Projects, Todos, dependencies, deadlines, calendar constraints, capacity, and recent progress into priorities and plans when Agents maintain the model and the User should not complete daily planning forms?

The answer must preserve ADHD-friendly clarity, realistic workload, direct overrides, and explicit trade-offs without retaining Today as a text-heavy approval ritual or Focus as an execution mode.

## Answer

Trekie treats planning as an Agent-maintained projection of Work state, not as a daily human ritual. A `Plan` is a versioned temporal snapshot of selected, protected, moved, and omitted work. `Today` is the compact visual projection of the latest Plan plus current commitments and Calendar events. Neither replaces the canonical Goals, Projects, Todos, Dependencies, or Decisions.

### Inputs and meaning

The planner reads only authorized structured state and source-owned constraints:

- Goal alignment, Project lifecycle, current Todo state, valid next actions, Dependencies, Conditions, priority, target dates, and real Due dates.
- Calendar events and other scheduling constraints without copying source activity into Trekie.
- Recent Activity, References, Deliverables, and Agent evidence that indicate progress, completion, waiting, or a changed commitment.
- Private capacity signals when available. Capacity is optional, private, and adjustable with a small choice such as lighter, normal, or more; a User never completes a daily capacity form.
- Explicit User Intent and direct overrides. These are stronger than Agent inference within their scope and remain inspectable as Plan decisions.

Priority remains a coarse attention signal (`none`, `low`, `medium`, `high`, `urgent`), separate from manual order and derived scheduling. Trekie never exposes a productivity score or pretends that one numeric ranking explains a human trade-off.

### Planning order

The planner applies these constraints in order, then uses transparent tie-breakers:

1. Protect real Due-date commitments and externally constrained work. A plan may surface risk but cannot silently move a Due date or external event.
2. Keep active Projects executable. Every active Project must have exactly one valid next action; blocked or missing next actions become a visible Condition, Question, or Agent suggestion rather than disappearing from the plan.
3. Respect Dependencies and current Conditions. Work that unblocks a committed Project takes precedence over attractive but non-executable work.
4. Preserve already-started commitments and clear evidence-backed progress while avoiding duplicate or obsolete work.
5. Advance the most relevant Goal and Project according to explicit priority, target date, User Intent, and recent evidence.
6. Fit the result to Calendar constraints and private capacity, minimizing context switching and avoiding a plan that exceeds realistic available work.

The planner exposes the reason for a selection as a compact set of factors such as `due soon`, `unblocks Project`, `already in progress`, `fits today`, or `waiting on`. It does not produce a long narrative explanation or a hidden confidence score presented as truth.

### Today projection

Today shows only executable work and exceptions:

- **Now:** exactly one recommended current Todo with its Project, Condition, target or Due date, and one primary action.
- **Next up:** a short ordered list of the work most likely to follow, not the entire backlog.
- **Needs you:** approvals, unresolved Questions, stale/conflicting changes, and bounded trade-offs that cannot be safely resolved by the Agent.
- **Constraints:** only the Calendar or capacity facts that explain a visible planning choice.

Finished, blocked, waiting, archived, and non-executable work remains discoverable in its Project or Goal but does not flood Today. There is no Focus launcher, session timer, session-close form, or text-heavy daily review.

### Automatic replanning and revision history

An Agent may regenerate a Plan when Work evidence arrives, a Todo is completed or blocked, a Dependency changes, a Calendar event changes, a new Intent is captured, or capacity changes. Replanning updates the derived Today projection and creates a new Plan revision; the prior accepted revision remains recoverable for comparison and Undo.

Routine selection and ordering changes are reversible local maintenance. A material reordering, omission, or bulk restructuring is included in the compact Agent-change digest. The Agent must not silently mutate the underlying commitment while making a plan: lifecycle, Owner, Assignee, real Due date, sharing, external scheduling, abandonment, deletion, and other consequential changes follow the authority and Approval rules from [ticket 03](./03-define-standing-agent-authority.md).

If a new constraint makes the current Plan impossible, Trekie presents the smallest bounded trade-off: what cannot fit, which commitment is protected, what would move, and the available actions. The User chooses with a direct action such as protect, move, keep, or approve; no written explanation is required. An irreversible, external, shared, privacy-sensitive, financial, deadline, or abandonment change becomes a Change request in Needs you.

### Direct User overrides

Every ordinary planning override is available without typing:

- Move a Todo up or down, choose `Now`, protect it, or move it out of Today.
- Set or change the coarse Priority, target, or capacity choice through direct controls.
- Accept a recommended Project/Todo order, undo the last Agent change, or release an earlier pin/protection.

An override creates a visible Plan revision or scoped Plan preference with provenance. Trekie does not silently generalize one override into a global preference. Temporary choices expire when their bounded condition is met, such as completion, a changed Due date, or the end of the relevant planning window; persistent changes remain directly editable.

### Continuity and failure states

- **Blocked:** keep the blocked work visible with its Condition, dependency, and one suggested intervention or Question; never replace it with an invented executable action.
- **Over capacity:** show the shortfall and the smallest set of protected-versus-moved choices; never shame the User or silently drop commitments.
- **Stale Plan:** mark the revision stale, re-evaluate against current revisions, and preserve the prior plan for recovery.
- **No executable work:** show a calm empty state and a direct way to inspect Projects or submit one optional Intent; do not manufacture work to fill Today.
- **Offline or missing evidence:** retain the last known Plan with freshness state, allow safe local inspection/ordering, and defer changes that require current authority or external state.

This makes planning mostly programmatic while leaving the User a clear Now, a short Next, visible constraints, direct overrides, and a small decision surface. It preserves realistic work and explicit trade-offs without recreating daily planning bureaucracy.
