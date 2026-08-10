# Ticket 28 code review

Fixed point: `913f8f954f5900c1282442e4f9a26cd8cd5dccc2` (reviewed tracked and
new Ticket 28 files in the working tree).

## Standards

- No blocking correctness, ownership, or type-safety findings.
- The proposal ledger, permission rows, and audit events consistently scope
  reads and writes through the authenticated owner. Mutation paths use
  expected revisions and preserve the existing manual fallback.
- The settings surface follows the existing `DESIGN.md` tokens and component
  vocabulary. Buttons have 44px minimum targets, status uses text rather than
  color alone, and the history content is exposed as semantic headings, lists,
  descriptions, and live status messages.
- One maintainability note: proposal-expiry/audit handling is repeated in the
  Today proposal and replan transactions. It is small, local, and currently
  readable; extract a shared transition helper only when another AI proposal
  producer needs the same behavior.

## Spec

- The implementation satisfies the Ticket 28 acceptance contract: plain
  language scopes, recent automated uses, owner-scoped proposal history,
  affected objects, full recommendation/reason/evidence/effect/reversal
  contract, reject-without-mutation, accepted-plan reversal, immediate future
  scope enforcement, audit events, revision guards, and manual fallback.
- Proposal statuses include Draft, Presented, Accepted, Rejected, Expired, and
  Reversed. Current producers enter the ledger as Presented because they are
  immediately user-visible; Draft remains a supported lifecycle state for a
  future staged producer and is not silently fabricated in history.
- Reversal is intentionally enabled only when the accepted plan still matches
  the recorded target revision and a superseded prior plan exists. This avoids
  overwriting later user work and leaves an explicit conflict/error path.
- No hidden model reasoning, credentials, or raw prompt material is persisted
  or rendered. The visible contract is limited to the product recommendation,
  reason, evidence, effect, reversal, and affected-object references.

## Verification

- Full API Vitest: 375/375.
- API and web typecheck: passed.
- Root API + web production build: passed; existing web large-chunk warning is
  non-fatal.
- Focused Ticket 28 Playwright journey: 1/1.
- Fresh Ticket 28 screenshots inspected from the real browser:
  `.scratch/ticket-28-visual/ai-activity-presented.png`,
  `ai-activity-reversed.png`, and `ai-activity-disabled.png`.

## Verdict

PASS — no blocking Standards or Spec findings.
