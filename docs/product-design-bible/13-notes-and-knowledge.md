# Notes and knowledge

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 12. Notes and knowledge rules

#### 12.1 Capture before classification

- Writing is never blocked by type selection.
- A Note type may remain absent forever.
- Imported or quoted material must receive a Source integrity classification before it is used as evidence in a Decision or user-facing publication workflow.

#### 12.2 Source integrity types

| Type | Meaning | Required display |
|---|---|---|
| Direct quotation | Verbatim source material | Quotation styling and locator |
| Source summary | User or AI summary of a source | Source link and author of summary |
| User interpretation | User’s reading or inference | Clearly marked as interpretation |
| User claim | User-authored claim not directly quoted | Evidence status when used |
| AI-generated material | Generated text or synthesis | AI attribution and source basis |

#### 12.3 Semantic retrieval threshold

Contextual resurfacing occurs only when the item:

- directly addresses the current Task, Question, Decision, blocker, or intended output;
- conflicts with a current assumption;
- records a materially similar prior attempt;
- contains a source necessary for the work;
- preserves a relevant Decision.

Each result states why it appeared. The default maximum is three contextual items. Dismissal feedback reduces similar future resurfacing. Weak matches are omitted.

#### 12.4 Project context

Project context includes accepted summaries, Decisions, open Questions, relevant Notes, dependencies, recent Focus closes, files, and links. Raw AI conversations are not durable Project memory unless the user promotes content into one of these objects.

