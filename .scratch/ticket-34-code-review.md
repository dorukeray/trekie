# Ticket 34 code review

Fixed point: `6cd94bf` (Ticket 33 receipt-only intake). Review scope: the
Ticket 34 worktree diff against that fixed point, including the new migration,
domain rules, tRPC persistence/view paths, Agent Inbox UI, and real E2E.

The repository exposes no independent review-agent tool in this session, so the
two required axes were reviewed directly and kept separate below.

## Standards

Pass. The implementation keeps domain rules framework-free, routes database
access through tRPC-side stores, scopes every read/write by the signed-in
owner, uses revision guards for Project and automation mutations, and preserves
the existing receipt-only MCP boundary. New TypeScript files stay below the
repository’s approximately 250-line guidance after the persistence path was
split by responsibility. `bun run typecheck`, `git diff --check`, and the full
Vitest/E2E suites provide supporting evidence.

Judgement calls reviewed:

- The Agent Inbox view is intentionally nested under Agents & MCP Settings so
  the existing owner/privacy boundary stays in one place.
- A consequential Report interpretation is recorded as a presented proposal;
  it never mutates Project status, Task fields, priority, deadline, visibility,
  or Decisions.
- The continuity proposal uses the existing `reviews` AI scope only as a
  ledger category; the receipt path does not invoke an AI provider or expose
  that proposal to the agent.

## Spec

Pass. Ticket 34’s requirements are covered by:

- append-only correlation, interpretation, evidence-link, draft, proposal,
  and audit records alongside unchanged Report body/provenance;
- deterministic private matching to one Project, internal candidate retention,
  Unmatched placement, and owner-only guarded recovery;
- Inbox rendering that keeps the original Report separate from pending,
  Unmatched, applied, draft, preserved, and proposed interpretation records;
- disabled-by-default, revision-guarded controls for each permitted low-risk
  behavior; and
- unchanged MCP receipts containing only `accepted`, `report_id`, and
  `duplicate`, with no correlation, interpretation, priority, approval,
  notification, or Project-change outcome.

The focused real-browser journey proves these behaviors through the product
surface, including a matched Activity record, Unmatched recovery, and agent
non-disclosure. No blocking findings remain.

Summary: Standards 0 blocking findings; Spec 0 blocking findings.
