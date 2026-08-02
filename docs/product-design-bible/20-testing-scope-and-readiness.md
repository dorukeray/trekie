# Testing, scope, and build readiness

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

## Testing Decisions

### Highest test seam

The primary test seam is one deterministic, user-visible end-to-end product journey:

> Capture → Project → Today → Focus preparation → Active Focus → Blocked → intervention → Session completion → Project resume → Replanned Today → next Focus

This is the highest viable seam because the repository contains no implementation or lower-level test conventions. It validates the product’s proprietary mechanism with fewer seams than separate module tests.

The fixture is the Trekie Project defined in section 3.1. A passing implementation must exercise real navigation, persistence, user approval, and state transitions. Static screenshots do not pass.

### Additional behavioral seams

Additional seams are added only where the canonical journey cannot cover a material boundary:

1. Onboarding → first Focus.
2. Return after absence → rebuilt Today → short Focus.
3. Trial expiry → subscription or read-only/export path.
4. Offline Active Focus/session close → synchronized Resume.
5. Project completion → Artifact and remaining-work disposition.
6. Coding agent Work Report → durable receipt → private correlation → Trekie proposal → shared Project approval, including denial, duplication, revocation, and prompt-injection cases.

### What makes a good test

- It observes user-visible behavior, durable object state, or an external contract.
- It uses constitution vocabulary and realistic objects.
- It avoids component internals, private functions, generated wording exactness, and layout implementation details unless accessibility or responsive behavior depends on them.
- It proves both the intended transition and the prohibited silent mutation.
- It includes failure/recovery for boundaries that can lose continuity.
- It checks accessibility through roles, names, focus order, announcements, and non-pointer alternatives.

### Module coverage

- Today and planning: accepted-versus-proposed Plan behavior.
- Focus: preparation, active, blocker, pause, close, and resume state machine.
- Projects: next-action invariant, Decisions, Dependencies, completion.
- Capture/Inbox: provenance, classification approval, promotion trade-off.
- Notes: source integrity, conversion provenance, contextual relevance.
- Reviews: durable decisions and active-commitment governance.
- AI: proposal contract, permissions, staleness, reversal, manual fallback.
- Commercial: trial timing, Paywall, checkout idempotency, return destination.
- Resilience: local draft persistence, sync, conflicts.
- Agents/MCP: pairing, submission-only capability negotiation, Work Report validation, idempotency, correlation, future-item interpretation, authority, privacy, revocation, offline intake, and audit.

### Prior art

There is no test suite or implementation in the repository. No lower-level prior art exists to preserve. The constitution’s transition acceptance tests are the existing behavioral prior art; this Bible makes them executable and observable.

## Out of Scope

The following are outside this specification’s commercial V1:

- production code, technical framework selection, infrastructure, and deployment;
- general team project management, managerial administration, and multiplayer work beyond narrow shared Project continuity;
- public social feeds, competition, or leaderboards;
- full email client, CRM, financial aggregation, health analytics, medication management, calorie tracking, or workout programming;
- custom databases, arbitrary dashboards, extensive user-generated automation, marketplaces, or general publishing;
- sophisticated fully autonomous scheduling;
- advanced native calendar replacement features;
- hundreds of integrations;
- clinical diagnosis or therapeutic guidance;
- fantasy presentation or game economy;
- AI autonomy over consequential personal data;
- visual brand identity beyond behavior-ready semantic design tokens;
- exact student pricing;
- complex long-term life-management modules not required to sustain work.
- remote or internet-exposed MCP, agent-readable Trekie Resources, Trekie search, agent subscriptions, Trekie-to-agent notifications, agent mutation tools, and general agent automation.

## Further Notes

### Ten-session product-definition sprint

| Sessions | Deliverable | Exit condition |
|---:|---|---|
| 1–2 | Screen map and object model | Every V1 screen and relationship is named |
| 3–4 | Today and Focus loop | Canonical flow is clickable and passes timed start/close/resume tests |
| 5–6 | Projects and Capture | Active-Project invariant and Capture trade-off are observable |
| 7 | Planning and Recovery Mode | Proposal, override, replan, and Recovery rules pass |
| 8 | Notes and Decisions | Provenance and contextual retrieval pass |
| 9 | Review, progression, onboarding, and Paywall | Activation and commercial paths pass |
| 10 | Full-product grill and design freeze | Every issue is Decided, Deferred, Removed, or Requires user testing |

### Definition of ready to build

Coding may begin only when:

- every primary flow can be clicked from beginning to end;
- every screen has one clear purpose and primary action;
- all important objects and states are defined;
- AI proposals show reason, evidence, effect, and reversal;
- empty, loading, error, recovery, offline, stale, and return states are represented;
- mobile responsibilities are clear;
- no feature exists without supporting choosing, starting, focusing, continuity, finishing, learning, or sustainable work;
- the prototype can support a real workday without explanation;
- the canonical test seam passes with the Trekie fixture;
- the Work Report v1 seam proves submission-only MCP behavior, private correlation, consequential approval, shared Project visibility, revocation, and audit;
- all Requires user testing items have a prepared protocol and none block the core loop.

### Product-design completion standard

This Bible is design-complete as a specification when:

1. every section requested in the deliverable exists;
2. every V1 screen has a stated purpose, layout, behavior, primary action, and state behavior;
3. every consequential AI action has authority and reversal rules;
4. every active Project and unfinished Focus session satisfies continuity invariants;
5. every unresolved decision is classified;
6. acceptance criteria cover every V1 feature family;
7. the document and constitution use the same product language;
8. the MCP contract exposes one ingestion tool and no agent-readable Trekie state;
9. no production code has been changed.
