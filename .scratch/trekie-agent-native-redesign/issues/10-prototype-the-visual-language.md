# Prototype the visual language

Type: prototype
Status: resolved
Blocked by: 05

## Question

What visual system should make Trekie feel as clear and information-efficient as Linear while carrying Basecamp's humane, independent character and avoiding a sterile enterprise clone?

Compare concrete visual directions across navigation, work collections, cards, tables, detail views, status, Activity, decisions, density, typography, color, motion, and responsive behavior. No direction may rely on text walls or decorative AI tropes.

## Direction note

The user selected [`evidence/style-reference-olive-editorial.png`](../prototype/evidence/style-reference-olive-editorial.png) as the preferred visual direction. Treat it as a look-and-feel reference only, not as a feature or interaction specification. The next visual prototype should explore its warm editorial paper, olive identity, serif display typography, quiet sans-serif UI, line iconography paired with labels, thin dividers, restrained depth, and airy work-row rhythm while preserving tickets 05–07 and the product contract. Coral remains semantic for destructive or genuinely time-critical states; the reference’s example controls and feature layout are not binding.

This direction is resolved in the prototype after passing visual and accessibility review.

## Answer

The selected visual language is now applied to the isolated prototype as a token-driven visual system:

- Warm ivory paper canvas with near-white work surfaces, thin neutral rules, and restrained green-tinted depth.
- Olive identity and primary/selected/readiness states, with darker accessible semantic Amber and Coral text. The final live contrast checks are 6.66:1 for faint metadata, 5.99:1 for Amber on its soft surface, and 5.28:1 for Coral on its soft surface.
- Georgia-style serif display treatment for the wordmark and page/project titles, paired with a quiet readable sans-serif UI stack for controls, metadata, and body copy.
- A compact olive `Add intent` rail action, left-edge active navigation marker, warm current-work surface, quieter row/card rhythm, and a light restrained prototype control bar.
- Existing Today → Project → Needs you structure and ticket-09 interactions are preserved. No feature semantics, Focus, Notes, chat surface, or long input was imported from the reference image.

Fresh evidence covers Today, Project, Needs you, and States at 1280×800, 768×900, and 375×812, plus reference-sized 1487×1058 captures. Browser QA passed responsive reflow/no overflow, keyboard focus and Escape behavior, reduced motion, contrast, Intent apply/undo, and blocked/resume. Two independent visual reviewers returned PASS.

The result remains an in-memory throwaway prototype with system-font fallbacks; production UI implementation is intentionally deferred until the V2 specification is complete.
