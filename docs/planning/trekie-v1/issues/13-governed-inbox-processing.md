# 13 — Process Inbox with governed classification

**What to build:** Trekie suggests destinations while the user retains authority over individual and batch Inbox processing.

**Blocked by:** 02 — Turn a Capture into an active Project; 03 — Build and accept a realistic Today plan

**Status:** done

**Spec coverage:** M04, M05, M06, M07, M12, M17; US-34 through US-37

- [x] The original Capture remains unchanged while AI suggestions are visibly separate and editable.
- [x] The user can accept or replace Task, Note, Idea, Question, Source, Decision, or Project classification.
- [x] Individual and batch processing preserve provenance and apply only explicitly confirmed destinations.
- [x] Promotion into active work shows the attention trade-off against the accepted plan before activation.
- [x] Archive remains retrievable; Delete uses recoverable deletion; neither creates a commitment.
- [x] An end-to-end test proves suggestion, override, batch processing, promotion approval, and archive.

**Evidence:** [ticket-13-work-report.json](../../evidence/ticket-13-work-report.json) — full e2e suite 49/49 pass, vitest 294/294, typecheck + web build + DB reset migrate 0000→0012 clean.
