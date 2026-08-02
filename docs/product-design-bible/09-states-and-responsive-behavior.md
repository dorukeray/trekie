# States and responsive behavior

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 7. Empty, loading, error, recovery, and return states

#### 7.1 Global state rules

| State | Required behavior | Prohibited behavior |
|---|---|---|
| Empty | Explain the screen’s purpose and offer one real first action | Decorative sample dashboards or many equal CTAs |
| Loading | Preserve known content, show progress in the affected region, keep safe actions available | Blank full-screen spinner for ordinary fetches |
| Error | State what failed, what was preserved, and the next recovery action | Generic “Something went wrong” alone |
| Offline | Save drafts locally, label sync status, retry automatically and manually | Discarding Capture, Note, Focus, or close data |
| Stale | Show last updated time and changed scope; prevent stale consequential acceptance | Silent refresh that overwrites edits |
| Recovery | Restore the last safe draft and identify unsynchronized changes | Pretending recovered data was fully saved |
| Return | Summarize state and offer the cheapest useful continuation | Backlog-first or overdue-wall entry |
| Permission denied | Explain the missing permission and manual alternative | Blocking unrelated product use |

#### 7.2 Screen-state matrix

| Surface | Empty | Loading | Error/recovery | Return |
|---|---|---|---|---|
| Today | Ask capacity, then build one outcome and task | Keep date/fixed events; skeleton only proposal regions | Keep last accepted plan; offer retry or manual edit | Rebuild-from-today after 3+ inactive days |
| Focus preparation | Offer Task selection when entered directly | Preserve selected Task; load context progressively | Start remains available without optional AI/context | Reopen exact prepared draft |
| Active Focus | Not applicable; session cannot be active without output | Never block on network; timer is local | Preserve timer, notes, captures; show sync status | Resume active/paused session |
| Blocked | If no description, show blocker types | Preserve session; intervention region loads | Manual intervention and end-as-blocked remain | Reopen blocker and previous recommendation |
| Session completion | Result selection is the intentional initial state | Draft fields may load independently | Preserve local close draft; retry AI or write manually | Reopen unsaved close before any other session |
| Project current state | New Project shows definition and next-action prompt | Show last known state | Edits remain local; activity error does not hide current state | Show restart summary first |
| Inbox | Explain Capture and open it | Existing items remain actionable | Failed routing returns item to Inbox with draft preserved | Resume oldest in-progress classification |
| Notes | Offer New Note and Capture | Existing relevant content remains | Editor is local-first; source fetch failure is isolated | Reopen last draft only when user chose Continue |
| Review | Explain cadence and allow Skip | Stages already loaded remain usable | Preserve stage progress | Resume exact Review stage |
| Agent Inbox | Explain how to connect an agent | Existing Reports remain readable while interpretation loads | Preserve immutable Report; retry interpretation separately | Resume highest-impact pending proposal or unmatched Report |
| Agents & MCP | Offer Connect coding agent | Keep existing connections visible | Pairing failure exposes retry without creating a credential | Return to pending test receipt or scope review |
| Paywall | Not applicable | Keep plan choice; prevent duplicate checkout | State whether payment succeeded; verify before retry | Return to the interrupted product destination |

#### 7.3 Destructive-action recovery

- Ordinary user-content deletion is soft for 30 days.
- Deleted content is available in Settings > Recently deleted.
- Permanent deletion requires object-specific confirmation.
- Account deletion has a stated grace period and export option before confirmation.
- Decision history and audit records follow privacy policy but are not silently edited through ordinary object deletion.

### 8. Desktop and mobile behavior

#### 8.1 Breakpoints and responsibility

| Range | Mode | Responsibility |
|---|---|---|
| 1,280 px and above | Desktop | Full planning, Project architecture, Notes development, Reviews, day/week calendar |
| 768–1,279 px | Compact desktop/tablet | Same capabilities with collapsible navigation and one context panel |
| Below 768 px | Mobile companion | Capture, Today, Focus, blocker support, session close, Resume, lightweight Project updates, replanning, quick Notes, Agent Inbox approval |

Mobile does not need to optimize:

- complex Workstream restructuring;
- dense week-calendar manipulation;
- large batch Inbox processing;
- long-form Weekly Review analysis;
- multi-document research comparison.
- agent pairing and repository-root configuration.

These functions remain available in simplified form but may recommend desktop for efficiency. Nothing essential to closing or resuming work is desktop-only.

#### 8.2 Responsive transformation rules

- Two-column layouts become one ordered column; current state and primary action remain before context.
- Side panels become full-height sheets with explicit Close.
- Tables become ordered cards only when column relationships remain labeled.
- Hover-only affordances are prohibited.
- Drag interactions have Move menus and keyboard alternatives.
- Bottom-sheet primary actions remain reachable above the safe area and virtual keyboard.
- Timers continue when the application backgrounds, subject to platform limits.
- Mobile capture can occur from system share surfaces and voice input.

#### 8.3 Interruption continuity

- Switching devices preserves the latest synchronized Focus state.
- If two devices edit the same consequential field, Trekie presents a conflict with both versions; it never uses last-write-wins silently.
- Local session time is authoritative during offline Focus and reconciles on sync.

