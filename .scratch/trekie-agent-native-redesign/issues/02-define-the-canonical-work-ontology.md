# Define the canonical work ontology

Type: grilling
Status: resolved
Blocked by: 01

## Question

What are Trekie V2's canonical user-facing work objects and relationships—such as Initiative, Project, Goal, Todo, Milestone, Decision, Dependency, Person, Team, Artifact, and Activity—and which V1 entities should remain first-class, collapse into another object, become derived views/events, or disappear?

The answer must resolve overloaded language such as Project versus Initiative and Task versus Todo, and must remove Focus, Note, Topic, Session close, and other ritual-specific objects unless a distinct indispensable domain meaning remains.

## Answer

Trekie V2 uses a small typed ontology rather than generic blocks or ritual-specific records. The canonical language is also recorded in [`CONTEXT.md`](../../../CONTEXT.md).

### Canonical structure

- **Identity and authority:** Workspace, Person, Team, Agent, User, Owner, Assignee, and Standing authority.
- **Work objects:** Goal, Project, Milestone, Todo, Question, Decision, and Deliverable.
- **Supporting records:** Intent, Comment, Reference, Activity, Plan, Calendar event, and Change request.
- **Structural helpers:** Section, Tag, Recurrence, Custom property, Dependency, Evidence, and other typed Work relationships.
- **Derived projections:** Inbox, Today, Condition, progress, Agent summaries, Project updates, and exception digests. These are computed from authoritative state, not maintained as duplicate Work objects.

Goals are flat higher desired future states. A Project is a finite, non-nesting effort that may link to one primary Goal and additional secondary Goals. Milestones and Sections belong to Projects and may group Todos. A Todo may stand alone or belong to exactly one Project, with at most one level of child Todos. Questions and Decisions always belong to exactly one Project. A Question may resolve into a Decision; a Decision may also be recorded without a preceding Question. A Deliverable records an intended or produced Project output while its detailed content may remain in a source tool.

### Lifecycles and conditions

Lifecycle records durable progression; Condition is current operational truth derived from state. Archive is a separate visibility choice, and deletion is recoverable.

| Object | Lifecycle |
| --- | --- |
| Goal | Draft, Active, Paused, Achieved, Dropped |
| Project | Draft, Planned, Active, Paused, Completed, Cancelled |
| Milestone | Open, Reached, Cancelled |
| Todo | Open, In progress, Done, Cancelled |
| Question | Open, Resolved, Dropped |
| Deliverable | Planned, In progress, Complete, Cancelled |

Ready, Blocked, Waiting, At risk, Stale, and Overdue are derived Conditions rather than competing lifecycle states. Investigating a Question is Activity or a derived Condition. Delivery, publication, acceptance, and visibility are separate from Deliverable lifecycle.

A Decision is immutable once recorded. A proposed or draft decision is a Change request, not a Decision. Correction, reversal, or supersession creates a linked Decision and preserves history.

### Shared structure and lightweight creation

Every Work object carries stable identity, type, title, lifecycle, origin, timestamps, revision, visibility, archive state, and recoverable deletion state. Owner, assignee, tags, priority, dates, description, relationships, effort, and custom properties are optional where their object semantics allow it. Condition is derived rather than manually maintained.

- Priority is none, low, medium, high, or urgent; manual ordering is separate.
- Start date means eligible or expected start. Target date is internal intent. Due date is an external or consequential commitment. Scheduled time remains separate.
- Goals and Projects have one accountable human Owner. Todos have one Assignee, which may be a User, collaborator, or Agent. An Agent is never the moral or legal owner.
- Optional Todo effort uses rough ranges: under 15 minutes, 15–30 minutes, 30–60 minutes, 1–2 hours, half-day, day, or multi-day.
- Custom properties are typed: text, number, boolean, date, select, person, or relation. They remain optional unless deliberately governed otherwise.
- Description is optional rich text, visually secondary, and never a required brief or embedded document.

A Project can be created as a title-only Draft. Activation requires a concise outcome and either a ready Todo or an explicit blocking reason. A Todo requires only one actionable title; Agents may infer and maintain optional structure. Completing a Project depends on its outcome, not every Todo being Done. Remaining Todos receive an explicit, compact disposition: move, cancel, or retain.

### Relationships, evidence, and history

Work relationships are typed and provenance-carrying: depends on, blocks, related to, supports, produces, supersedes, evidenced by, and expanded from. A Dependency is a relationship—not a Work object—and may target another Work object, Person, Agent, or external Reference with operational metadata.

References point to externally owned documents, commits, messages, calendar records, files, URLs, and source records. Evidence is the typed relationship explaining how a Reference supports Work or a Decision. Activity is an immutable event. Comments are contextual and threaded on Work objects; there is no global chat or Notes system.

Every Agent mutation records actor, source, authority, timestamp, and prior value. Inferred fields may also carry confidence and evidence. Converting or expanding work creates a linked target object and preserves the original and its history rather than changing its type in place. No deletion cascades through linked work; child and historical disposition is explicit.

### Agent-native projections

Incoming material is translated directly into typed Work state when safe. If classification or authority is unresolved, it persists as Intent and appears in the dynamic Inbox exception queue. There is no compulsory Capture-processing workflow.

Plan is a versioned, Agent-generated temporal snapshot. Today is a visual projection of current commitments, calendar constraints, and the latest Plan—not an object or ritual. Calendar event is a first-class scheduling record but not a Work object. Recurrence is a rule or template that creates repeated Todos or Projects, not a Routine object.

Agents may provisionally create Draft or Planned Projects, Open Todos, Sections, Tags, References, Questions, Comments, and relationships, and maintain derived Conditions, rough estimates, target dates, Activity, and summaries. The exact authority boundary for activation, completion, deadlines, deletion, sharing, and external effects is deferred to [Define standing Agent authority](./03-define-standing-agent-authority.md).

### V1 disposition

The following disappear as canonical V2 objects or product rituals: Initiative, Area, Workstream, Task terminology, Next Action, Focus, Focus Session, Session close, Blocker, Capture, Note, Topic, Review, Routine, Artifact terminology, XP, Momentum, Level, Skill, AI Proposal, Work Report, and native Page or Document.

Their useful information is retained through the canonical model: Todo replaces Task and Next Action; Deliverable replaces Artifact; Change request replaces AI Proposal; Work Reports decompose into References, Evidence, Activity, and provenance; Agent-maintained state and compact projections replace Focus, Reviews, Capture processing, and manual Project updates. Progress is derived visually from Goals, Projects, Deliverables, Todos, and Activity rather than stored as a gamification subsystem.
