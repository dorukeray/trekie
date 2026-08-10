# 28 — Inspect and govern AI activity

**What to build:** A user can inspect proposal history, configure AI scopes, reject suggestions, and reverse accepted changes.

**Blocked by:** 13 — Process Inbox with governed classification; 16 — Search Topics and resurface relevant knowledge; 18 — Receive and override an explainable AI plan

**Status:** done

**Spec coverage:** M05, M06, M07, M18; US-07, US-58, US-59

- [x] AI permissions use plain-language scopes and show recent automated uses without exposing hidden reasoning.
- [x] Proposal history distinguishes Draft, Presented, Accepted, Rejected, Expired, and Reversed outcomes with affected objects.
- [x] Every consequential proposal retains recommendation, reason, evidence, effect, and reversal information.
- [x] The user can reject without mutation and Undo an accepted reversible change with an audit entry.
- [x] Revoking or narrowing a scope affects future AI actions immediately without rewriting prior provenance.
- [x] An end-to-end test proves inspection, permission change, rejection, acceptance, Undo, and audit history.

Evidence: [`docs/evidence/ticket-28-work-report.json`](../../../evidence/ticket-28-work-report.json); focused journey: [`e2e/ai-activity.spec.ts`](../../../../e2e/ai-activity.spec.ts); review: [`.scratch/ticket-28-code-review.md`](../../../../.scratch/ticket-28-code-review.md).
