# Trekie V1 Implementation Handoff

**Audience:** implementation agents working in the Trekie repository  
**Status:** ready to begin the first dependency-frontier ticket  
**Tracker:** local ticket files under [`issues/`](./issues/)  
**Current frontier:** [Ticket 01 — Create a private workspace and capture the first thought](./issues/01-private-workspace-first-capture.md)

## Agent starter prompt

> You are implementing one assigned Trekie ticket. Read this handoff completely, then read the assigned ticket and every Product Design Bible module named in its Spec coverage. Work only on a ticket whose blockers are complete. Deliver the smallest complete vertical slice through persistence, application behavior, UI, failure states, and end-to-end verification. Do not broaden scope, silently invent product behavior, or start a downstream ticket. Finish by updating the ticket evidence and returning a structured Work Report.

## Mission

Build Trekie as an adaptive personal productivity system whose central continuity loop is:

> Capture → Project → Today → Focus → Session close → Resume → Finish

Trekie should reduce the cost of choosing, starting, continuing, and finishing meaningful work. It is intended for Doruk and Afşin as both a private personal work system and a narrowly shared Project thought space. Personal life context remains private; shared Projects expose only explicitly shared Project state.

## Current repository state

- The repository is specification-first and currently contains no application implementation or test suite.
- The Product Design Bible is split into 20 modules.
- The local tracker contains 42 dependency-ordered tracer-bullet tickets and 245 observable acceptance checks.
- All 82 user stories map to design and verification modules.
- The ticket dependency graph is acyclic.
- Ticket 01 is the only ticket whose blockers are currently empty.
- Ticket 42 is the final full-product integration and real-workday grill.

Do not infer an existing framework, runtime, database, deployment model, or test convention. None has been frozen in the product specification.

## Source-of-truth hierarchy

Read sources in this order:

1. [Trekie Constitution](../../docs/CONSTITUTION.md) governs product purpose and promise.
2. [Product Design Bible index](../../docs/PRODUCT-DESIGN-BIBLE.md) and its modules govern interaction design and product behavior.
3. The assigned ticket governs the current implementation slice, blockers, and observable acceptance criteria.
4. Existing accepted technical Decisions and ADRs govern implementation architecture.

If two sources conflict:

- do not silently choose;
- preserve the higher-authority product meaning;
- report the conflict as an open Question or blocker;
- propose the smallest reversible resolution.

The [user-story traceability map](../../docs/product-design-bible/02-user-stories.md#user-story-traceability) resolves M01–M20 module codes used by tickets.

## Frozen product constraints

These are not implementation suggestions:

- Desktop-first, responsive mobile companion.
- One primary action per screen.
- No dashboard-first experience.
- No permanent AI chat sidebar.
- AI appears contextually.
- Familiar productivity terminology.
- No fantasy visuals.
- No shame mechanics.
- No dense widget grid.
- No arbitrary customization initially.
- No auto-changing consequential data.
- Every active Project requires a valid next action.
- Every Focus session ends with continuity.
- Today never shows the entire system.

Further non-negotiable boundaries:

- AI proposals show recommendation, reason, evidence, effect, and reversal.
- Users approve consequential changes and can reverse accepted reversible changes.
- Every core action has a manual path when AI is unavailable.
- Personal Today, capacity, Focus details, Reviews, private Notes, behavioral patterns, and life context are private by default.
- Shared Project membership never implies access to another member’s personal space.
- Coding agents report repository work to Trekie but never read or manage Trekie state.

## Ticket execution protocol

### 1. Work only the frontier

A ticket can start only when every ticket in its **Blocked by** field is complete.

`ready-for-agent` means the ticket is specified well enough for an agent. It does not override blocking edges.

Use these local status values:

- `ready-for-agent`: specified but not yet claimed;
- `in-progress`: assigned and actively being implemented;
- `blocked`: cannot continue without a named Decision, authority, dependency, or external change;
- `done`: every acceptance criterion passes with evidence.

Only the assigned agent edits the status and checkboxes of its ticket.

### 2. Read before changing

Before implementation:

1. read this handoff;
2. read the complete assigned ticket;
3. resolve its M-codes through the user-story traceability map;
4. read every referenced design module and relevant acceptance module;
5. inspect the current implementation and completed blocker tickets;
6. state the exact user-visible condition that will make the ticket done.

### 3. Build a vertical slice

Each ticket must cut through every layer required for its behavior:

- durable object state and invariants;
- application/service behavior;
- user interface and interaction;
- permissions and privacy boundary;
- empty, loading, error, recovery, stale, offline, and return states that apply;
- automated verification;
- manual use through the real product surface.

Do not split a ticket into independent “database,” “API,” “frontend,” and “tests” deliverables. A ticket is complete only when its promised behavior is usable and testable end to end.

### 4. Keep the slice narrow

- Implement only what the ticket and its referenced modules require.
- Prefer the smallest reversible technical choice that supports the current slice.
- Do not prebuild later tickets.
- Do not add speculative abstractions, generalized automation, arbitrary customization, or unrelated cleanup.
- If new future work is discovered, report it as a future item instead of expanding the ticket.
- If a wide technical Decision would constrain many later tickets, record the Decision and request review before burying it in code.

### 5. Preserve shared work

Other agents and the user may be editing the repository concurrently.

- Never revert work you did not author.
- Re-read overlapping files before editing.
- Keep ownership to the assigned ticket.
- Parallelize only tickets whose blockers are complete and whose implementation areas can land independently.
- Resolve integration through explicit evidence, not assumptions about another agent’s branch or local state.

## Definition of ticket done

A ticket may move to `done` only when:

- every checkbox in the ticket passes;
- the behavior works through the real user-facing or external-contract surface;
- durable state survives reload or restart where required;
- prohibited silent mutations are tested as well as successful transitions;
- relevant empty, loading, error, recovery, stale, offline, and return states work;
- accessibility is verified in proportion to the changed interaction;
- targeted tests, full applicable tests, diagnostics, and build pass;
- no failing test was deleted or weakened;
- no unresolved product Decision is hidden in implementation;
- the assigned ticket contains or references concrete completion evidence;
- the agent submits a structured Work Report.

Static screenshots, mocked component states without a working path, or “the code looks correct” do not satisfy an end-to-end ticket.

## Required testing behavior

The highest test seam is:

> Capture → Project → Today → Focus preparation → Active Focus → Blocked → intervention → Session completion → Project resume → Replanned Today → next Focus

Use the realistic Trekie fixture:

- Main outcome: finalize Trekie product architecture
- Current Task: define the Focus interaction
- Blocker: scope is unclear
- Session result: meaningful progress
- Next action: specify blocked-session interventions

Good tests:

- observe user-visible behavior, durable state, or an external contract;
- use Trekie’s domain vocabulary;
- prove the intended transition and the prohibited silent mutation;
- cover failure and recovery where continuity can be lost;
- verify roles, names, focus order, announcements, and non-pointer alternatives where relevant.

Avoid tests coupled to private functions, generated wording, or layout internals unless the acceptance contract depends on them.

## Technical Decision rule

The Product Design Bible deliberately does not select the implementation framework, storage engine, authentication provider, AI provider, billing provider, deployment platform, or test stack.

When Ticket 01 or a later ticket encounters an unfrozen technical choice:

1. choose only what is required to finish the current vertical slice;
2. prefer reversible and locally testable choices;
3. state alternatives and consequences;
4. record any long-lived or high-blast-radius choice as a durable technical Decision;
5. stop for user review if the choice materially changes product behavior, cost, security, privacy, deployment, or the shape of later tickets.

Do not turn architecture selection into an unbounded preliminary platform project.

## AI, privacy, and MCP rules

### AI

- AI drafts, recommends, explains, and proposes.
- AI does not silently change consequential data.
- Consequential proposals remain editable until accepted.
- Accepted reversible actions remain undoable and audited.
- AI failure never blocks the complete manual path.

### Personal and shared state

- Content is private by default.
- Objects become shared only through explicit shared-Project behavior.
- Shared Project members see shared Project objects and their authorized provenance.
- Shared membership never reveals another member’s personal planning or life context.

### Coding-agent MCP

The V1 MCP boundary is ingestion-only:

- one model-facing tool: `trekie_submit_work_report`;
- no Resources, Prompts, search, read tools, subscriptions, or agent-visible Trekie state;
- agents do not choose Trekie Project, Task, Goal, owner, status, priority, deadline, or visibility;
- agents receive only durable intake receipt information;
- Trekie privately correlates and interprets Reports;
- consequential interpretations remain governed by human approval.

Until the MCP tickets are implemented, return the same structured report manually to the coordinator. After Ticket 33 is available, submit through the MCP tool without querying Trekie state.

## Required Work Report

Do not include secrets, credentials, hidden reasoning, raw prompt transcripts, full source dumps, or private user information.

```json
{
  "summary": "Concise account of the meaningful work unit.",
  "work_kinds": ["implementation"],
  "completion": "completed",
  "changes": [
    {
      "summary": "What changed.",
      "kind": "behavior",
      "affected_refs": ["repository-relative reference"],
      "user_visible_effect": "What the user can now do."
    }
  ],
  "decisions": [
    {
      "statement": "Durable technical or product decision.",
      "rationale": "User-facing rationale, not hidden chain-of-thought.",
      "alternatives": ["Alternative considered"],
      "consequences": "What this decision changes.",
      "reversal_conditions": "When it should be revisited."
    }
  ],
  "verification": [
    {
      "method": "test",
      "result": "passed",
      "command": "Command or manual scenario used.",
      "summary": "Observed result.",
      "evidence_refs": ["relevant reference"]
    }
  ],
  "blockers": [],
  "open_questions": [],
  "artifacts": [],
  "future_items": []
}
```

Valid completion values:

- `completed`
- `meaningful_progress`
- `blocked`
- `interrupted`
- `no_change`

Every future item must include:

- kind: `todo`, `expectation`, `risk`, `opportunity`, `technical_debt`, or `investigation`;
- title and description;
- agent-reported priority from 1–5;
- priority rationale;
- expected value;
- consequence if ignored;
- urgency;
- estimated effort;
- confidence.

Agent-reported priority is evidence, not accepted Trekie priority.

The full normative schema is in [M08 — MCP Work Report gateway](../../docs/product-design-bible/08-mcp-work-report-gateway.md#normative-input-schema).

## Blocker protocol

If blocked:

1. stop broad implementation work;
2. preserve all safe completed work and evidence;
3. mark the ticket `blocked`;
4. identify the exact missing Decision, dependency, permission, external state, or failing invariant;
5. explain what can proceed safely and what cannot;
6. submit a Work Report with the blocker and any future items;
7. do not start a downstream ticket or invent Trekie state to work around the blocker.

## Current execution order

Start only:

1. [Ticket 01 — Create a private workspace and capture the first thought](./issues/01-private-workspace-first-capture.md)

When Ticket 01 is done, recalculate the frontier from ticket blockers. Do not assume ticket number alone grants permission to start.

The early continuity chain is:

1. Ticket 01 — private workspace and first Capture
2. Ticket 02 — Capture to active Project
3. Ticket 03 — accepted Today plan
4. Ticket 04 — first complete Focus continuity loop

After the core chain opens additional branches, parallel work is allowed only where all declared blockers are done.

The final gate is:

- [Ticket 42 — Use Trekie for a complete real workday](./issues/42-complete-real-workday-grill.md)

Ticket 42 is not a substitute for the preceding slices. It verifies their integration across personal continuity, shared Projects, coding-agent reporting, mobile, accessibility, resilience, commercial flows, and data ownership.
