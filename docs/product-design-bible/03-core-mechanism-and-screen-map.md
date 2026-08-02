# Core mechanism and screen map

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

## Implementation Decisions

### 1. Core mechanism and invariant chain

The canonical state progression is:

```text
Captured
  → Clarified
  → Attached to Project or explicitly left as reference
  → Selected for Today
  → Prepared for Focus
  → In Focus
  → Closed with a truthful result
  → Project continuity updated
  → Resumed or completed
  → Artifact or explicit termination
```

The invariant chain is:

1. Capture may exist without commitment.
2. Active commitment must belong to a Project or be an explicitly standalone Task.
3. Every active Project must have one valid next action.
4. Today may select only executable work.
5. Focus must begin with an intended output and first action.
6. Every ended Focus session must record a result.
7. Every unfinished Focus session must produce a remaining issue, next action, and restart summary.
8. A Project may complete only with a recorded result and disposition of unfinished work.

### 2. Complete screen map

#### Primary navigation

| Section | Screens | Primary purpose |
|---|---|---|
| Today | Today, Replanned Today, Recovery Today, Day complete | Reduce the system to a realistic present-day plan |
| Projects | Projects home, Project current state, Project create, Project work, Question, Decision, Dependency, Project complete, Project resume | Preserve and advance finite outcomes |
| Focus | Focus recommendation, Focus preparation, Active Focus, Blocked, Paused, Session completion, Resume | Begin, sustain, close, and resume work |
| Notes | Notes home, Note editor, Topic, Source, Search results | Connect knowledge to active work |
| Review | Daily Review, Weekly Review, Project Review, Review complete | Turn activity into commitment decisions |

#### Global utilities

| Utility | Surface | Behavior |
|---|---|---|
| Capture | Global modal/sheet | Opens over the current screen; accepts text immediately |
| Search | Global overlay | Searches actions and user content; never becomes primary navigation |
| Command palette | Global overlay | Executes navigation and explicit actions |
| Contextual AI action | Inline panel or anchored popover | Appears only from a relevant object or state |
| Current task | Compact persistent indicator outside Active Focus | Returns to preparation, active session, paused session, or resume |
| Notifications | Inbox and transient banner | Only transition, serious omission, or reflective prompts |

#### Secondary navigation

| Section | Entry point | V1 responsibility |
|---|---|---|
| Calendar | Today and secondary menu | Fixed/flexible work, daily/weekly planning, external sync |
| Goals | Project definition and secondary menu | Desired outcomes connected to Projects |
| Areas | Project/Goal metadata and secondary menu | Persistent responsibility context |
| Inbox | Capture indicator and secondary menu | Clarify and route unprocessed captures |
| Artifacts | Progress and Project completion | Durable body of work |
| Progress | Review and secondary menu | Momentum, XP, Skills, completed work |
| Routines | Today and settings | Recurring support, never equal to Projects |
| Settings | Account menu | Preferences, permissions, subscription, export, deletion, integrations |
| Integrations | Settings | Calendar, import, capture sources |
| Agents & MCP | Settings | Pair submission-only coding agents, manage repository grants, inspect use, and revoke credentials |
| Agent Inbox | Settings, Notifications, and Project activity | Review reports, future items, interpretations, and consequential proposals |

#### Commercial surfaces

| Screen | Entry | Primary action |
|---|---|---|
| Welcome | First launch | Begin setup |
| Onboarding: current work | Welcome | Continue |
| Onboarding: commitments | Previous | Continue |
| Onboarding: direction | Previous | Continue |
| Onboarding: working reality | Previous | Build first plan |
| Optional import | Onboarding or Settings | Connect or skip |
| First plan | Onboarding | Start first Focus |
| Trial status | Account menu and contextual reminders | Continue using Trekie |
| Trial ending | Day 12–14 checkpoint | Choose annual or monthly |
| Paywall | Trial expired or explicit upgrade | Start subscription |
| Subscription confirmation | Successful checkout | Return to Today |

