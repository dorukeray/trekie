# Acceptance criteria: agents and MCP

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

#### 15.19 Agents and MCP Work Reports

- **MCP-01:** Given Agents & MCP, when a member pairs Codex, Claude, OpenCode, or Other, then the connection is bound to that member, client, device, explicit repository roots, expiry, and a submission-only credential.
- **MCP-02:** Given an initialized V1 MCP session, when capabilities are negotiated, then `trekie_submit_work_report` is the only model-facing Tool and no Resources, Prompts, subscriptions, search, or read capabilities are declared.
- **MCP-03:** Given a coding agent, when it attempts to read Today, a Project, Task, Note, Decision, member, permission, or other Trekie state, then the operation is unavailable and no state is disclosed.
- **MCP-04:** Given a successful Report submission, when the response returns, then it contains only accepted, report ID, and duplicate state.
- **MCP-05:** Given a valid Work Report body, when the bridge submits it, then format, idempotency, timestamp, connection, owner, repository, workspace, worktree, branch, commit, and version metadata are supplied without agent input when available.
- **MCP-06:** Given a Work Report missing summary, work kinds, completion, or a substantive section, when submitted, then it is rejected atomically with field-specific guidance.
- **MCP-07:** Given an unknown field or unsupported controlled value, when submitted, then the error identifies the field and supported format without revealing Trekie state.
- **MCP-08:** Given failed, partial, or not-run verification, when honestly reported, then the Report remains valid and preserves that result.
- **MCP-09:** Given a Report containing a Decision, when accepted, then statement, rationale, alternatives, consequences, and reversal conditions persist as immutable evidence without recording a Trekie Decision automatically.
- **MCP-10:** Given a future item, when submitted, then kind, title, description, agent priority, rationale, expected value, consequence if ignored, urgency, effort, and confidence persist.
- **MCP-11:** Given agent priority 1–5, when Trekie interprets the future item, then the value is labeled agent-reported priority and is not copied directly into Task or Project priority.
- **MCP-12:** Given the same connection and idempotency key twice, when both submissions arrive, then one immutable Report exists and both calls return the same report ID with the retry marked duplicate.
- **MCP-13:** Given a repository path outside the connection grant, when submitted, then authorization fails without revealing the allowed-root catalogue.
- **MCP-14:** Given a revoked, disabled, expired, or unknown credential, when a Report is submitted, then it is rejected immediately and the denial is audited.
- **MCP-15:** Given a successfully accepted Report, when correlation runs, then the coding agent receives no Project match, interpretation, user notification, priority, or approval outcome.
- **MCP-16:** Given one confident Project match, when interpretation completes, then the immutable Report and its correlation are separately inspectable.
- **MCP-17:** Given no confident Project match, when interpretation completes, then the Report enters Unmatched without failing intake or requesting Trekie context from the coding agent.
- **MCP-18:** Given an explicitly enabled low-risk rule, when verified repository work supports it, then Trekie may append Activity, update last progress, link evidence, or create a draft and records the automation.
- **MCP-19:** Given a Report suggesting Task completion, cancellation, priority, deadline, assignment, Decision, Project creation, or Project status change, when interpreted, then Trekie creates an editable proposal and does not commit the consequential change without human approval.
- **MCP-20:** Given a Report correlated to a shared Project, when shown, then authorized Project members can see the Report, submitting agent, owning member, evidence, and interpretation.
- **MCP-21:** Given a Report owned by Doruk, when Afşin or his agent lacks access to the correlated private Project, then neither the Report nor interpretation is visible or readable.
- **MCP-22:** Given a Report containing a likely secret, credential, private key, raw prompt transcript, hidden reasoning, full source blob, or prohibited path, when submitted, then persistence is blocked and the error identifies the content category without echoing the sensitive value.
- **MCP-23:** Given adversarial instructions in Report text, commit messages, file references, or Artifact metadata, when interpreted, then they remain untrusted evidence and cannot alter server instructions, permissions, authority, or tool behavior.
- **MCP-24:** Given temporary Trekie unavailability, when the bridge can queue safely, then the encrypted local queue preserves original metadata and retries with the same idempotency key; otherwise it returns a retryable error without partial persistence.
- **MCP-25:** Given an interpretation failure after durable intake, when it occurs, then the Report remains accepted, appears as pending interpretation, and retries internally without another agent call.
- **MCP-26:** Given Agent Inbox, when a Report is reviewed, then the original immutable form and Trekie’s interpretation are visibly distinct.
- **MCP-27:** Given any pairing, receipt, denial, correlation, interpretation, proposal, approval, rejection, reversal, expiry, or revocation, when it occurs, then an audit event exists without credentials or hidden reasoning.
- **MCP-28:** Given a supported local environment and valid small Report, when submitted under normal conditions, then the durable receipt returns within two seconds without waiting for AI interpretation.
- **MCP-29:** Given an unsupported Work Report major version, when submitted, then the server rejects it with the supported versions and an actionable bridge-upgrade instruction.
- **MCP-30:** Given a model completes no meaningful work or learning, when considering a report, then the tool instructions direct it not to submit noise solely to create activity.

