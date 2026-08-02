# Trekie Product Design Bible

**Status:** Design freeze candidate  
**Version:** 1.1  
**Date:** 2026-08-01  
**Authority:** This document converts the Trekie constitution into implementation-ready product decisions. If it conflicts with `CONSTITUTION.md`, the constitution governs product purpose and this document governs interaction design until the conflict is explicitly resolved.

## How to use this Bible

This file is the canonical index. The numbered modules preserve the original reading order, section numbering, wording, and authority. Read only the modules relevant to the decision or implementation surface in scope.

## Foundations

1. [Foundations](./product-design-bible/01-foundations.md) — frozen constraints, decision policy, problem, and solution.
2. [User stories](./product-design-bible/02-user-stories.md) — complete V1 user-needs catalogue and story-to-module traceability map.

## Core product model

3. [Core mechanism and screen map](./product-design-bible/03-core-mechanism-and-screen-map.md) — continuity invariants and complete navigation inventory.
4. [Canonical user flows](./product-design-bible/04-canonical-user-flows.md) — end-to-end flows for Focus, Projects, planning, recovery, knowledge, and review.
5. [Screen specifications](./product-design-bible/05-screen-specifications.md) — every screen's purpose, layout, primary action, and behavior.
6. [Data model and object relationships](./product-design-bible/06-data-model.md) — tenancy, entities, relationships, and consequential data.

## Intelligence and agent integration

7. [AI actions and permission rules](./product-design-bible/07-ai-actions-and-permissions.md) — proposal contract, authority, reversibility, tone, and failure behavior.
8. [MCP Work Report gateway](./product-design-bible/08-mcp-work-report-gateway.md) — ingestion-only agent contract, schemas, security, interpretation, and recovery.

## Interaction platform

9. [States and responsive behavior](./product-design-bible/09-states-and-responsive-behavior.md) — empty, loading, error, offline, return, desktop, and mobile behavior.
10. [Design system](./product-design-bible/10-design-system.md) — visual foundations, components, behavior rules, and accessibility.

## Product systems

11. [Commercial onboarding and paywall](./product-design-bible/11-commercial-onboarding-and-paywall.md) — activation, trial, subscription, and retention.
12. [Adaptive planning](./product-design-bible/12-adaptive-planning.md) — capacity, outcomes, constraints, overrides, replanning, and explainability.
13. [Notes and knowledge](./product-design-bible/13-notes-and-knowledge.md) — capture, provenance, retrieval, and Project context.
14. [Review, progression, and body of work](./product-design-bible/14-review-and-progression.md) — Reviews, Artifacts, XP, Momentum, and Skills.

## Governance and verification

15. [Decision register](./product-design-bible/15-decision-register.md) — decided, deferred, removed, and user-testing items.
16. [Acceptance criteria: core loop](./product-design-bible/16-acceptance-core-loop.md) — shell, Today, Focus, Blocked, completion, Resume, and Recovery Mode.
17. [Acceptance criteria: Projects, knowledge, review, and notifications](./product-design-bible/17-acceptance-projects-knowledge-and-review.md) — Projects, Capture, Notes, Reviews, progress, calendar, and notifications.
18. [Acceptance criteria: commercial, trust, and platform](./product-design-bible/18-acceptance-commercial-trust-and-platform.md) — onboarding, subscription, AI trust, privacy, responsiveness, accessibility, and resilience.
19. [Acceptance criteria: agents and MCP](./product-design-bible/19-acceptance-agents-and-mcp.md) — Work Report and agent-boundary criteria.
20. [Testing, scope, and build readiness](./product-design-bible/20-testing-scope-and-readiness.md) — test seams, module coverage, prior art, exclusions, sprint, and readiness gates.
