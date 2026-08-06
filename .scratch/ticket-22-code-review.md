# Ticket 22 `/code-review`

Fixed point: `cda692a` (Ticket 21)

Diff scope: Ticket 22 implementation, migration `0021`, domain/API/UI tests,
and `e2e/project-review.spec.ts`.

## Standards

Pass. The new source modules stay below the 250 pure-LOC ceiling, use Zod at
the API boundary, preserve owner and revision checks, use typed discriminated
results for Continue/Pause versus End-pending, and keep the existing Drizzle,
tRPC, React, and Playwright conventions. The Project page and completion
dialog are already large legacy modules; this change adds a small isolated
dialog/data module rather than expanding the new component beyond its seam.

One existing design smell remains outside this ticket: the Project route is a
large multi-tab module. Splitting it would be unrelated cleanup and is not
required for this slice.

## Spec

Pass. Ticket 22’s acceptance contract is covered:

- entry reasons cover scope, assumptions, deadline, health, Decisions, and
  next-action drift;
- the context shows definition of done, progress, Questions, Decisions, and
  Dependencies;
- Continue requires a valid next action, Pause requires a restart condition or
  Review date, and End requires Completed or Abandoned before handing off to
  the existing complete/abandon record;
- start and End-pending writes do not change Project status, while finalization
  is explicit and guarded by Project + Review revisions;
- the browser journey proves Continue, Pause with reload, and End with durable
  terminal readback.

No scope creep or blocking implementation issue found. The existing Project
completion contract remains the single final record boundary for End, so End
does not bypass Artifact or unfinished-Task disposition rules.

## Verification

- `bun run typecheck`
- focused domain tests: 7/7
- focused Project Review E2E: 1/1
- fresh full-reset migration through `0021`
