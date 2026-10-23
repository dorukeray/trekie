# Redesign Trekie as an agent-native work management system

## Destination

An implementation-ready Trekie V2 product specification, validated interaction and visual prototypes, and a V1 migration plan for an all-in-one, agent-native work management product for ADHD and neurodivergent people.

The result must define the structured work model, governed agent read/write authority, human information architecture, low-typing workflows, visual direction, and the route from the current product. Production implementation is not part of this map.

## Notes

- This map carries planning through an integrated V2 specification and validated prototypes, but stops before production implementation.
- Trekie is a real visual work-management application, not a chatbot: Linear is the primary interaction and visual reference, with Basecamp's humane indie character and Notion-like structured-data flexibility.
- Approximately 80% of Trekie interaction should be programmatic through built-in or external Agents; approximately 20% should be human inspection, steering, approval, and direct editing.
- The UI should favor boards, tables, cards, timelines, compact summaries, and direct manipulation. Conversation is a secondary or fallback input.
- The preferred visual target is the user-selected olive/editorial reference in [`prototype/evidence/style-reference-olive-editorial.png`](./prototype/evidence/style-reference-olive-editorial.png): warmer paper, serif display character, quiet sans-serif UI, line iconography, thin rules, restrained depth, and airy information rhythm. This refines appearance only; the canonical product and interaction decisions remain authoritative.
- Focus and Notes are removed as features and domain objects. Their useful jobs may survive only if re-expressed without session rituals, note-taking workflows, long forms, or text-heavy screens.
- Trekie owns intent, commitments, decisions, authority, continuity, and their relationships. Evidence and activity may remain in source tools and be referenced rather than copied.
- Reversible local changes may happen automatically. Significant reversible changes are summarized. Irreversible, external, shared, financial, privacy-sensitive, deadline, abandonment, and destructive actions require approval.
- Common steering actions should take under ten seconds; starting work should take one action; ordinary completion should require no form; no flow may require walls of explanatory text.
- V1's Constitution and Product Design Bible are evidence about intended user jobs, not authority over V2. The current glossary is [CONTEXT.md](../../CONTEXT.md).
- Every Wayfinder session consults `/wayfinder` and `/domain-modeling`. HITL decisions also use `/grilling`; visual tickets use `/prototype` and Product Design skills; research tickets use `/research`.
- The User delegates routine redesign choices to the Agent: select the strongest recommended option without repeated confirmation, while still surfacing genuinely irreversible destination-level forks.

## Decisions so far

<!-- Resolved child tickets are indexed here. Decision detail lives in the ticket. -->

- [Inventory V1 feature intent and interaction burden](./issues/01-inventory-v1-feature-intent-and-burden.md) — V1’s valuable intent and continuity state is spread across 33 screens and 34 entities with heavy manual planning, Focus-close, Notes, Review, and reporting upkeep; V2 should preserve that state and evidence while removing Focus/Notes and shifting routine management to governed Agents.
- [Define the canonical work ontology](./issues/02-define-the-canonical-work-ontology.md) — V2 centers typed Goals, Projects, Milestones, Todos, Questions, Decisions, and Deliverables, with Agent-maintained supporting state and compact derived projections replacing ritual objects, Notes, Focus, and duplicated source evidence.
- [Define standing Agent authority](./issues/03-define-standing-agent-authority.md) — Agents operate through scoped, revocable capability grants: reversible local maintenance applies automatically, Material changes enter compact digests, consequential actions require explicit Approval, and all attempts remain private, auditable, conflict-safe, and undoable.
- [Define the Agent data and MCP surface](./issues/04-define-the-agent-data-and-mcp-surface.md) — One governed typed command/query contract powers built-in and external Agents, with composable MCP Tools, scoped Resources/subscriptions, durable receipts, idempotent conflict-safe mutations, and compact evidence ingestion replacing submission-only Work Reports.
- [Define the human information architecture](./issues/05-define-the-human-information-architecture.md) — The human surface is a compact Today → Projects → Needs you shell over typed Work state, with Goal and Calendar context, Project list/table-first views, optional board/timeline projections, detail inspectors, a small decision queue, and one-line Intent steering; Focus, Notes, chat-first structure, long forms, and duplicate source activity are removed. The interaction model is validated in the linked clickable prototype.
- [Define Agent-native planning and prioritization](./issues/06-define-agent-native-planning-and-prioritization.md) — Plans are versioned Agent-maintained projections, Today shows one Now item, a short Next list, constraints, and Needs you, and planning order protects real commitments, executable Project next actions, Dependencies, capacity, and explicit User overrides without scores, Focus sessions, daily forms, or silent consequential mutations.
- [Define continuity, Activity, evidence, and Decisions](./issues/07-define-continuity-activity-evidence-and-decisions.md) — Trekie owns work meaning, commitments, decisions, authority, and compact continuity state; source tools retain detailed evidence/activity behind typed References and Evidence. Immutable Activity and Decisions, compact Agent-change digests, derived Project resume context, and bounded Needs-you choices replace Focus sessions, Notes, copied source logs, and recap walls.
- [Define personal, shared, and private boundaries](./issues/08-define-personal-shared-and-private-boundaries.md) — V2 is private by default and shares only explicit Project islands. Shared children, assignments, Comments, Decisions, References, status, and Agent-change digests stay in that scope; personal Today, Plans, capacity, Intent, life context, unrelated Work, and source credentials never leak through membership. People remain accountable Owners/Members, while Agents use separate scoped Capabilities, provenance, Approval, revocation, and tripwires.
- [Prototype low-friction core workflows](./issues/09-prototype-low-friction-core-workflows.md) — The clickable flow validates one-line Intent → compact typed proposal → apply/undo or keep unresolved, direct Priority cycling, and blocked/resume continuity in the Today → Project → Needs you shell without Focus, Notes, chat, or long forms.
- [Prototype the visual language](./issues/10-prototype-the-visual-language.md) — The chosen visual direction is now applied as a token-driven warm editorial system: ivory paper, olive signal, serif display type, quiet sans UI, thin rules, restrained depth, accessible semantic colors, and responsive behavior, while preserving the approved feature semantics and low-typing interactions.
- [Prototype zero-bureaucracy onboarding](./issues/11-prototype-zero-bureaucracy-onboarding.md) — Onboarding reaches a useful populated Today view through bounded Agent/source choices, progressive scope, generated Goal/Project/Todo structure, and direct corrections without setup forms or required typing.

## Not yet specified

- The longer-term boundary between the personal product, shared workspaces, and a future platform/SDK after the personal V2 proves itself.
- Which connector families beyond the governed Agent interface should become first-party Trekie integrations.
- The eventual commercial model, packaging, and pricing for V2.
- The exact mobile responsibility after the desktop information architecture is settled.
- User-defined views, custom fields, automations, and extensibility beyond the opinionated V2 core.

## Out of scope

- Production implementation, deployment, and launch operations belong to a later implementation plan.
- Preserving Focus, Notes, or their screens because V1 already implemented them is explicitly out of scope.
- A chat-first redesign, permanent AI sidebar, text-wall dashboard, or conversational replacement for every form is out of scope.
- Building the company-facing employee-productivity SDK or surveillance product is out of scope; V2 may preserve architectural optionality without serving that customer now.
- Copying activity, documents, messages, commits, and calendar data into Trekie when a governed reference is sufficient is out of scope.
