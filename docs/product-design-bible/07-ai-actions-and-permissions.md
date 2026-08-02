# AI actions and permission rules

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 6. AI actions and permission rules

#### 6.1 Interaction model

AI is an intelligence layer attached to a current object or decision. It appears as:

- a proposed plan on Today;
- a proposed output in Focus preparation;
- one blocker intervention in Blocked;
- draft continuity fields at Session completion;
- current-state synthesis on Project resume;
- clarification suggestions in Inbox;
- relevant context in Projects, Focus, and Notes;
- analysis and proposals during Review.

A broad conversational surface may exist in V1 as a secondary utility, but no core flow depends on it and it is never permanently visible.

#### 6.2 Proposal contract

Every consequential proposal contains:

1. **Recommendation:** the exact proposed change.
2. **Reason:** why Trekie recommends it now.
3. **Evidence:** the user data or constraint supporting it.
4. **Effect:** what will move, change, or become unavailable.
5. **Reversal:** how the user can undo the accepted change.

If evidence is incomplete, the proposal states uncertainty. Confidence is never used as authority.

#### 6.3 Permission matrix

| Action | Automatic | May propose | Requires approval | Never in V1 |
|---|:---:|:---:|:---:|:---:|
| Draft a Task or next action |  | Yes | Before save |  |
| Suggest a Project/Note relationship |  | Yes | Before save |  |
| Draft Focus output or first action |  | Yes | Before session start |  |
| Generate session-close fields | Yes, as drafts | Yes | Before Project mutation |  |
| Surface a relevant Note | Yes | Yes | No mutation occurs |  |
| Prepare a daily/weekly plan | Yes, as a draft | Yes | Before acceptance |  |
| Move flexible work |  | Yes | Yes |  |
| Move a fixed event |  |  |  | Yes |
| Change a deadline |  | Yes | Yes |  |
| Complete or cancel a Task |  | Yes | Yes |  |
| Activate, pause, complete, or abandon a Project |  | Yes | Yes |  |
| Record or reverse a Decision |  | Yes | Yes |  |
| Merge or delete user content |  | Yes | Yes, with exact diff |  |
| Send communication |  | Draft only | Yes at send | Autonomous sending |
| Publish or share content |  | Draft only | Yes at publish | Autonomous publishing |
| Interpret health or behavior clinically |  |  |  | Yes |
| Hide work because AI judges it unimportant |  |  |  | Yes |
| Train on private content outside the user’s product service |  |  |  | Yes |

#### 6.4 Reversibility

- Accepted plan revisions, relationship changes, Task moves, metadata edits, and AI-authored text insertions are undoable.
- Recorded Decisions are reversed by a new linked Decision, not deletion.
- Communications and public publishing display their irreversible consequence before confirmation.
- Hard deletion follows the account/data recovery policy and is never represented as ordinary undo.

#### 6.5 Tone and intellectual behavior

During execution, AI is brief, direct, concrete, and low-emotion. During planning and Review, it is analytical, critical, honest, and willing to challenge scope.

It avoids praise, motivational clichés, pathologizing, false certainty, generic wellness language, and treating every captured idea as valuable.

Permitted challenge prompts include:

- What is the real problem?
- Which assumption is weakest?
- Is this necessary or merely interesting?
- Are you solving the central problem or polishing the edges?
- What is the smallest valuable completion?
- What evidence would justify reversing this Decision?

#### 6.6 Failure behavior

- If AI is unavailable, every core flow remains manually completable.
- If context is insufficient, AI asks for one missing fact inline or offers a manual draft.
- If generated content fails, existing user text remains untouched.
- If a proposal becomes stale, acceptance is disabled until the diff is recalculated.
- If sources conflict, AI shows the conflict rather than silently choosing.

