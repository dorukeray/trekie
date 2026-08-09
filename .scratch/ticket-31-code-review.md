# Ticket 31 code review

Fixed point: `b2a71a9` (`feat: connect projects to goals and areas`)

Reviewed commit: `c61856d` (`feat: add shared Project membership`)

Comparison: `git diff b2a71a9...HEAD`

Review mode: direct two-axis fixed-point review. The repository review skill
normally dispatches independent Standards and Spec sub-agents; no agent
subagent surface was available in this session, so both axes were inspected
directly and kept separate below.

## Standards

Result: no blocking findings.

- Database access remains in tRPC routers; actor identity comes from the
  protected session, while `shared-project-access.ts` centralizes owner/member
  authorization and shared-project identifiers.
- Membership and shared-record mutations use explicit Zod inputs, durable
  status transitions, project/member revisions, SQL-side revision increments
  where concurrent promotion is possible, and activity history.
- The implementation preserves the repository’s private-by-default and
  owner-scoped conventions. Source-note backlinks are filtered through a
  readable-note set instead of exposing a private provenance identifier.
- Router additions are split into focused modules; the new modules remain
  below the repository’s practical file-size boundary. UI controls use design
  tokens, 44px targets, labels, status/alert announcements, and keyboard-safe
  native controls.
- Non-blocking judgement call: visibility predicates are repeated in the
  existing domain routers so each query/mutation states its exact authorization
  boundary. The repetition is explicit security evidence, not a standards
  violation.

## Spec

Result: no blocking findings.

- Invitation is durable but reads are denied until the invited account calls
  explicit `acceptInvitation`; owner-only invite/removal and membership
  activity preserve the requested mutation semantics.
- Invitation promotes the Project’s current shared records, and new member
  records use the same shared Project id. Queries cover current state, Tasks,
  Workstreams, Activity, Questions/Decisions, Dependencies, Notes/files,
  Artifacts, and permitted source provenance.
- Personal Today, capacity, Focus close data, Reviews, Goals/Areas,
  capture/source context, personal Notes, and life-context surfaces remain
  owner-scoped or are omitted from the member Project projection.
- Removal changes membership to `removed` without deleting the Project or
  activity history; future reads return a revoked state and no Project content.
- Empty, pending, revoked, offline, synchronization-error, loading, and
  recovery copy are represented in the real Project/list/sharing surfaces.
- `e2e/shared-project.spec.ts` proves two-account invite, pending isolation,
  acceptance, shared Task/Activity update, private Note isolation, removal,
  revoked access, and preservation of the member’s personal Note.
- No Ticket 33 or downstream Ticket 34 behavior was introduced.

## Summary

Standards: 0 blocking findings. Spec: 0 blocking findings. The API build target
was corrected to Bun during final verification, so the root API and web builds
pass; only the existing non-fatal web large-chunk warning remains.
