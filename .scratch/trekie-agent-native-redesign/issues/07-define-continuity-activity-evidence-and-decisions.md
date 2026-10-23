# Define continuity, Activity, evidence, and Decisions

Type: grilling
Status: resolved
Blocked by: 02, 04

## Question

How should Trekie preserve what changed, why it matters, what remains, what was decided, and how work can resume when Focus sessions and Notes no longer exist and detailed evidence remains in source tools?

The answer must distinguish authoritative Work state from referenced Work evidence, specify durable Activity and Decision semantics, and make continuity inspectable without generating walls of summaries.

## Answer

Trekie preserves continuity by owning the meaning of work rather than copying every event from the tools where work happens. Goals, Projects, Todos, Questions, Decisions, Deliverables, Intent, authority, relationships, lifecycle, Conditions, Plans, and dispositions are Trekie Work state. Commits, documents, messages, calendar records, files, and detailed source activity remain owned by their source tools and are represented in Trekie only through References and typed Evidence.

### Work state versus work evidence

| Layer | Trekie owns | Source tools may own |
| --- | --- | --- |
| Meaning and commitment | Intent, Goal/Project/Todo meaning, lifecycle, Owner/Assignee, Dependencies, target and Due commitments, current Condition, Plan selection, authority, privacy, and remaining-work disposition | — |
| Decisions and governance | Questions, immutable Decisions, Change requests, Approvals, effective authority, provenance, conflicts, corrections, and Undo relationships | — |
| Continuity | Current Project state, one valid executable next action, unresolved issue/Condition, compact resume context, and what the User still needs to choose | — |
| Evidence and activity | Minimal Reference identity, source owner, source revision, observed time, synchronization state, and typed Evidence relationship | Commit details, document contents, messages, calendar details, files, task-system logs, and other rich source records |

Trekie may retain a short normalized fact needed to explain or validate a state transition, but never imports a source log merely because it exists. A Reference is enough when the source record can be reopened under current authorization.

### Activity semantics

Activity is an immutable, append-only record of a meaningful User action, Agent action, Work-state transition, or source signal. Each event carries the affected object and revision, actor/origin, source and source revision when applicable, authority used, timestamp, before/after values for changed fields, related Evidence or Reference IDs, and recovery/provenance links. Activity is not a Comment, Note, source-log mirror, or editable Project update.

- Trekie creates one normalized Activity for a durable Work-state mutation and may group repeated source signals into one compact observed event.
- Routine maintenance remains inspectable through provenance but does not interrupt the User or fill Needs you.
- Material changes are grouped into the rolling Agent-change digest with a concise effect, reason/evidence link, and Undo path. The digest is “since last seen,” not a mandatory review ritual.
- Source evidence may arrive late, be duplicated, or be unavailable. Idempotent ingestion preserves one source identity and records freshness/synchronization state rather than inventing a second occurrence.
- Activity never stores raw prompts, hidden reasoning, credentials, private source dumps, or unauthorized fields.

### Evidence semantics

A Reference points to one externally owned record or source location and preserves source identity, owner, revision, observed time, and linkability. Evidence is a typed, provenance-carrying relationship explaining how that Reference supports, contradicts, produces, or verifies a Work object or Decision.

Evidence can establish that a Todo progressed, a Deliverable exists, a Dependency changed, or a Project outcome was reached, but it does not directly mutate Work state. The Agent correlates evidence privately; ambiguity becomes an Intent, Question, or Change request. External deletion, permission loss, or stale revision leaves the Reference visible with a freshness/error condition and never silently rewrites the associated Work.

### Decision semantics

A Question is an unresolved uncertainty belonging to exactly one Project. It can gather References and Evidence, produce Todos, or resolve into a Decision. A Decision is an immutable Project-bound record of a consequential choice, including the chosen effect, relevant alternatives or rejected path when known, concise reason/evidence, actor and authority, timestamp, affected revisions, and linked Work/Reference IDs.

- A pending Agent recommendation is a Change request, not a Decision.
- Approving a consequential Change request applies the bounded mutation and records the resulting Decision and Activity together. The User does not type a rationale to make the approval durable.
- A User or Agent correction, reversal, or supersession creates a linked Decision; it never edits history in place.
- Undo is a compensating change that preserves the original Decision and Activity. If newer state conflicts, Trekie presents the safe restoration rather than overwriting it.
- Questions, Change requests, stale proposals, and unresolved conflicts appear in Needs you. Recorded Decisions leave the queue but remain visible in the Project Decisions view and provenance history.

### Continuity without Focus or Notes

Continuity is a derived Project/Todo projection, not a session object. Trekie reconstructs it from current Work state, the latest meaningful Activity, References/Evidence, open Questions or Dependencies, the current Plan revision, and explicit unresolved Intent. A compact Project brief and resume surface shows:

1. the intended outcome and current lifecycle;
2. the current valid Todo/next executable move and its Condition;
3. the remaining issue or dependency when work is blocked or waiting;
4. the latest meaningful change and its source/evidence link;
5. the next direct action or the smallest choice needing the User.

When work stops, no Focus session is opened and no session-close form appears. If evidence shows progress, the Agent updates the relevant Todo/Project state and digest. If evidence is incomplete, the existing Work state remains truthful and a compact unresolved Intent or Question records what cannot yet be concluded. If an active Project lacks a valid next action, the Agent proposes or creates the smallest Todo within authority, or surfaces the missing choice in Needs you; it never invents a narrative Note.

Resume therefore means reopening the Project or Today projection and seeing the current move, blocker/Condition, and source-backed last meaningful change. It does not mean reading a wall of recap text. A User can directly edit the Todo, Dependency, target, or Decision path, and the next Plan revision reflects that change.

### Human and Agent surfaces

- **Project Overview:** outcome, Goal, current move, milestone signal, concise “since last looked” digest, and open Questions/Decisions.
- **Project Work:** readable rows/table first, with status, assignee, dependency, target/Due commitment, Condition, and direct property editing.
- **Project Activity:** compact immutable state changes and source-owned evidence links, grouped by meaningful change.
- **Project Decisions / Needs you:** effect, evidence, authority, current revisions, and bounded Approve/Change/Reject/Undo actions.
- **Todo inspector:** structured properties and dependency/evidence context; no required description, session result, focus timer, or Notes field.

The same semantics are exposed through the governed Agent interface. V1 Work Reports become compatibility input that decomposes into References, Evidence, Activity, unresolved Intent, and Change requests; `Work Report` does not survive as a canonical V2 object.

### Failure, freshness, and recovery

- **Stale evidence:** keep the last known fact, label its freshness, and require re-evaluation before consequential change.
- **Conflicting revisions:** preserve both provenance paths, prefer explicit User state, and surface a bounded conflict in Needs you.
- **Missing source access:** do not claim completion; show the unavailable Reference and retain the current Work state.
- **Interrupted or absent work:** reconstruct from the current Todo/Project state and latest Activity; do not create a Focus or Notes ritual.
- **Completed Project:** record its outcome and explicit disposition of unfinished Todos, then retain the final Decision/Activity/Reference history.

This gives Trekie durable meaning, inspectable continuity, and trustworthy decisions while detailed activity stays where it happened. The human UI remains compact because the Agent does the correlation and summarization, and the User only sees the current work, meaningful changes, and choices that require authority.
