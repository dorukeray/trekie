# Data model and object relationships

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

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

