# Acceptance criteria: Projects, knowledge, review, and notifications

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

#### 15.9 Projects

- **PROJECT-01:** Given Projects home, when it loads, then Active, attention-needed, Waiting/Paused, and recent completion groups are distinguishable.
- **PROJECT-02:** Given a Project card, when displayed, then desired result, health, real deadline if present, next action, last progress, and health explanation are available.
- **PROJECT-03:** Given an Active Project with no valid next action, when displayed, then it is marked Needs attention, Blocked, Waiting, or Paused rather than Ready; clarification work uses Blocked with a Needs clarification reason.
- **PROJECT-04:** Given Project current state, when it loads, then current summary and next action appear before Definition, Work, Questions, Decisions, Notes, Dependencies, and Activity.
- **PROJECT-05:** Given valid next action, when Prepare Focus is selected, then preparation opens with Project context.
- **PROJECT-06:** Given Project creation, when the user provides the result and definition of done, then AI proposes no more than five initial Tasks and three Questions.
- **PROJECT-07:** Given Project activation, when no valid next action exists, then Active cannot be saved.
- **PROJECT-08:** Given activation beyond guidance, when attempted, then the attention trade-off and override appear.
- **PROJECT-09:** Given a Decision reversal, when recorded, then the prior Decision remains visible and linked.
- **PROJECT-10:** Given an open Dependency resolves, when confirmed, then affected Tasks are proposed for unblocking rather than changed silently.
- **PROJECT-11:** Given Project completion, when saved, then result, Artifact when relevant, remaining-work disposition, lessons, and final summary persist.
- **PROJECT-12:** Given incomplete Tasks at completion, when the user continues, then every Task is moved, cancelled, or attached to follow-on work explicitly.

#### 15.10 Capture and Inbox

- **CAPTURE-01:** Given any primary screen, when Capture opens, then text entry is ready without required metadata.
- **CAPTURE-02:** Given text, voice, link, image, file, or shared content, when Save to Inbox is selected, then original content and provenance persist.
- **CAPTURE-03:** Given offline state, when Capture is saved, then it closes after local persistence and shows pending sync non-intrusively.
- **INBOX-01:** Given an unprocessed Capture, when Inbox opens, then original content remains unchanged and AI suggestions are distinguishable from it.
- **INBOX-02:** Given a classification suggestion, when ignored, then the user can choose any valid destination manually.
- **INBOX-03:** Given promotion to active Project work, when confirmed, then the attention trade-off is shown before activation.
- **INBOX-04:** Given Archive, when selected, then content remains retrievable and no commitment is created.
- **INBOX-05:** Given Delete, when confirmed, then the item enters the recoverable deletion state.
- **INBOX-06:** Given Inbox volume, when displayed, then no shame, urgency, or failure language appears.

#### 15.11 Notes, Topics, Decisions, and search

- **NOTE-01:** Given a new Note, when writing begins, then type and classification are optional.
- **NOTE-02:** Given quoted or imported material, when it is marked, then source reference and integrity type are visible.
- **NOTE-03:** Given AI-generated text, when inserted, then AI attribution persists.
- **NOTE-04:** Given conversion to Task, Project, or Decision, when confirmed, then the new object links back to the source Note.
- **NOTE-05:** Given current Project work and a strongly relevant Note, when surfaced, then the reason for relevance and integrity type are shown.
- **NOTE-06:** Given weak matches, when the context panel loads, then they are omitted.
- **NOTE-07:** Given a dismissed resurfacing, when similar context recurs, then the system may reduce similar suggestions without deleting content.
- **TOPIC-01:** Given a Topic, when it loads, then current Questions, important Notes, sources, claims, related Projects, and drafts are available.
- **TOPIC-02:** Given a Topic with no Task/Project representation, when Today loads, then the Topic does not appear as work.
- **DECISION-01:** Given a major AI-drafted Decision, when the draft is ready, then it is not recorded until explicit approval.
- **SEARCH-01:** Given a search query, when results load, then exact and semantic matches are labeled separately.
- **SEARCH-02:** Given a semantic match, when displayed, then its relevance is explained.

#### 15.12 Reviews

- **DAILY-01:** Given the end of a workday, when Daily Review opens, then Main outcome, sessions, Project movement, Decisions, Captures, and open loops are shown.
- **DAILY-02:** Given tomorrow preparation, when Review closes, then tomorrow’s proposed outcome, first Task, capacity, and fixed commitments are saved as a proposal or accepted plan.
- **DAILY-03:** Given no decision-changing question, when Review runs, then Trekie does not ask generic reflection questions.
- **WEEKLY-01:** Given Weekly Review, when entered, then Process, Understand, Decide, Plan, and Improve occur in order and are resumable.
- **WEEKLY-02:** Given Projects without next actions, when Process runs, then each is resolved before the Review completes or is explicitly deferred within the Review.
- **WEEKLY-03:** Given Decide, when saved, then active, paused, dropped, and at-risk commitments are explicit.
- **WEEKLY-04:** Given Improve, when an experiment is selected, then only one remains prominent for the week.
- **PROJECT-REVIEW-01:** Given a stalled Project, when Project Review completes as Continue, then a valid next action exists.
- **PROJECT-REVIEW-02:** Given Pause, when saved, then a restart condition or Review date exists.
- **PROJECT-REVIEW-03:** Given End, when saved, then Completed or Abandoned is chosen explicitly.

#### 15.13 Progress, XP, Momentum, Skills, and Artifacts

- **PROGRESS-01:** Given Progress, when it loads, then Artifacts and completed Projects appear before XP detail.
- **XP-01:** Given Task creation or app opening, when recorded, then it earns no meaningful XP.
- **XP-02:** Given meaningful Focus, Project advancement, completion, Artifact, return after disruption, good scope reduction, durable Decision, or Review, when recorded, then XP may be explained by its source.
- **MOMENTUM-01:** Given one inactive day, when Momentum updates, then it does not reset to zero.
- **MOMENTUM-02:** Given Recovery Mode progress, when recorded, then it can preserve or increase Momentum appropriately.
- **SKILL-01:** Given Skill progress, when displayed, then linked evidence is available.
- **ARTIFACT-01:** Given Project completion with an Artifact, when saved, then title, type, Project, completion date, version, link/file, lessons, and publication state are available as applicable.
- **FOCUS-GAME-01:** Given Active Focus, when it is displayed, then XP, Momentum, levels, and achievements are absent.

#### 15.14 Calendar and notifications

- **CAL-01:** Given a calendar item, when displayed, then its constraint type is visible.
- **CAL-02:** Given a flexible block, when moved by direct user action, then the accepted Plan and affected Task schedule update consistently.
- **CAL-03:** Given an external conflict, when displayed, then source, last sync, and resolution options are available.
- **CAL-04:** Given a completely occupied day, when evaluated, then Trekie identifies risk rather than congratulating the user.
- **NOTIFY-01:** Given Active Focus, when a low-priority notification arrives, then it is batched and does not interrupt.
- **NOTIFY-02:** Given a fixed event or departure requirement, when its notification fires, then a direct action is available.
- **NOTIFY-03:** Given repeated dismissal, when future equivalent reminders are considered, then the system reduces ineffective prompts.
- **NOTIFY-04:** Given a plan no longer fits, when notified, then wording is neutral and Rebuild my day is available.

