# Define the human information architecture

Type: grilling
Status: resolved
Blocked by: 01, 02

## Question

What are Trekie V2's primary navigation, global utilities, object views, collections, boards, tables, timelines, cards, detail panes, command surfaces, and decision queue when the product is shaped like an agent-native Linear/Basecamp rather than a sequence of forms?

The structure must stay directly editable and visually inspectable while removing Focus, Notes, text-heavy Today rituals, equal-weight modules, and chat as the visual center.

## Answer

Trekie V2 uses a compact work-management shell over structured Work state. The human surface is for seeing, steering, approving, and directly editing that state; Agents use the same governed state programmatically. The approved interaction model is captured in the [clickable prototype](../prototype/README.md) and its [prototype design contract](../prototype/DESIGN.md).

### Primary navigation and global utilities

- **Today** is the default projection of current commitments, the next executable work, and only the exceptions needing judgment. It is not a separately maintained plan form, inbox for all activity, or dashboard of every object.
- **Projects** is the main work-management destination. Todos belong here or are explicitly standalone; there is no separate task-management hierarchy competing with Projects.
- **Needs you** is the decision surface for approvals, unresolved Questions, stale or conflicting changes, and compact Agent-change digests. Routine activity stays out of it.
- **Goals** and **Calendar** remain first-class contextual destinations in the shell, but are not required to understand or operate the core workday. Goals organize connected Projects; Calendar events constrain planning without becoming Work objects.
- A global **New intent** action is always available and is reachable with `Ctrl/Cmd+K`. It opens the single-line intent composer. There is no permanent chat rail, chat-first home, or command surface that asks the User to restate structured fields.
- Search, when introduced, is a compact utility over typed Work state and References, not a replacement for the navigation or a general-purpose chatbot.

### Object views and projections

- **Goal:** a sparse list/detail view of the desired future state and its connected Projects. Goals do not contain Todos or nested Goals.
- **Project:** the primary object surface with `Overview`, `Work`, `Decisions`, and `Activity` views. Overview shows outcome, linked Goal, milestone signal, and the current move. Work shows the ordered Todo list and supports later board/table/timeline projections over the same records. Decisions shows Project-bound Questions, Decisions, and Change requests. Activity shows compact provenance while source evidence remains in its source tool.
- **Todo:** a concise row with status, assignee, dependency, and target metadata. Selecting a row opens a detail inspector; status and date properties are directly editable with one action. A Todo needs only an actionable title when created.
- **Milestone, Section, Deliverable, Question, Decision, Reference, Evidence, and Comment:** remain visible in the Project context where their meaning is needed. None becomes a mandatory form, duplicate activity log, or generic document surface.
- **Collections:** Projects and Goals are the meaningful collections. Filters, tags, assignee, condition, lifecycle, dates, and relationships refine them without creating Areas, Workstreams, or arbitrary hierarchy.
- **Boards, tables, timelines, lists, and cards:** are projections of the same typed Work state, not new objects or parallel sources of truth. The initial default is a readable list/table grammar; a board or timeline is introduced only when it clarifies dependencies, dates, or lifecycle. View customization is deliberately limited until the core model proves itself.

### Detail panes and decision handling

- Desktop uses a right-side inspector; tablet and mobile use an inline detail surface. Opening a row moves focus into the inspector, and Close or Escape returns focus to the originating row, including when a prior Project tab cannot render that row.
- Every direct edit shows the structured property and its resulting value. Reversible local edits can apply immediately and remain undoable; material Agent changes appear in the digest; consequential changes appear in Needs you with effect, evidence, authority, and reversal before action.
- Needs you uses a queue plus one selected detail surface. Approve, bounded Change, Reject, Create a Todo, Keep as Question, and Undo are visible actions. Rejection never requires a written explanation.
- The Agent-change digest groups meaningful applied changes and links to provenance and undo. It does not copy every commit, message, document, or calendar event into Trekie.

### Low-friction interaction rules

1. One primary action is clear on each surface: open the current work, choose a decision, or change one direction.
2. Ordinary work uses direct manipulation, chips, rows, filters, and one-tap actions. It never requires a completion ritual, daily planning form, focus session, or long description.
3. The only freeform field in the core flow is the optional one-line Intent composer. Agents classify and translate it into typed state; unresolved meaning becomes an Inbox exception.
4. Conversation is a fallback input method, not the visual structure of the product. There is no Focus feature, Notes feature, text-wall Today, or permanent assistant sidebar.
5. Keyboard paths, visible focus, text-plus-status indicators, reduced-motion behavior, and a one-column mobile fallback are part of the IA contract, not later polish.

### Responsive and privacy boundary

The desktop shell uses a rail, flexible main content, and an optional inspector. At smaller widths it becomes a stacked application with a horizontally reachable compact navigation strip and inline detail surfaces; the core work remains usable without document-level horizontal scrolling. Personal Today, capacity, private context, and personal reviews remain private. Shared state is reached through explicit shared Projects rather than by exposing the personal space.

This resolves the human-facing IA. Exact mobile scope, additional first-party connectors, user-defined views, and production implementation remain later decisions in the redesign map.
