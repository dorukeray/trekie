# 16 — Search Topics and resurface relevant knowledge

**What to build:** Exact and semantic search, Topics, and contextual resurfacing help current work without becoming a separate hobby product.

**Blocked by:** 04 — Run the first complete Focus continuity loop; 15 — Write a sourced Note with integrity distinctions

**Status:** done

**Spec coverage:** M05, M07, M13, M17; US-38, US-40, US-41

- [x] Search labels exact and semantic matches separately and explains semantic relevance.
- [x] A Topic gathers current Questions, important Notes, sources, claims, related Projects, and drafts.
- [x] Strongly relevant Notes can appear in Project or Focus context with relevance and integrity visible.
- [x] Weak matches are omitted, and dismissing a suggestion can reduce similar future resurfacing without deleting content.
- [x] A Topic without executable representation never appears on Today as work.
- [x] An end-to-end test proves exact search, semantic search, contextual resurfacing, omission, and dismissal.

**Evidence:** [ticket-16-work-report.json](../../evidence/ticket-16-work-report.json) - full e2e suite 53/53 pass, vitest 310/310, typecheck + web build + DB reset migrate clean.
