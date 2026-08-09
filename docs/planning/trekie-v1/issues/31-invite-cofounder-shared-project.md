# 31 — Invite Afşin into one shared Project

**What to build:** Doruk and Afşin can share synchronized Project current state without gaining access to each other’s personal workspace.

**Blocked by:** 08 — Manage Project current state, Tasks, and Workstreams

**Status:** done

**Spec coverage:** M05, M06, M08, M17, M19; shared-Project tenancy rules

- [x] A Project owner can invite another member and the invited member explicitly accepts before access begins.
- [x] Both members see synchronized shared Project current state, Tasks, Activity, Decisions, Dependencies, Notes, and Artifacts allowed by Project membership.
- [x] Neither member can read the other’s personal Today, capacity, Focus notes, Reviews, behavioral patterns, private Notes, or life context.
- [x] Removing membership ends future shared access without deleting historical provenance or the Project.
- [x] Empty, pending-invite, revoked, offline, and synchronization-error states explain what remains available.
- [x] A two-account end-to-end test proves invitation, acceptance, shared update, private isolation, and removal.

**Evidence:** [`ticket-31-work-report.json`](../../../evidence/ticket-31-work-report.json) — complete vertical slice, fresh migration reset, 363/363 API tests, 64/64 E2E tests, visual captures, and fixed-point review.
