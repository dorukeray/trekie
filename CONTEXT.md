# Trekie

Trekie is an all-in-one, agent-native work management system for ADHD and neurodivergent people. It preserves structured life and productivity state so Agents can perform most management work while the User sees, steers, and edits that state through a visual application.

## Language

**User**:
The person whose intent, judgment, attention, and authority Trekie serves.
_Avoid_: Employee, operator, account

**Workspace**:
The privacy, data, customization, and authority boundary containing a User's or Team's Trekie state.
_Avoid_: Account, Project group, organization chart

**Person**:
A human identity that may own Goals and Projects, receive Todo assignments, participate in Teams, and communicate through Comments.
_Avoid_: User account, Agent, resource

**Team**:
An optional group of People and Agents inside a Workspace used for collaboration and access boundaries.
_Avoid_: Workspace, Area, Tag

**Agent**:
A built-in or external software actor that may read and change permitted Work state within explicitly delegated authority.
_Avoid_: Chatbot, automatic user

**Agent-native**:
A product model in which Agents perform most routine organization, reasoning, and state maintenance programmatically while the human interface remains fully inspectable and directly editable.
_Avoid_: Chat-first, AI-assisted form filling

**Delegated operator**:
An Agent trusted to maintain Work state inside a defined, revocable authority boundary without requesting approval for every individual change.
_Avoid_: Autonomous manager, assistant

**Standing authority**:
A durable and revocable grant giving one Agent explicit read or mutation Capabilities within an Authority scope and stated constraints, without case-by-case approval.
_Avoid_: Blanket permission, full access

**Capability**:
A named kind of Work-state access or action that may be granted to an Agent independently for reading, creating, changing, transitioning, or acting.
_Avoid_: Role name, implied access, vague autonomy

**Authority scope**:
The explicit Workspace, Team, Goal, Project, or selected Work-object boundary within which an Agent's granted Capabilities apply, including any declared inheritance.
_Avoid_: Global access by default, inferred relevance

**Authority preset**:
An editable bundle of recommended Capabilities, scope, and constraints used to create Standing authority without itself granting access.
_Avoid_: Fixed role, hidden permission set

**Mutation lane**:
The policy outcome for an attempted Agent change: apply with provenance, apply and summarize, hold as a Change request, or deny; context may only move a change toward greater caution.
_Avoid_: AI risk score, silent side effect

**Temporary authority**:
A time-bounded or task-bounded Agent grant that expires automatically and otherwise follows the same Capability, scope, constraint, provenance, and revocation rules as Standing authority.
_Avoid_: Session trust, implicit permission

**Material change**:
A reversible local change that meaningfully alters Work intent, structure, priority, or lifecycle and therefore belongs in an Agent-change digest even when no approval is required.
_Avoid_: Consequential action, routine maintenance, notification-worthy by default

**Agent-change digest**:
A compact grouped account of Material changes already applied within authority, excluding routine maintenance and preserving links to provenance and undo.
_Avoid_: Activity feed, approval queue, narrative report

**Sensitive context**:
Private life, capacity, communication, credential, or unrelated-Project information that requires explicit read authority independently from mutation authority.
_Avoid_: Nearby data, automatically inherited context

**Approval**:
Authenticated and explicit human authorization for one consequential change or clearly bounded batch; a direct User instruction naming the action and effect is itself Approval.
_Avoid_: General intent, Agent-asserted consent, duplicate confirmation

**Bounded approval**:
Approval that authorizes a precisely constrained batch or recurring action with an explicit scope, audience or destination, action, content boundary, cadence, and expiry.
_Avoid_: Blanket pre-approval, transferable consent

**Agent confidence**:
An inspectable expression of uncertainty supported by Evidence that may require greater caution but can never create authority or bypass Approval.
_Avoid_: Permission, truth score, hidden reasoning

**Mutation conflict**:
An overlap between a proposed Agent change and newer Work state that cannot be merged without choosing which meaning wins.
_Avoid_: Last-write-wins, routine concurrent edit

**Undo**:
A compensating change that restores the effect of an earlier mutation while preserving both history and any non-conflicting newer Work state.
_Avoid_: History deletion, database rollback

**Safety tripwire**:
A grant constraint that pauses Agent access when mutation volume, repeated conflicts or denials, or access patterns indicate anomalous behavior.
_Avoid_: Productivity limit, silent revocation

**Correction constraint**:
A scoped instruction derived from an explicit User edit or rejection that prevents an Agent from repeating the same unwanted change without silently generalizing the preference.
_Avoid_: Global preference inference, rejection reason form

**Proposal authority**:
A Capability allowing an Agent to submit an otherwise approvable mutation as a Change request without granting authority to apply it.
_Avoid_: Mutation authority, approval bypass

**Intent**:
A human or external expression of a desired result, concern, direction, or constraint that persists unresolved only when Trekie cannot safely translate it into typed Work state.
_Avoid_: Prompt, form submission

**Inbox**:
A dynamic exception queue of unresolved Intents, uncertain classifications, conflicting changes, and decisions needing attention.
_Avoid_: Capture store, mandatory processing stage, backlog

**Goal**:
A flat, higher desired future state the User pursues through connected Projects; it organizes those Projects but does not directly contain Goals or Todos.
_Avoid_: Objective, Initiative, Project group

**Project**:
A finite, non-nesting coordinated effort undertaken to produce an outcome; it may have one primary Goal and additional secondary Goal links.
_Avoid_: Initiative, folder, perpetual responsibility

**Milestone**:
A meaningful checkpoint inside one Project that may group Todos and carry a target date but is not itself executable work.
_Avoid_: Phase, special Todo, sub-Project

**Section**:
A lightweight ordered grouping of Todos inside a Project without an independent lifecycle or strategic meaning.
_Avoid_: Workstream, department, sub-Project

**Todo**:
The smallest directly actionable piece of work Trekie tracks for a User or Agent; it may stand alone or belong to one Project and may have one level of child Todos.
_Avoid_: Task, Issue, action item

**Description**:
Optional freeform context attached to a Work object and visually secondary to its structured state.
_Avoid_: Required brief, embedded document, completion form

**Tag**:
A flat, lightweight reusable label for grouping, filtering, and visual context without lifecycle, hierarchy, permissions, or planning behavior.
_Avoid_: Area, category hierarchy

**Priority**:
A coarse attention signal—none, low, medium, high, or urgent—kept separate from manual ordering and derived scheduling.
_Avoid_: Productivity score, rank, deadline

**Start date**:
The date when work becomes eligible or expected to begin.
_Avoid_: Due date, scheduled block

**Target date**:
An intended internal completion date that may change as planning changes.
_Avoid_: Due date, commitment

**Due date**:
A real commitment or external deadline whose change may have consequences beyond ordinary planning.
_Avoid_: Target date, preferred date

**Owner**:
The accountable human responsible for a Goal or Project.
_Avoid_: Assignee, Agent executor

**Assignee**:
The User, collaborator, or Agent currently responsible for acting on a Todo.
_Avoid_: Owner, watcher

**Effort estimate**:
An optional rough range describing the expected size of a Todo, usually inferred or maintained by an Agent rather than entered precisely by the User.
_Avoid_: Timesheet, exact duration promise

**Custom property**:
An optional typed field defined for a workspace and usable by Agents, Work objects, and views without changing a Work object's canonical meaning.
_Avoid_: Untyped metadata, required form field, arbitrary block

**Change provenance**:
The inspectable record of who or what changed Work state, under which authority, from what source, when, and from which prior value.
_Avoid_: Activity feed clutter, hidden Agent reasoning

**Work relationship**:
A typed, provenance-carrying connection between Work objects, such as depends on, blocks, related to, supports, produces, supersedes, or evidenced by.
_Avoid_: Untyped link, arbitrary reference

**Work object**:
A typed part of Work state with shared identity and relationship semantics; Goals, Projects, Milestones, Todos, Questions, Decisions, and Deliverables remain distinct kinds of Work object.
_Avoid_: Generic block, untyped record

**Dependency**:
A typed Work relationship stating that a Project or Todo relies on another Work object, Person, Agent, or external Reference, with optional operational metadata.
_Avoid_: Work object, blocker form, duplicated Todo

**Question**:
A lightweight unresolved uncertainty belonging to exactly one Project; it may gather References, produce Todos, and resolve into a Decision.
_Avoid_: Todo, description field, chat prompt

**Decision**:
A Project-bound immutable record of a consequential choice worth preserving; correction or reversal creates a linked Decision rather than rewriting history.
_Avoid_: Comment, ordinary UI choice, editable note

**Deliverable**:
An intended or produced output of a Project whose content may remain in an external source while Trekie tracks its meaning and state.
_Avoid_: Artifact, attachment, embedded document

**Activity**:
An immutable event recording a User action, Agent action, Work-state transition, or source-tool signal without requiring manual maintenance.
_Avoid_: Comment, status form, copied source log

**Comment**:
A contextual human or Agent message attached to a Work object for communication, discussion, or clarification.
_Avoid_: Note, global chat, Project update object

**Reference**:
A lightweight provenance-carrying pointer to an external document, commit, message, event, URL, file, or source record.
_Avoid_: Note, copied document, bare URL

**Evidence**:
A typed Work relationship explaining how a Reference supports a Work object or Decision.
_Avoid_: Reference, attachment, summary

**Lifecycle**:
The durable progression of a Work object from creation through pursuit and its truthful terminal outcome.
_Avoid_: Condition, board column, visibility

**Condition**:
A current operational truth derived from Work state, such as ready, blocked, waiting, at risk, stale, or overdue, without changing the object's Lifecycle.
_Avoid_: Lifecycle, manually maintained status

**Archive**:
A visibility choice that removes a Work object from ordinary views without changing its Lifecycle or historical truth.
_Avoid_: Delete, complete, cancel

**Plan**:
A versioned temporal snapshot of scheduled, protected, moved, and omitted work generated from current Work state and constraints.
_Avoid_: Daily form, Todo container, calendar replacement

**Today**:
A visual projection of current commitments, calendar constraints, and the latest Plan rather than an independently maintained Work object.
_Avoid_: Planning ritual, dashboard wall, Focus launcher

**Recurrence**:
A rule or template that creates repeated Todos or Projects without becoming a separate kind of commitment.
_Avoid_: Routine object, habit tracker, recurring checklist

**Calendar event**:
A Trekie-authored or externally owned scheduling record that constrains Plans without becoming a Work object.
_Avoid_: Todo, scheduled work block, Plan item

**Change request**:
A proposed Work-state mutation waiting for authority, bound to the relevant revisions, scope, and grant; it becomes stale when those circumstances change and is replaced by Activity and Change provenance when applied.
_Avoid_: AI proposal object, chat suggestion, Todo

**Work state**:
The structured system of record Trekie owns for intent, commitments, decisions, authority, continuity, and their relationships.
_Avoid_: Chat history, duplicated activity log

**Work evidence**:
Activity or artifacts that demonstrate what happened while remaining owned by their source tool and referenced by Trekie.
_Avoid_: Work state, copied source data

**Decision surface**:
A compact human interface that presents only the state requiring attention, judgment, approval, or intervention.
_Avoid_: Approval form, chat transcript

**Integration mode**:
Using Trekie through an external Agent or work tool that reads and changes permitted Work state through Trekie's governed interface.
_Avoid_: Submission-only reporting, secondary client

**Agent interface**:
The protocol-independent governed surface through which built-in and external Agents discover their Effective authority, read scoped Work state, and submit typed queries, mutations, evidence, and Change sets.
_Avoid_: Chat API, unrestricted database access, MCP-only domain model

**Effective authority**:
The Capabilities an Agent can actually exercise for a specific request after applying its grant, Authority scope, current constraints, Correction constraints, and Safety tripwires.
_Avoid_: Nominal role, cached permission assumption

**Change set**:
A bounded ordered group of typed mutations whose atomicity and dependencies are explicit and whose authority is evaluated as a whole before application.
_Avoid_: Natural-language instruction bundle, hidden transaction

**Operation receipt**:
A durable structured account of an Agent-interface request stating whether it applied, was summarized, awaits Approval, was denied, conflicted, or made no change, with provenance and recovery references.
_Avoid_: Work Report, prose response, success boolean
