# trekie

Adaptive work for ambitious people.

## Getting started

Requires Node 22+ and Docker.

```bash
npm install
npm run db:up        # Postgres 17 on port 5434
npm run db:migrate
npm run dev          # http://localhost:3517
```

Ports 5434 and 3517 are deliberate: 5432 and 3000 are commonly already taken.
Override the database with `DATABASE_URL`.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Domain tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run db:up` / `db:down` | Start/stop Postgres |
| `npm run db:generate` | Generate a migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run generate-routes` | Regenerate the route tree |

`npm run test:e2e` starts its own dev server and needs Postgres running.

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
