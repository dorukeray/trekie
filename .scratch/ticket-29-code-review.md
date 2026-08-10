# Ticket 29 code review

Fixed point: `0101a24edd3540e06d2b13888e8e6f549eba13e6` (Ticket 28). The
review covers the tracked and newly added Ticket 29 work in the working tree.
The repository exposes the `/code-review` instructions but not a parallel
review-subagent launcher in this environment, so both required axes were
reviewed directly against the fixed point and Ticket 29 specification.

## Standards

No blocking documented-standard violations found.

- Protected procedures derive ownership from the authenticated session; UUIDs,
  scope literals, and irreversible confirmations are validated at the API
  boundary. Export, deletion, and account operations retain owner predicates
  and shared-project visibility checks in their store transactions.
- Export results and deletion transitions are durable JSON/audit records. The
  implementation does not invent external storage or billing behavior; the
  selected synchronous Postgres result is explicitly retryable and reloadable.
- Content deletion uses transactional updates with owner/visibility/status
  predicates and returning checks, preserving a recoverable path under
  concurrent changes. Shared history and provenance are retained rather than
  cascaded by a personal deletion request.
- The UI uses existing design tokens, semantic headings/lists/dialogs, live
  status and alert regions, exact confirmation copy, and 44px controls. Mobile
  layout remains operable through the existing shell.
- Small existing-suite synchronization/contract fixes in the Daily Review and
  Inbox paths were needed for deterministic full-suite verification; they are
  narrow test/API consistency fixes and do not introduce Ticket 30+ behavior.

## Spec

No blocking specification findings found.

- The export preflight states Trekie JSON v1, included object families,
  private/shared scope, counts, attribution, relationship collections,
  provenance collections, source-integrity treatment, and excluded secrets
  before work starts. The stored result includes the manifest, owner, shared
  project IDs, raw attributable records, and durable export metadata.
- Owner exports include private records only for the signed-in owner while
  shared-project exports include accessible shared objects, membership
  identities, relationships, provenance, source-integrity fields, and
  lifecycle/deletion distinctions. The two-account browser journey confirms
  the member receives shared data but not the owner's private Note.
- Ordinary content deletion requires the literal recoverable confirmation,
  soft-deletes for thirty days, is visibly separate from Archive, supports
  restoration, and records append-only audit events. Permanent deletion
  requires a second exact irreversible confirmation and is refused when
  provenance or shared Project history would be destroyed.
- Account deletion has explicit scope, scheduled thirty-day recovery,
  cancellation, immediate irreversible confirmation, progress/error state,
  private-record handling, shared-history retention, membership removal, and
  an anonymized durable identity for retained provenance. Export and account
  controls remain available independently of subscription state.
- The real-browser journey proves export inspection/download, two-account
  privacy, content deletion/restoration/permanent confirmation, scheduled
  account deletion/cancellation, immediate account deletion confirmation, and
  continued member access to retained shared Project history.

## Verification

- Full API Vitest: 380/380.
- API and web typecheck: passed.
- Root API + web production build: passed; the existing web large-chunk
  warning remains non-fatal.
- Fresh migration reset dropped both `public` and `drizzle`; migrations
  0000→0030 applied cleanly. `bun run db:generate` reported no schema drift.
- Focused Ticket 29 Playwright journey: 1/1, including immediate account
  deletion and retained shared-project access.
- Final full Playwright run against the corrected implementation: 73/73.
- Fresh browser screenshots for desktop, mobile, recoverable, permanent, and
  account-confirmation states were inspected from the real browser in
  `.scratch/ticket-29-visual/`.
- `git diff --check`: passed.

## Verdict

PASS — no blocking Standards or Spec findings.
