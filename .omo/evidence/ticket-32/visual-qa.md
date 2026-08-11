# Ticket 32 visual QA

Date: 2026-08-11

## Scope and oracle

Reviewed the shared Project Coordination tab in the real Playwright journey.
The visual oracle is `DESIGN.md`, M05/M09 screen and state rules, M10 tokens,
and the Ticket 32 privacy and conflict contract. The review covered the
desktop coordination surface, compact responsive layout, mobile conflict
resolution, privacy boundary copy, proposal controls, audit/history, and
explicit state messaging.

The configured tool surface exposed no independent visual-review/subagent
oracle, so this is a direct inspection rather than a claim of an independent
second pass. The captures were produced by the focused two-account E2E after
the final UI hardening and inspected with the local image viewer.

## Fresh artifacts and observations

- [1280 px owner view](../../../.scratch/ticket-32-visual/owner-assignment-1280.png):
  the Project shell, Coordination tab, shared-member list, proposal form,
  current shared Task state, and audit trail have clear hierarchy with no
  overlap. Privacy copy is visible before the mutation controls.
- [768 px owner view](../../../.scratch/ticket-32-visual/owner-assignment-768.png):
  the compact layout keeps the shared-state cards readable, preserves the
  labelled controls and status text, and does not clip the member or history
  content.
- [375 px member conflict view](../../../.scratch/ticket-32-visual/member-conflict-375.png):
  the conflict shows both Accepted and Proposed versions with separate
  explicit resolution buttons. Text remains readable without horizontal
  clipping or hidden actions.

The browser journey also exercises pending/revoked/permission-denied and
offline/error copy through the same coordination component's state branches;
the screenshots focus on the core active and conflict states.

## Artifact integrity

The three fresh captures are non-empty PNGs at 1280x2709, 768x2931, and
375x5793. No development toolbar or debug overlay is present. Verdict: PASS.
