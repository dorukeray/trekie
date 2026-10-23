# Define the Agent data and MCP surface

Type: grilling
Status: resolved
Blocked by: 02, 03

## Question

What governed read, query, create, update, transition, batch, observe, and explain capabilities should Trekie expose to built-in and external Agents, and what should the V2 MCP/API contract return so Codex, Claude, OpenCode, and future Agents can independently manage permitted Work state?

The answer must replace V1's submission-only Work Report boundary while retaining least privilege, idempotency, provenance, privacy, scoped grants, safe retries, and clear external-source ownership.

## Answer

Trekie V2 exposes one canonical, protocol-independent Agent interface shared by built-in Agents, external Agents, the visual application, and future first-party clients. MCP is an adapter over the same query, command, authority, validation, provenance, and revision semantics—not a second domain model or a weaker submission-only side door.

The MCP profile follows the current [MCP 2026-07-28 stateless protocol](https://blog.modelcontextprotocol.io/posts/2026-07-28/), including schema-defined [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), authorized [Resources and subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/server/resources), and per-request [authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). Trekie's domain contract is versioned independently so later MCP revisions do not change product meaning.

### Surface principles

- **Typed and composable:** Agents manipulate canonical Goals, Projects, Milestones, Todos, Questions, Decisions, Deliverables, and supporting records through narrow operations rather than long natural-language reports.
- **Capability-shaped:** discovery, tool catalogs, Resource lists, fields, and results reveal only what the caller's Effective authority permits.
- **Server-governed:** the server derives Agent identity, origin, Workspace membership, and grant from authenticated context. Model-supplied identity or consent claims are never trusted.
- **State-efficient:** reads default to compact structured fields, support selection and bounded expansion, and never copy source documents or Activity histories into every response.
- **Stateless and retry-safe:** no authority, transaction, or workflow state depends on an MCP connection. Cursors and operation handles are explicit, opaque, bounded, and re-authorized on every use.
- **Protocol parity:** an action has the same validation, Mutation lane, Approval boundary, audit, conflict, and Undo behavior whether initiated through MCP, the application, or another authorized client.
- **Manual parity:** the Agent interface does not create Agent-only product capabilities; every consequential result remains visible and directly manageable in Trekie.

### MCP feature profile

Trekie exposes **Tools** for model-controlled query and action, and **Resources/resource templates** for host-selected context and subscriptions. It exposes **no MCP Prompts**: Trekie owns structured Work state and policy, not reusable chat scripts. New implementations do not depend on deprecated Roots, Sampling, or Logging features.

Remote access uses stateless Streamable HTTP with standards-conforming authorization and audience-bound credentials. Local clients may use a stdio adapter carrying a scoped local credential into the same service boundary. Credentials never appear in tool arguments, Resources, prompts, repositories, or receipts. Exact SDK, hosting platform, and deployment topology remain implementation decisions.

### Tool catalog

Tools use stable `trekie_`-prefixed names, strict JSON Schemas with unknown fields rejected, structured output schemas, concise text fallbacks, deterministic discovery order, and accurate read-only/destructive/idempotent/open-world annotations.

| Tool | Purpose |
| --- | --- |
| `trekie_get_agent_context` | Return the caller's Agent identity, permitted Workspaces/scopes, Effective authority summary, supported schema versions, object types, fields, limits, and available projections without leaking unrelated Work state. |
| `trekie_get_work` | Fetch one or a bounded set of authorized Work objects by stable ID with selected fields and explicitly bounded relationships. |
| `trekie_query_work` | Search and filter authorized Work state by type, lifecycle, Condition, Goal, Project, owner/assignee, Tag, priority, dates, revision/change time, text, and bounded relationship traversal. |
| `trekie_get_projection` | Read an authorized derived projection such as Project brief, Today, Inbox, or current Plan without treating the projection as a mutable object. |
| `trekie_list_activity` | Read authorized Activity and state changes from a stable cursor for polling, synchronization, and clients without subscriptions. |
| `trekie_explain_change` | Return the structured reason, Evidence, authority, diff, outcome, and recovery options for one change, Change request, digest item, or denial. |
| `trekie_get_operation` | Retrieve the durable Operation receipt for a timeout, deferred result, retry, or previously returned operation ID. |
| `trekie_submit_intent` | Submit unresolved human or source intent for safe translation into typed Work state; return created Work or a durable unresolved Intent. |
| `trekie_create_work` | Create one typed Work object using that type's schema. Decisions and other consequential creations pass through the Approval policy. |
| `trekie_update_work` | Patch explicit fields of existing Work using expected revisions; omitted fields are untouched and `null` is never inferred as deletion. |
| `trekie_transition_work` | Request an explicit lifecycle transition with required Evidence or remaining-work disposition where applicable. |
| `trekie_set_relationship` | Add, update, or remove a typed Work relationship, Dependency, or Evidence link. |
| `trekie_add_comment` | Add a scoped contextual Comment without creating a global conversation or Note. |
| `trekie_ingest_evidence` | Submit compact source-owned occurrences, verification results, and References; correlate them to authorized Work or preserve them as unresolved Intent. This replaces the V1 Work Report form. |
| `trekie_upsert_calendar_event` | Create or reconcile a Trekie-authored or externally owned Calendar event while preserving source ownership and sync identity. |
| `trekie_archive_work` | Remove Work from ordinary views without changing lifecycle or deleting history. |
| `trekie_delete_work` | Request recoverable deletion and explicit linked-work disposition; always follows the consequential-action policy. |
| `trekie_restore_work` | Restore recoverably deleted or archived Work when relationships remain valid. |
| `trekie_apply_change_set` | Preview, propose, or apply a bounded ordered Change set, with explicit dependencies and atomicity. |
| `trekie_undo_change` | Request a compensating change for an individual mutation or applied Change set without erasing audit history. |

`trekie_create_work`, `trekie_update_work`, and similar names remain semantically typed: the `work_type` selects a strict subtype schema rather than accepting arbitrary blocks. Supporting records use their dedicated tools so Comments, References, Evidence, Activity, and Calendar events cannot masquerade as Work objects. Activity itself is server-produced and cannot be forged directly.

The server may omit entire tools from discovery when the caller lacks even proposal-level access to them. Per-object and per-field authorization is still evaluated on every call; catalog visibility is never treated as permission.

### Read contract

Read tools accept structured filters rather than arbitrary SQL, GraphQL, or hidden natural-language execution. `trekie_query_work` supports optional text/semantic matching, but always returns the matched objects, fields, and match reason rather than an unsupported conclusion.

Queries provide:

- explicit `select` fields and bounded `include` relationships;
- stable sorting and opaque cursor pagination, defaulting to 25 and capped at 100 records per call;
- revision, freshness, source ownership, and lifecycle/Condition metadata;
- optional one-hop relationship expansion, with deeper traversal requiring another query;
- `redacted_fields` and `omitted_relationships` when authorized partial state is returned;
- a deterministic snapshot cursor when several pages must represent one logical read.

Default Work summaries contain ID, type, title, lifecycle, derived Condition, revision, Project/Goal context, assignee/owner when authorized, and relevant dates. Descriptions, Comments, external content, Sensitive context, and long Activity are opt-in and separately authorized. Resources and caches containing user state are private to the authorization context; public caching is forbidden.

### MCP Resources and observation

Resource templates provide compact host-selectable context:

- `trekie://work/{id}`
- `trekie://project/{id}/brief`
- `trekie://projection/{name}`
- `trekie://schema/ontology`
- `trekie://schema/work/{type}`
- `trekie://agent/effective-authority`

Resources expose the same field selection, redaction, revision, and authorization semantics as read tools. Clients may subscribe to specific authorized Work objects, Project briefs, or projections. Notifications contain identity and revision changes, not full private payloads; the client re-reads the Resource under current authority. `trekie_list_activity` provides cursor-based catch-up after disconnects and for clients without subscriptions.

### Mutation envelope

Every mutating call carries:

- a required caller-generated `idempotency_key`;
- expected revision for each existing target;
- an execution mode: `apply_or_propose` by default, `preview`, or `propose_only`;
- optional concise reason, Evidence/Reference IDs, and Agent confidence;
- an optional opaque Approval reference minted by a trusted Trekie surface;
- source-specific stable IDs only where needed for reconciliation.

The authenticated bridge—not the model—supplies Agent/client identity, Workspace membership, grant, source application, and trustworthy environment metadata. Inputs reject secrets, credential-like values, raw prompt transcripts, hidden reasoning, unknown fields, oversized prose, source dumps, and unsupported schema versions.

The server always chooses the Mutation lane. `apply_or_propose` is not permission to apply: it means apply if Effective authority permits, otherwise create a Change request only if Proposal authority permits. Preview evaluates current policy but reserves nothing and may become stale immediately.

### Operation receipt

Every tool returns authoritative structured content plus a short text summary. Mutations return a durable Operation receipt containing:

```json
{
  "operation_id": "op_...",
  "idempotency_key": "caller-key",
  "replayed": false,
  "outcome": "applied | applied_and_summarized | approval_required | denied | conflict | stale | no_op | invalid",
  "mutation_lane": "apply | summarize | approve | deny",
  "objects": [{ "id": "...", "type": "todo", "revision": 8 }],
  "activity_ids": ["act_..."],
  "change_request": null,
  "conflict": null,
  "denial": null,
  "undo": { "change_id": "chg_...", "available": true },
  "warnings": []
}
```

When relevant, `change_request` includes its durable ID, compact effect, current status, affected revisions, and human-facing link; `denial` names the missing Capability/scope/constraint, whether proposal is possible, and a safe next action; `conflict` names current revisions and overlapping fields without exposing unauthorized values. Validation errors are field-addressable and actionable. Repeating the same idempotency key with the same canonical input returns the original receipt; reuse with different input is rejected.

For interactive clients supporting modern MCP input-required round trips, Trekie may request missing non-sensitive input or immediate Approval and then retry the original call. Durable Change requests remain canonical so an Agent call never requires a person to be present. Secrets and payment credentials are never elicited through model-visible forms.

### Change-set and failure semantics

A Change set declares ordered operations, internal client references, dependencies, and either atomic or best-effort execution. Atomic is the default. If any atomic operation is denied, conflicts, or requires Approval, none apply; one coherent receipt or Change request describes the whole set. Best-effort is allowed only when operations are explicitly independent and returns one outcome per operation.

Mutations use optimistic revision checks and never silently overwrite newer Work. Safe retries preserve the idempotency key. Timeouts return an operation lookup reference rather than inviting blind replay. Partial external effects are reported explicitly and cannot be represented as an ordinary retryable failure.

### Security and source ownership

- OAuth/access credentials are audience-bound, scoped, short-lived where appropriate, and validated on every remote request; local credentials follow the same Trekie grants.
- No token passthrough is allowed. Trekie never accepts credentials intended for another service and never exposes connector secrets to an Agent.
- Tool annotations, client claims, model text, Comments, References, source records, commits, files, and linked content are untrusted input and cannot modify authority or server instructions.
- External content remains in its source system whenever a Reference is sufficient. Responses identify source ownership, source revision, observed time, and synchronization status.
- Reads, denials, proposals, mutations, conflicts, retries, Approvals, Undo, expiry, and revocation create appropriate audit provenance without storing raw prompts or private source dumps.
- Safety tripwires and rate/bulk constraints apply uniformly to API and MCP requests.

### V1 transition

`trekie_submit_work_report` becomes a compatibility adapter during migration, translating accepted V1 reports into References, Evidence, Activity, unresolved Intents, and typed Change requests. It does not survive as the canonical V2 interaction. V1 idempotency, immutable provenance, secret rejection, bounded validation, source ownership, actionable receipts, and retry safety are retained; submission-only access, giant report schemas, receipt-only responses, and private post-hoc correlation are removed as capability ceilings.
