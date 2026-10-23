# Define personal, shared, and private boundaries

Type: grilling
Status: resolved
Blocked by: 02, 03

## Question

Within a personal-first V2, which Projects may be shared, what collaboration features inspired by Linear and Basecamp are in scope, what remains private, and how do human members and Agents receive distinct roles and authority?

The answer must preserve private life and capacity context while determining how comments, assignments, decisions, files, status, notifications, and shared Agent actions behave.

## Answer

Trekie V2 is personal-first. Every Workspace starts private, and a Project becomes shared only through an explicit promotion into a named shared Project scope. Sharing is a visibility and authority boundary, not a social feed or a shortcut to the User's personal space. A Person is accountable for work; an Agent is a software actor with separate, revocable Capabilities and is never an Owner.

### Sharing boundary

- **Projects are the unit of collaboration.** A User may explicitly promote a Project when its outcome, commitments, Todos, Decisions, Deliverables, and relevant References are suitable for the invited members. There is no Workspace-wide “make everything visible” switch.
- **Shared Project children are shared by default.** Todos, Milestones, Sections, shared Questions, Decisions, Deliverables, relationships, status, target/Due commitments, and contextual Comments inside a shared Project belong to its shared scope. Personal Plan ordering, Today projection, capacity, private Intent, and behavioral context do not.
- **Goals remain private unless deliberately shared.** A shared Project can expose a sanitized Goal relationship or shared Goal summary, but promoting a Project never reveals the User's private Goal graph, other Projects, life context, or personal priorities.
- **Standalone private work stays private.** If a User needs private preparation around a shared outcome, it remains a private Todo or Intent outside the shared Project and is not inferred or exposed through membership.
- **Sharing is consequential.** Promotion, member invitation, visibility change, agent grant, and removal of access require an explicit authenticated human action. Before promotion, Trekie shows a compact preview of the scope, objects, fields, members, Agents, and external References that will be reachable.
- **Revocation preserves history.** Removing a Person or Agent blocks future access immediately, but does not erase shared Activity, Decisions, or provenance that authorized members already saw. Unsharing or splitting a Project is a consequential operation requiring explicit disposition of the shared history and linked work.

### People, Teams, and Agents

Membership controls who may see a shared Project; Capabilities control what each actor may do. Presentation presets may make setup fast, but enforcement always evaluates the explicit grant, scope, constraints, revision, and current tripwires.

| Actor | Shared Project relationship | Default authority |
| --- | --- | --- |
| Owner | One accountable human for the Project | Manage Project meaning, membership, visibility, and approvals within their authenticated authority |
| Member | Human collaborator who participates in the Project | Read and directly edit permitted shared Work; assigned Todos and comments remain visible in shared scope |
| Observer | Human with read access | Read permitted shared Work and provenance; no mutation |
| Agent | Built-in or external software actor attached to an explicit scope | Observer, Contributor, or Project-operator Capabilities only; never Owner and never implicit approver |

Teams are reusable membership groups, not an automatic visibility expansion. A Team may be invited to a shared Project, but each resulting access path remains inspectable and revocable. An Agent's membership does not grant access to a Person's private Workspace, private Today, capacity, unrelated Projects, credentials, or source content.

### Shared object behavior

- **Comments:** a Comment on a shared Project or shared child is visible to authorized members and remains contextual to that Work object. There is no global chat and no hidden private Comment attached to a shared object. Private communication belongs in a private Work context or external source tool.
- **Assignments:** a shared Todo has one visible Assignee, which may be a member, the User, or an Agent with a matching grant. Assignment does not change Project ownership. Assigning another Person or Agent is a consequential responsibility change and follows Approval policy when required.
- **Decisions and Questions:** Questions and immutable Decisions in a shared Project are shared to authorized members. A consequential Approval must come from an authenticated human with relevant authority; an Agent cannot approve its own proposal or manufacture consent. Corrections, reversals, and supersessions preserve the shared decision history.
- **Files and References:** Trekie stores the meaning and a provenance-carrying Reference, not a copied document or source log. Sharing a Reference does not grant access to its source system. Members see the pointer only when the source authorization permits it; otherwise it is redacted with a clear unavailable/unauthorized state.
- **Status and planning:** shared lifecycle, Conditions, Todo status, Dependencies, target/Due commitments, Deliverables, and Agent-change digests are visible in the shared Project. Personal Priority interpretation, Plan ordering, Today selection, capacity, private deadlines, and personal behavioral signals remain private. A shared Project never exposes another member's personal Today.
- **Activity and evidence:** shared Activity records meaningful shared Work-state changes and source signals with actor, authority, revision, and Evidence/Reference links. Personal source activity and private context are not promoted merely because they influenced an Agent's private plan.

### Shared Agent actions

An Agent may operate in a shared Project only through an explicit grant scoped to that Project, selected objects, allowed fields, and permitted action types. Read and mutation authority are independent. The safe defaults are narrow Observer or Contributor access; Project-operator access must be deliberately granted and remains revocable.

- Reversible local organization may apply with provenance within scope.
- Material shared changes enter the shared Agent-change digest visible to authorized members and remain undoable.
- Lifecycle, Owner, Assignee, visibility, membership, Due date, external communication, deletion, abandonment, financial, privacy-sensitive, and other consequential changes require Approval under ticket 03.
- A shared Agent cannot read or use private capacity, life context, unrelated Projects, or another member's private data to justify a shared mutation without separately authorized Sensitive-context access.
- Built-in and external Agents follow the same policy, interface, provenance, conflict, and Undo behavior. Agent origin never bypasses human authority.
- Revocation and safety tripwires stop new and in-flight shared writes while preserving the audit trail and any already-applied compensating Undo path.

### Notifications and collaboration rhythm

Notifications are exception-oriented, private to each recipient, and never a copy of the Activity stream. The default set is limited to assignment, direct mention, requested Approval, Question/Decision needing the recipient, conflict or stale state affecting their work, Agent authority/safety events, and a compact digest of meaningful shared changes. Members control delivery preferences without changing visibility or authority. Trekie does not send surveillance-style presence, time, productivity, overdue-volume, or every-commit notifications.

### Human surfaces

Sharing is managed through a compact visibility chip and member/Agent picker with a preview of scope and authority, not a long permissions form. Shared Projects visibly distinguish shared Work state from private personal planning. The Project view offers member-aware status, shared Decisions, shared Agent changes, and source-owned References; Today continues to show only the current User's private plan and exceptions. A revoked or missing source/member appears as a bounded access state rather than silently disappearing.

### Privacy, failure, and recovery rules

- **Default deny:** absent explicit membership, scope, and read Capability, a Person or Agent cannot see the object or infer its private fields.
- **Redaction:** partial authorization returns only permitted fields and explicitly identifies redacted fields or unavailable References without leaking their values.
- **Membership conflict:** overlapping grants resolve toward the narrower effective authority; conflicting ownership or visibility changes become a Change request rather than last-write-wins.
- **Access loss:** source or Project access loss preserves the last authorized Work state with freshness and authorization status; it does not claim new evidence or completion.
- **Private-to-shared promotion:** Trekie previews the exact disclosure boundary and requires authenticated approval. Personal Today, capacity, private Intent, and unrelated Work are never included by default.
- **Undo and revocation:** Undo compensates a shared mutation without erasing history; revocation blocks future actions while preserving authorized provenance.

This keeps collaboration useful and familiar—shared Project work, assignments, comments, Decisions, references, member visibility, and Agent maintenance—without turning Trekie into an enterprise permission maze or exposing the User's private life. The personal product remains the default; shared Projects are deliberate islands with explicit human and Agent authority.
