# Foundations

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

## Frozen product constraints

- Desktop-first, responsive mobile companion.
- One primary action per screen.
- No dashboard-first experience.
- No permanent AI chat sidebar.
- AI appears contextually.
- Familiar productivity terminology.
- No fantasy visuals.
- No shame mechanics.
- No dense widget grid.
- No arbitrary customization initially.
- No auto-changing consequential data.
- Every active Project requires a next action.
- Every Focus session ends with continuity.
- Today never shows the entire system.

## Decision policy

Every design question has exactly one status:

- **Decided:** implementation may rely on it.
- **Explicitly deferred:** valuable, but not required for the commercial V1 defined here.
- **Removed:** intentionally excluded because it weakens the core promise.
- **Requires user testing:** a bounded choice with a named hypothesis and success condition.

There are no unclassified “later” decisions.

## Problem Statement

Ambitious, self-directed knowledge workers can usually identify many worthwhile intentions, but existing tools do not reliably help them convert one important intention into finished work. Plans become unrealistic, ambiguous work is difficult to start, interruptions erase working context, notes detach from execution, and missed days create guilt instead of recovery. The user must repeatedly reconstruct what matters, where a Project was left, and what to do next.

Trekie already has a strong product constitution, but the constitution does not freeze the exact interaction model. Without a complete screen map, state model, flow contract, object model, AI permission boundary, responsive behavior, design system, commercial path, and observable acceptance criteria, implementation would become continuous product invention.

## Solution

Trekie will be an adaptive personal productivity system organized around one continuity loop:

> **Capture → Project → Today → Focus → Session close → Resume → Finish**

The default experience reduces the entire system to the next consequential decision or action. Today chooses the present. Focus makes the current action startable. Session close preserves continuity. Project stores long-term working memory. Capture is frictionless but does not create commitments silently. Planning is proposed and explained, never imposed. Recovery Mode rebuilds reality without shame.

This Bible defines the complete commercial V1 around three connected capabilities:

1. **Adaptive planning:** a realistic, explainable proposal grounded in priorities, time, capacity, constraints, and Project state.
2. **Assisted execution:** a startable outcome, bounded Focus, and one useful intervention when work becomes blocked.
3. **Persistent work continuity:** every unfinished session leaves an editable restart summary and valid next action.

