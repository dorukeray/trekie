# trekie

Adaptive work for ambitious people.

## Getting started

Requires Bun 1.3+ and Docker.

```bash
bun install
bun run db:up        # Postgres 17 on port 5434
bun run db:migrate
bun run dev          # API on http://localhost:3518 + web on http://localhost:3517
```

Ports 5434, 3517, and 3518 are deliberate: 5432 and 3000 are commonly already
taken. The web dev server proxies `/api` and `/trpc` to the API, so the
browser only ever talks to the web origin. Override the database with
`DATABASE_URL`.

## Commands

| Command | Purpose |
|---|---|
| `bun run dev` | Both dev servers (API + web) |
| `bun run build` | Production build |
| `bun run typecheck` | `tsc --noEmit` across packages |
| `bun run test` | Domain tests (Vitest) |
| `bun run test:e2e` | End-to-end tests (Playwright) |
| `bun run db:up` / `db:down` | Start/stop Postgres |
| `bun run db:generate` | Generate a migration from `api/src/db/schema.ts` |
| `bun run db:migrate` | Apply pending migrations |
| `bun run generate-routes` | Regenerate the web route tree |

`bun run test:e2e` starts both dev servers itself and needs Postgres running.
If the normal development ports are already in use, run the suite on an
isolated pair instead:

```bash
E2E_PORT=4517 E2E_API_PORT=4518 E2E_DEVTOOLS_PORT=14517 bun run test:e2e
```

## Layout

```
api/           Bun + tRPC + better-auth + Drizzle + Postgres backend
  src/domain/    Framework-free rules and invariants (unit-tested)
  src/db/        Drizzle schema, client, migration runner
  src/trpc/      tRPC routers — the only code that touches the database
web/           Vite + TanStack Router SPA + TanStack Query + tRPC client
  src/routes/    File-based routes
  src/components/
  src/lib/       tRPC client, auth client
docs/          Working documents, planning, decisions
www/           Marketing website (TBD)
e2e/           Playwright journeys through the real product surface
```

See `docs/decisions/0002-api-client-separation.md` for the reasoning behind
the API/client split.

## Documentation

- [`CLAUDE.md`](./CLAUDE.md) — how to work in this repository
- [`docs/CONSTITUTION.md`](./docs/CONSTITUTION.md) — product purpose and promise
- [`docs/PRODUCT-DESIGN-BIBLE.md`](./docs/PRODUCT-DESIGN-BIBLE.md) — interaction design
- [`docs/deployment-readiness.md`](./docs/deployment-readiness.md) — provider-neutral public deployment checklist
- [`docs/decisions/`](./docs/decisions/) — durable technical decisions
