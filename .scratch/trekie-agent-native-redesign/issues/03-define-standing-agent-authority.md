# Define standing Agent authority

Type: grilling
Status: resolved
Blocked by: 02

## Question

What standing authority can built-in and external Agents hold over each class of Work state, which changes happen automatically, which are summarized after the fact, which require approval, and how do revocation, provenance, audit, confidence, conflict, and undo work?

The result must make routine Agent operation practical without granting blanket authority or recreating approval forms for ordinary reversible changes.

## Answer

Trekie V2 uses explicit capability grants, not blanket autonomy or fixed roles. Built-in and external Agents use the same authority system. Different connection defaults may recommend different grants, but an Agent's origin never bypasses policy.

### Grant model

Standing or Temporary authority belongs to one Agent and contains:

- separate read, proposal, and mutation Capabilities;
- an explicit Workspace, Team, Goal, Project, or selected-object scope with declared inheritance;
- constraints such as allowed object types, fields, transitions, external destinations, volume, velocity, bulk size, time, and expiry;
- Safety tripwires and immediate pause/revocation;
- immutable provenance linking every attempt to the grant used.

Authority is rechecked when a mutation commits. Revocation blocks new and in-flight writes immediately while preserving history. Agents cannot broaden their own grants or delegate authority to another Agent; they may only propose a grant for human Approval.

Editable presets make grants quick to configure without hiding their contents:

| Preset | Recommended authority |
| --- | --- |
| Observer | Read selected ordinary Work state |
| Contributor | Maintain assigned Todos, References, Evidence, Activity, and permitted Comments |
| Project operator | Perform reversible local organization within selected Projects |
| Workspace operator | Perform reversible local organization across permitted Workspace state |

New external Agents begin with Temporary Observer or narrow Contributor authority. A User may explicitly promote them. Standing grants remain active until expiry or revocation; Trekie only surfaces stale, unused, unusually broad, or anomalous grants for optional review rather than requiring recurring permission ceremonies.

### Deterministic mutation lanes

Every attempted Agent mutation resolves to exactly one lane. Context may move an action toward greater caution but never downgrade it:

1. **Apply with provenance:** routine, reversible, local maintenance.
2. **Apply and summarize:** a Material change within authority, added to the rolling Agent-change digest.
3. **Hold for Approval:** an approvable consequential action represented as a Change request.
4. **Deny:** no applicable authority, forbidden action, or violated constraint.

High confidence never creates authority or bypasses Approval. Low confidence escalates the lane and persists uncertainty as an Intent, Question, or Change request where appropriate.

### Automatic local work

Within scope, an Agent may create Draft or Planned Projects, Open Todos, Milestones, Sections, Tags, Questions, Planned Deliverables, References, Evidence, Comments, and typed relationships. Creation receives provenance; structurally significant additions enter the digest.

An Agent may routinely maintain derived Conditions, priorities, ordering, rough effort, start and target dates, self-assignment, Tags, dependencies, References, Evidence, summaries, and optional descriptions. Material rewrites of human-authored titles, outcomes, or intent enter the digest; uncertainty about changed meaning produces a Change request.

Todo transitions between Open, In progress, and Done may happen automatically when supported by Work state or Evidence. Project planning, activation, pause, and resume are reversible but material and therefore enter the digest. Milestone reached, Question resolved, and Deliverable complete may also apply with a digest when evidence is clear. Project completion or Goal achievement may apply with a digest only when the outcome and all remaining-work dispositions are unambiguous; otherwise they require Approval.

The digest is a rolling “since last seen” visual summary rather than a daily or weekly ritual. It includes new Projects and Deliverables, lifecycle transitions, material intent edits, major reprioritization, bulk restructuring, and unusual activity. Routine maintenance remains inspectable through provenance. Urgent safety or authority anomalies interrupt immediately.

### Approval boundary

The following require Approval unless they directly execute an authenticated, explicit User instruction naming the exact action and effect:

- recording an immutable Decision;
- creating or changing a Due date;
- changing Goal or Project Owner;
- assigning responsibility to another Person;
- sharing, visibility, privacy, or Sensitive-context access changes;
- external communication or calendar writes;
- financial actions;
- deletion, merge, cancellation, dropping, or abandonment;
- granting or broadening Agent authority.

An explicit instruction is itself Approval; Trekie never asks for a duplicate click. General intent such as “handle this Project” is not Approval for arbitrary consequential mutations, and an Agent cannot merely assert that consent exists.

A Change request is a compact visual diff containing the proposed change, reason, Evidence, effect, and reversibility, with Approve, Edit, and Reject actions. Related mutations may form one clearly bounded atomic batch. Rejection requires no written reason.

One Bounded approval may authorize a recurring shared or external action when its destination, audience, action, cadence, content boundary, and expiry are explicit. Any deviation requires new Approval. Financial, destructive, privacy-changing, Due-date, and abandonment actions remain per-action in V2.

### Read privacy

Read and mutation authority are independent. Read grants distinguish ordinary Work state, collaboration and communications, private personal context and capacity, and external source content. Credentials and secrets are never exposed to Agents; Agents receive connector Capabilities rather than connector secrets. Scope access never implies access to unrelated Projects or nearby Sensitive context.

### Concurrency, correction, and recovery

Every mutation checks the revisions on which it was based. Non-overlapping concurrent changes may merge automatically. Overlapping changes never use silent last-write-wins; direct User edits win and unresolved Agent changes become compact Inbox exceptions. Multiple Agents may operate in the same scope without hidden model or vendor ranking; their explicit grants and revision rules govern them.

An explicit User edit or rejection creates a Correction constraint preventing the exact unwanted pattern from recurring in that scope. The User may expand the preference with one action, but Trekie never silently infers a global rule.

Every automatic mutation supports one-action Undo individually, by digest group, or as an atomic batch. Undo is a compensating change that preserves history and non-conflicting newer state. If newer state conflicts, Trekie previews the safe restoration rather than destroying it.

### Audit, denial, and safety

Every Agent attempt records actor, source, authority grant, scope, timestamp, affected revisions, before and after state, Mutation lane, Evidence references, confidence when inferred, and final outcome. Audit records retain links and structured provenance, not raw prompts, private source dumps, or hidden chain-of-thought.

A denial tells the Agent the missing Capability, scope, or constraint and whether Proposal authority can produce a Change request. Denials do not automatically clutter the Inbox. Change requests become stale and require re-evaluation if relevant Work state, scope, or authority changes before Approval.

Volume, velocity, bulk-change, repeated-conflict, repeated-denial, and anomalous-access tripwires pause the affected Agent's mutation or read authority and alert the User. Resumption is explicit; the Agent cannot disable its own tripwire.
