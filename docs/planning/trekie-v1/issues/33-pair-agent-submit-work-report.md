# 33 — Pair an agent and submit one receipt-only Work Report

**What to build:** Codex, Claude, or OpenCode can pair for an allowed repository, submit Work Report v1, and receive only a durable receipt.

**Blocked by:** 01 — Create a private workspace and capture the first thought

**Status:** done

**Spec coverage:** M05, M06, M08, M19; US-71, US-72, US-76 through US-78

- [x] Pairing binds one member, client, device, explicit repository roots, expiry, and submission-only credential.
- [x] The initialized V1 server exposes only trekie_submit_work_report and declares no Resources, Prompts, search, subscriptions, or read tools.
- [x] A valid Work Report v1 body receives accepted, report ID, and duplicate state only, normally within two seconds of durable intake.
- [x] Connection, owner, repository, workspace, worktree, branch, commit, version, timestamp, and idempotency metadata are bridge-supplied when available.
- [x] The agent cannot supply Trekie identifiers or read Project, Task, Note, Decision, member, permission, or interpretation state.
- [x] An end-to-end MCP test pairs a real local client, submits a Report, verifies persistence, and proves the receipt-only boundary.

**Evidence:** [ticket-33-work-report.json](../../evidence/ticket-33-work-report.json) — full Vitest 403/403, full Playwright E2E 76/76, typecheck/build/migration reset-apply clean, focused real-client MCP E2E 1/1.
