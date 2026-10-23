# Prototype low-friction core workflows

Type: prototype
Status: resolved
Blocked by: 03, 05, 06, 07

## Question

Which interaction patterns let a human create, inspect, correct, prioritize, update, complete, and resume work in seconds while Agents perform most organization and state maintenance?

Build rough interactive alternatives for the highest-frequency workflows and test direct manipulation, Agent-generated structure, inline editing, batch operations, command actions, exceptions, and approval without long forms or chat transcripts.

## Answer

The prototype validates a compact direct-manipulation flow over the existing Today → Project → Needs you shell:

- Today exposes one current Todo, a short ordered list, exceptions, reversible Agent changes, and a single-line Intent composer. A concrete line such as “Move the Project target to Sep 25” is immediately mapped into a typed one-effect proposal showing the before/after value. The User can apply it, undo it, or keep it unresolved; no second form or explanation is required.
- Project inspection uses an in-place inspector. Status, target date, coarse Priority, and the current Todo's operational Condition are directly editable. Priority cycles through None → Low → Medium → High → Urgent without a modal or text entry.
- A current Todo can be marked Blocked without changing its lifecycle. The inspector keeps the dependency and a compact continuity message visible, disables completion while blocked on Today, and offers one Resume work action that returns it to Ready/In progress.
- Existing rows, tabs, approval/question decisions, direct lifecycle changes, completion, undo, keyboard shortcuts, focus restoration, and reduced-motion behavior remain part of the same journey. No Focus, Notes, permanent chat, batch form, or text wall was added.

This is intentionally an in-memory UX prototype. It establishes the interaction grammar for the later production slice; it does not claim persistence, authentication, Agent authority enforcement, or server integration.
