# trekie

Adaptive work for ambitious people.

## Getting started

Requires Bun 1.3+ (and Docker) and Docker.

```bash
bun install
bun run db:up        # Postgres 17 on port 5434
bun run db:migrate
bun run dev          # http://localhost:3517
```

Ports 5434 and 3517 are deliberate: 5432 and 3000 are commonly already taken.
Override the database with `DATABASE_URL`.

## Commands

| Command | Purpose |
|---|---|
| `bun run dev` | Development server |
| `bun run build` | Production build |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run test` | Domain tests (Vitest) |
| `bun run test:e2e` | End-to-end tests (Playwright) |
| `bun run db:up` / `db:down` | Start/stop Postgres |
| `bun run db:generate` | Generate a migration from `src/db/schema.ts` |
| `bun run db:migrate` | Apply pending migrations |
| `bun run generate-routes` | Regenerate the route tree |

`bun run test:e2e` starts its own dev server and needs Postgres running.

## Layout

```
src/domain/    Framework-free rules and invariants (unit-tested)
src/db/        Drizzle schema, client, migration runner
src/server/    Server functions — the only code that touches the database
src/routes/    File-based routes
src/components/
e2e/           Playwright journeys through the real product surface
```

## Documentation

- [`CLAUDE.md`](./CLAUDE.md) — how to work in this repository
- [`docs/CONSTITUTION.md`](./docs/CONSTITUTION.md) — product purpose and promise
- [`docs/PRODUCT-DESIGN-BIBLE.md`](./docs/PRODUCT-DESIGN-BIBLE.md) — interaction design
- [`docs/decisions/`](./docs/decisions/) — durable technical decisions
