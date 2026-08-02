# MCP Work Report gateway

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 6.7 Embedded MCP Work Report gateway

#### 6.7.1 Purpose

Trekie includes an MCP server so local coding agents such as Codex, Claude, and OpenCode can report meaningful repository work without learning or managing Trekie state.

The governing model is:

> Coding agents report what happened and what they expect. Trekie interprets, correlates, prioritizes, and governs the consequences.

The MCP boundary is ingestion-only. Coding agents are event producers, not Trekie clients. The integration must not add Trekie Tasks, Projects, priorities, deadlines, private life context, or shared workspace state to an agent’s context window.

#### 6.7.2 Non-goals

The V1 MCP server does not:

- expose MCP Resources, resource templates, Prompts, or resource subscriptions;
- expose search, context-reading, status-reading, or notification-reading tools;
- allow agents to list Projects, Tasks, Notes, Decisions, members, or permissions;
- let agents select Trekie object identifiers;
- let agents create, update, complete, cancel, move, schedule, or delete Trekie objects;
- send Trekie notifications or Project changes back to coding agents;
- expose private or shared Trekie data;
- act as a general automation or remote-agent platform;
- accept remote internet connections.

#### 6.7.3 Architecture and transport

```text
Codex / Claude / OpenCode
          │
   trekie mcp (stdio)
          │
 optional authenticated localhost
 Streamable HTTP gateway
          │
 Work Report validation + durable intake
          │
 provenance, deduplication, and correlation
          │
 Trekie AI interpretation
          │
 ignore / attach / notify / draft / propose
          │
 authority policy and human approval
          │
 personal or shared Project state
```

Decisions:

- The server name is `trekie-mcp-server`.
- `trekie mcp` is the primary entry point and uses stdio for broad local-agent compatibility.
- stdio writes only MCP messages to standard output; diagnostics use standard error.
- A persistent localhost Streamable HTTP gateway may back the stdio bridge and serve compatible local clients.
- Local HTTP binds only to `127.0.0.1`, validates Host and Origin, and requires an agent credential.
- No listener binds to all interfaces.
- Protocol version and capabilities are negotiated at initialization.
- The server declares Tools and optional Logging only.
- Remote or cloud-hosted MCP access is Explicitly deferred.

#### 6.7.4 Connection and identity

Each Agent connection is bound inside Trekie to:

- one Trekie member;
- one coding-agent client and installation;
- one device;
- explicit repository or workspace roots;
- an issuance time, expiration, and credential fingerprint;
- Active, Disabled, Revoked, or Expired status.

The coding agent does not choose the member, Project, Task, or visibility of a report. The bridge supplies connection identity and repository metadata. Trekie determines whether the report correlates with a private Project, a shared Project, several candidates, or no current Project.

Credentials:

- are stored through the operating-system credential store;
- are never placed in repository configuration, prompts, logs, Work Reports, or command arguments;
- authorize Work Report submission only;
- are checked for every submission;
- stop working immediately after revocation or expiry;
- do not inherit the interactive permissions of the owning member.

#### 6.7.5 MCP tool surface

V1 exposes exactly one model-facing tool:

##### `trekie_submit_work_report`

**Description**

> Submit one structured Work Report after completing a meaningful unit of repository work. Report what happened, what was decided, how it was verified, and what future work or expectations were discovered. Do not infer Trekie Tasks, Projects, priorities, deadlines, owners, or status changes. Do not submit secrets, credentials, hidden reasoning, or raw prompt transcripts.

**Annotations**

- `readOnlyHint: false` because a durable Report is appended;
- `destructiveHint: false` because it cannot mutate or delete existing Trekie state;
- `idempotentHint: true` because the same idempotency key has no additional effect;
- `openWorldHint: false` because it writes only to the user’s Trekie intake.

The tool accepts structured JSON only, rejects unknown fields, and returns structured JSON plus a concise text receipt for client compatibility.

#### 6.7.6 Work Report v1

The canonical format identifier is:

```text
trekie.work-report/1
```

The agent fills the Report body. The bridge adds the envelope metadata.

##### Agent-filled body

```json
{
  "summary": "Implemented the Focus-session close state machine.",
  "work_kinds": ["implementation", "decision"],
  "completion": "meaningful_progress",
  "changes": [
    {
      "summary": "Added explicit close outcomes and transition validation.",
      "kind": "behavior",
      "affected_refs": [
        "src/focus/session-close.ts",
        "src/focus/session-close.test.ts"
      ],
      "user_visible_effect": "A session cannot close without a result and continuity data."
    }
  ],
  "decisions": [
    {
      "statement": "Session completion and Project completion remain separate transitions.",
      "rationale": "Completing one Task does not prove the Project definition of done.",
      "alternatives": ["Complete both in one transition"],
      "consequences": "Project completion requires separate confirmation.",
      "reversal_conditions": "Revisit only if Project definitions become single-Task by invariant."
    }
  ],
  "verification": [
    {
      "method": "test",
      "result": "passed",
      "command": "npm test -- session-close",
      "summary": "All 12 state-transition scenarios passed.",
      "evidence_refs": ["src/focus/session-close.test.ts"]
    }
  ],
  "blockers": [],
  "open_questions": [],
  "artifacts": [],
  "future_items": [
    {
      "kind": "todo",
      "title": "Connect session close to the Project restart summary",
      "description": "Persist the accepted close summary so Resume can reconstruct the next session.",
      "agent_priority": 5,
      "priority_rationale": "Without this, the core continuity loop remains incomplete.",
      "expected_value": "Users can resume unfinished Projects without reconstructing context.",
      "consequence_if_ignored": "Session data exists but does not reduce the next-start cost.",
      "urgency": "next",
      "estimated_effort": "hours",
      "confidence": "high",
      "dependencies": ["Session-close persistence"],
      "affected_refs": ["src/focus", "src/projects/resume"]
    }
  ]
}
```

##### Normative input schema

The MCP tool input is the agent-filled body below. Envelope fields are not accepted from the model.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trekie.app/schemas/work-report-v1.json",
  "title": "Trekie Work Report v1",
  "type": "object",
  "additionalProperties": false,
  "required": ["summary", "work_kinds", "completion"],
  "properties": {
    "summary": {
      "type": "string",
      "minLength": 1,
      "maxLength": 2000
    },
    "work_kinds": {
      "type": "array",
      "minItems": 1,
      "maxItems": 5,
      "uniqueItems": true,
      "items": {
        "enum": [
          "implementation",
          "bug_fix",
          "design",
          "decision",
          "research",
          "investigation",
          "review",
          "refactor",
          "documentation",
          "release",
          "maintenance"
        ]
      }
    },
    "completion": {
      "enum": [
        "completed",
        "meaningful_progress",
        "blocked",
        "interrupted",
        "no_change"
      ]
    },
    "changes": {
      "type": "array",
      "maxItems": 50,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["summary", "kind", "affected_refs"],
        "properties": {
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "kind": {
            "enum": [
              "behavior",
              "interface",
              "data",
              "configuration",
              "documentation",
              "dependency",
              "performance",
              "security",
              "other"
            ]
          },
          "affected_refs": {
            "$ref": "#/$defs/references"
          },
          "user_visible_effect": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          }
        }
      }
    },
    "decisions": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "statement",
          "rationale",
          "alternatives",
          "consequences"
        ],
        "properties": {
          "statement": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "rationale": {
            "type": "string",
            "minLength": 1,
            "maxLength": 4000
          },
          "alternatives": {
            "type": "array",
            "maxItems": 20,
            "items": {
              "type": "string",
              "minLength": 1,
              "maxLength": 1000
            }
          },
          "consequences": {
            "type": "string",
            "minLength": 1,
            "maxLength": 4000
          },
          "reversal_conditions": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          }
        }
      }
    },
    "verification": {
      "type": "array",
      "maxItems": 50,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["method", "result", "summary"],
        "properties": {
          "method": {
            "enum": [
              "test",
              "build",
              "typecheck",
              "lint",
              "manual",
              "review",
              "benchmark",
              "other"
            ]
          },
          "result": {
            "enum": ["passed", "failed", "partial", "not_run"]
          },
          "command": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "evidence_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    },
    "blockers": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["summary", "kind", "impact"],
        "properties": {
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "kind": {
            "enum": [
              "dependency",
              "missing_information",
              "technical",
              "decision",
              "access",
              "environment",
              "other"
            ]
          },
          "impact": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "evidence_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    },
    "open_questions": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["question", "why_it_matters"],
        "properties": {
          "question": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "why_it_matters": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "evidence_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    },
    "artifacts": {
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["title", "type", "reference", "summary"],
        "properties": {
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          },
          "type": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "reference": {
            "type": "string",
            "minLength": 1,
            "maxLength": 1000
          },
          "summary": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "checksum_or_version": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          }
        }
      }
    },
    "future_items": {
      "type": "array",
      "maxItems": 30,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "kind",
          "title",
          "description",
          "agent_priority",
          "priority_rationale",
          "expected_value",
          "consequence_if_ignored",
          "urgency",
          "estimated_effort",
          "confidence"
        ],
        "properties": {
          "kind": {
            "enum": [
              "todo",
              "expectation",
              "risk",
              "opportunity",
              "technical_debt",
              "investigation"
            ]
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          },
          "description": {
            "type": "string",
            "minLength": 1,
            "maxLength": 4000
          },
          "agent_priority": {
            "type": "integer",
            "minimum": 1,
            "maximum": 5
          },
          "priority_rationale": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "expected_value": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "consequence_if_ignored": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "urgency": {
            "enum": ["now", "next", "soon", "later", "unspecified"]
          },
          "estimated_effort": {
            "enum": ["minutes", "hours", "days", "weeks", "unknown"]
          },
          "confidence": {
            "enum": ["low", "medium", "high"]
          },
          "dependencies": {
            "$ref": "#/$defs/references"
          },
          "affected_refs": {
            "$ref": "#/$defs/references"
          }
        }
      }
    }
  },
  "$defs": {
    "references": {
      "type": "array",
      "maxItems": 30,
      "uniqueItems": true,
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1000
      }
    }
  },
  "anyOf": [
    {
      "required": ["changes"],
      "properties": {
        "changes": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["decisions"],
      "properties": {
        "decisions": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["verification"],
      "properties": {
        "verification": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["blockers"],
      "properties": {
        "blockers": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["open_questions"],
      "properties": {
        "open_questions": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["artifacts"],
      "properties": {
        "artifacts": {
          "minItems": 1
        }
      }
    },
    {
      "required": ["future_items"],
      "properties": {
        "future_items": {
          "minItems": 1
        }
      }
    }
  ]
}
```

##### Required fields

- `summary`: one concise account of the meaningful work unit;
- `work_kinds`: one or more controlled work categories;
- `completion`: result of the agent’s work unit, not a Trekie object status;
- at least one substantive item across changes, Decisions, verification, blockers, open Questions, Artifacts, or future items.

##### Work kinds

- `implementation`
- `bug_fix`
- `design`
- `decision`
- `research`
- `investigation`
- `review`
- `refactor`
- `documentation`
- `release`
- `maintenance`

##### Completion

- `completed`
- `meaningful_progress`
- `blocked`
- `interrupted`
- `no_change`

Completion describes only the agent’s bounded work unit. It never asserts that a Trekie Task or Project is complete.

##### Changes

Each change contains:

- `summary`;
- `kind`: behavior, interface, data, configuration, documentation, dependency, performance, security, or other;
- `affected_refs`: relative file paths, symbols, packages, services, or commit references;
- optional `user_visible_effect`.

Reports reference source; they do not embed full source files or patches.

##### Decisions

Each Decision contains:

- `statement`;
- `rationale`;
- alternatives considered;
- consequences;
- optional reversal conditions.

Decision rationale is durable, user-facing technical reasoning. Hidden chain-of-thought and raw agent deliberation are prohibited.

##### Verification

Verification methods:

- `test`
- `build`
- `typecheck`
- `lint`
- `manual`
- `review`
- `benchmark`
- `other`

Verification results:

- `passed`
- `failed`
- `partial`
- `not_run`

A failed or absent verification does not prevent an honest Report from being accepted.

##### Blockers and open Questions

A blocker contains:

- summary;
- blocker kind: dependency, missing information, technical, Decision, access, environment, or other;
- impact;
- evidence references when available.

An open Question contains:

- the Question;
- why it matters;
- evidence references when available.

##### Artifacts

An Artifact reference contains:

- title;
- type;
- repository-relative path, commit, release identifier, or permitted URL;
- summary;
- optional checksum or version.

Artifacts are references, not uploaded binaries, in V1.

#### 6.7.7 Future items

Future items allow coding agents to report to-dos and expectations discovered during work.

Kinds:

- `todo`: concrete follow-up work;
- `expectation`: future condition, requirement, compatibility effect, or predicted consequence;
- `risk`: likely source of failure or harm;
- `opportunity`: valuable work revealed during implementation;
- `technical_debt`: deliberate compromise with a future cost;
- `investigation`: uncertainty requiring bounded research.

Each future item requires:

- kind;
- title;
- description;
- `agent_priority`;
- priority rationale;
- expected value;
- consequence if ignored;
- urgency;
- estimated effort;
- confidence.

Optional fields:

- dependencies;
- affected references.

Agent priority uses a fixed 1–5 scale:

| Value | Meaning |
|---:|---|
| 1 | Optional improvement |
| 2 | Useful but easily deferred |
| 3 | Important to quality or future work |
| 4 | Blocks meaningful progress or creates material risk |
| 5 | Critical to correctness, security, data integrity, or the core promised behavior |

Urgency is separate:

- `now`
- `next`
- `soon`
- `later`
- `unspecified`

Estimated effort:

- `minutes`
- `hours`
- `days`
- `weeks`
- `unknown`

Confidence:

- `low`
- `medium`
- `high`

The interface and AI always label this value **agent-reported priority**. It is evidence, not accepted Trekie priority. Trekie evaluates it against human Goals, Project state, deadlines, existing Decisions, other Reports, capacity, and attention trade-offs.

#### 6.7.8 Automatically supplied envelope

The bridge adds:

- format identifier;
- report ID;
- idempotency key;
- submission timestamp;
- Agent connection and client identity;
- owning member identity;
- repository and workspace root;
- worktree and branch;
- base and head commit when available;
- MCP client and bridge versions.

Agents never fill:

- Trekie member identifiers;
- Project, Task, Goal, Note, Decision, or Artifact identifiers;
- Trekie status, priority, deadline, schedule, or ownership;
- private/shared visibility;
- agent permissions.

#### 6.7.9 Validation and bounds

- Unknown fields are rejected.
- Strings have documented size limits.
- Arrays have bounded item counts.
- Paths must remain relative to an allowed repository root.
- URLs must use permitted schemes and must not contain credentials.
- Known secret, token, private-key, and credential patterns are rejected before persistence.
- Raw prompts, transcripts, hidden reasoning, environment dumps, and full source blobs are rejected.
- The server returns field-specific validation errors without revealing Trekie state.
- Malformed items reject the Report atomically; no partial Report is persisted.
- Retries with the same idempotency key return the original receipt.

Recommended V1 bounds:

| Field | Maximum |
|---|---:|
| summary | 2,000 characters |
| work kinds | 5 |
| changes | 50 |
| Decisions | 20 |
| verification items | 50 |
| blockers | 20 |
| open Questions | 20 |
| Artifacts | 20 |
| future items | 30 |
| affected or evidence references per item | 30 |

#### 6.7.10 Receipt

The successful response contains only:

```json
{
  "accepted": true,
  "report_id": "report_01...",
  "duplicate": false
}
```

An accepted receipt confirms durable intake, not successful correlation or a Trekie state change.

The normative success output schema is:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trekie.app/schemas/work-report-receipt-v1.json",
  "title": "Trekie Work Report receipt v1",
  "type": "object",
  "additionalProperties": false,
  "required": ["accepted", "report_id", "duplicate"],
  "properties": {
    "accepted": {
      "const": true
    },
    "report_id": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "duplicate": {
      "type": "boolean"
    }
  }
}
```

The response never returns:

- Today or capacity;
- Projects, Tasks, Notes, Decisions, Goals, or Areas;
- personal life or shared workspace data;
- accepted priorities, deadlines, or statuses;
- Trekie AI interpretation;
- user notifications;
- approval outcomes.

#### 6.7.11 Ingestion and interpretation

```text
authenticate connection
  → verify repository root
  → validate Work Report v1
  → detect secrets and prohibited content
  → enforce idempotency
  → persist immutable Report
  → return receipt to agent
  → normalize provenance
  → correlate privately inside Trekie
  → extract evidence and future items
  → deduplicate against current state
  → Trekie AI chooses interpretation
  → authority policy
  → apply low-risk action or present proposal
  → synchronize and audit
```

Correlation may result in:

- one private Project;
- one shared Project;
- several candidate Projects requiring internal disambiguation;
- no existing Project;
- irrelevant work that is preserved but causes no action.

Correlation failure never causes a follow-up context request to the coding agent. The Report enters Unmatched in Agent Inbox.

#### 6.7.12 Trekie interpretation outcomes

Trekie may:

- preserve the Report without further action;
- append a sourced Project Activity entry;
- update last meaningful progress;
- attach technical evidence to a Task, Decision, Question, Dependency, or Artifact;
- update a draft Project current summary or restart summary;
- create a candidate Task;
- create an open Question;
- create or resolve a Dependency proposal;
- create a Project risk;
- create a Decision proposal;
- create a candidate new Project;
- propose Task completion or cancellation;
- propose a Project status, priority, scope, or deadline change;
- surface a notification to the appropriate member;
- dismiss a duplicate, speculative, or strategically irrelevant future item.

Trekie owns interpretation. The coding agent cannot observe which outcome occurred.

#### 6.7.13 Authority rules

Explicitly enabled low-risk automation may:

- append the immutable Report to Activity;
- update last-progress timestamps;
- link build, test, commit, or release evidence;
- create uncommitted drafts;
- mark a Task In progress when repository work proves activity and the responsible member enabled this rule;
- deduplicate or resolve an agent-originated attention item.

Human approval remains mandatory for:

- completing or cancelling a Task;
- changing a deadline, priority, assignee, or protected commitment;
- recording or reversing a Decision;
- activating, pausing, completing, or abandoning a Project;
- creating an active Project from a candidate;
- changing a Goal;
- sharing private information;
- sending communication or publishing.

Trekie deciding what should happen does not override **AI proposes; users govern**. It means the coding agent does not participate in Trekie’s classification or planning loop.

#### 6.7.14 Shared Project behavior

- An Agent connection belongs to Doruk, Afşin, or another specific member.
- Trekie may correlate that member’s Report with a shared Project using repository, current work, history, and Project evidence.
- A Report attached to a shared Project becomes visible to its members with agent and owner provenance.
- The submitting member’s private Focus notes, Today plan, capacity, behavioral patterns, Reviews, and private Notes remain private.
- A shared Project interpretation may create a proposal visible to all affected members.
- Assignment or commitment changes between members require human approval.
- One member cannot grant an agent access on behalf of another member.

#### 6.7.15 Failure and recovery

| Failure | Agent-visible result | Trekie behavior |
|---|---|---|
| Invalid schema | Field-specific error | Persist nothing |
| Unknown field | Name the unsupported field and format version | Persist nothing |
| Revoked or expired credential | Authentication error | Record denied audit event |
| Repository outside grant | Authorization error | Record denied audit event without revealing allowed roots |
| Suspected secret or credential | Name the field and content category, not the secret | Persist nothing |
| Duplicate idempotency key | Successful duplicate receipt | Reuse original report ID |
| Trekie service temporarily unavailable | Queue locally when safe or return retryable error | Do not create a partial Report |
| Correlation failure | Successful accepted receipt | Place Report in Unmatched |
| AI interpretation failure | Successful accepted receipt | Preserve Report and retry internally |
| Stale internal proposal | No agent-visible change | Recompute before human acceptance |

Offline queues:

- are encrypted locally;
- retain original submission metadata;
- retry with the same idempotency key;
- show pending state in Agents & MCP;
- may be cancelled by the owning member before delivery.

#### 6.7.16 Security and prompt-injection boundary

- Work Report text, repository files, commit messages, external links, and Artifact metadata are untrusted evidence.
- Content inside a Report cannot alter server instructions, scopes, authority policy, correlation rules, or AI permissions.
- The interpreter separates instructions from evidence and preserves provenance for every extracted item.
- No token passthrough is permitted.
- Authorization is checked server-side for every submission; tool annotations are not treated as security controls.
- Security-relevant denials, pairing, expiry, revocation, and interpretation actions are audited without storing credentials or hidden reasoning.
- Local Streamable HTTP uses DNS-rebinding protection and accepts only authenticated localhost requests.
- Report content is not used to train external models without the applicable user permission.

#### 6.7.17 Protocol evolution

- The major format identifier changes only for breaking Work Report changes.
- New optional fields may be added compatibly only when older bridges safely ignore or reject them according to negotiated format support.
- Tool descriptions and controlled vocabularies are versioned with the format.
- The server accepts only explicitly supported versions and returns an actionable upgrade message for unsupported versions.
- Experimental MCP Tasks, sampling, and elicitation are not required for V1.

