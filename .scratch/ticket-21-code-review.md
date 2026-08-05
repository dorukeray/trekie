# Ticket 21 code review

Fixed point: `fb10af1`

Review scope: `git diff fb10af1...HEAD` plus the uncommitted Ticket 21 files, using
`docs/planning/trekie-v1/issues/21-weekly-review-commitments.md` and the referenced
Product Design Bible modules as the specification.

## Standards

Result: PASS — no blocking documented-standard or baseline-smell findings.

- The new API boundary uses Zod parsing, protected procedures, owner filters,
  and revision-checked updates. No client-supplied owner or shared-state scope
  is trusted.
- New source files remain below the project’s 250 pure-LOC ceiling; the largest
  is `api/src/trpc/weekly-review-data.ts` at 240 pure LOC.
- Review snapshots intentionally avoid mutating Inbox, Projects, or daily Plans;
  this is a domain boundary, not redundant verification or speculative plumbing.
- UI controls use semantic headings, fieldsets, labels, radio groups, a stage
  list with `aria-current`, keyboard-operable buttons, loading state, and a
  role-alert stale/error recovery path.

## Spec

Result: PASS — all Ticket 21 acceptance checkboxes are covered.

- Process, Understand, Decide, Plan, and Improve are persisted in order, with a
  focused E2E reload proving resume at Understand.
- Inbox items and Projects lacking a valid next action are assembled as Process
  sources; every source requires an explicit resolve/defer choice before the
  stage advances.
- Commitment snapshots expose active, paused, dropped, waiting, blocked, and
  at-risk dispositions, with reasons required for the risk/reduction choices.
- The committed weekly plan stores capacity, fixed constraints, protected
  commitments, and one Main direction, plus the next workday’s first Task.
- Improve stores no more than one experiment and preserves the specified
  intentional no-experiment path; the E2E selects and reloads one experiment.
- Owner scoping and review/project revision checks reject foreign or stale
  writes; committed review data is durable and read back after reload.

## Verification reviewed

- Focused domain/API tests: 8/8.
- Full API tests: 345/345.
- Typecheck: API and web pass.
- Focused E2E: 1/1.
- Full E2E: 59/59.
- Fresh full-reset migration through 0020: pass.
- Web production build: pass.
- `git diff --check`: pass.

No blocking findings remain.
