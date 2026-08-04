# 0002 — One API, one client: separating the API from the client

**Status:** Recorded
**Date:** 2026-08-02
**Ticket:** — (product-owner-directed slice, before Ticket 03)

## Context

The product owner asked to separate Trekie's API from its client: "one API,
one client." A misunderstanding surfaced in the process — TanStack Start is
not "just routing": it is a router *and* a server-function runtime, so today
the entire API lives in `src/server/*` server functions, executing in the same
process as the UI, coupled to the React page lifecycle and the dev server.

The product owner reviewed the options and chose: **true separate origins**
(`app.trekie.com` for the client, `api.trekie.com` for the API), a **bun
workspaces monorepo**, a **pure SPA client**, **tRPC + zod** as the contract,
**Better Auth** for authentication, and a **dedicated migration slice now**
(before Ticket 03). Research was performed on tRPC-on-Bun deployment, Better
Auth capabilities, and TanStack Router SPA mode before recording this
decision.

## Decision

| Concern | Choice |
|---|---|
| Repository layout | Bun workspaces monorepo with top-level folders directly under the repo root: `api/` (backend + API + db + everything), `web/` (client app), `docs/` (working documents, planning), `www/` (marketing site, TBD). No `packages/` namespace |
| Topology | True separate origins: `app.trekie.com` + `api.trekie.com` (same registrable domain) |
| API | Bun HTTP server, **tRPC** via the Fetch adapter (`fetchRequestHandler` in `Bun.serve`), **zod** validation (Standard Schema) |
| Client | **Pure SPA**: Vite + TanStack Router (SPA mode) + TanStack Query. No SSR, no server functions |
| Client→API contract | `@trpc/tanstack-react-query` (`createTRPCOptionsProxy` + singleton `QueryClient`), colocated `queryOptions()` + `ensureQueryData` loaders |
| Authentication | **Better Auth**, email + password, **cookie sessions** with `advanced.crossSubDomainCookies` on `trekie.com` (`SameSite=Lax`, first-party) |
| Database | PostgreSQL 17 + Drizzle (unchanged, lives in `api/`) |
| Domain rules | `src/domain/*` framework-free rules move unchanged into `api/` (shared with `web/` through workspace imports) |
| Realtime (future) | SSE (`httpSubscriptionLink`) — `wsLink` avoided on Bun (documented breakage) |
| Tests | Vitest for domain rules; Playwright e2e through the real surface (both unchanged) |

ADRs 0001 rows that remain in force: Postgres, Drizzle, Vitest, Playwright,
ports 5434/3517. Superseded rows: the **TanStack Start** application-framework
row (client and API split), and the **first-party auth / scrypt** row (auth
moves to Better Auth).

## Rationale

- **Separate origins, same site.** `app.trekie.com` and `api.trekie.com`
  share the registrable domain, so Better Auth's cookie mode stays
  first-party with `SameSite=Lax` — no `SameSite=None`, no Safari ITP
  breakage, no localStorage token storage, no client-side credential
  surface. This is the documented, production-verified deployment for
  Better Auth (rallly, Mail-0).
- **tRPC over raw REST.** The contract is end-to-end typed from router
  definition to client call; zod validates at the boundary (via Standard
  Schema, no resolver wrapper); `TRPCError` codes + a typed `errorFormatter`
  carry the existing "That capture could not be found" style domain messages
  unchanged. One schema to maintain, no hand-written client types.
- **Pure SPA.** Static assets + one API removes the SSR runtime from the
  client, makes the client trivially deployable, and gives the cleanest
  possible "one API, one client" boundary. Offline/local-first behavior
  (RESILIENCE-01..03) hangs off TanStack Query's cache, which is the same
  mechanism the SPA route loaders already use.
- **Better Auth replaces first-party auth.** The scrypt/session code retires;
  Better Auth brings a maintained, audited password flow, cookie handling,
  and a documented path to OAuth later. Migration caveats are known: scrypt
  hashes do not verify against Better Auth's `salt:key` format, and server
  session rows are not portable — existing users re-authenticate once.
- **Monorepo.** One repo keeps domain rules, schema, API, and client in lock
  step with a single `bun install`; `api/` holds the backend, database, and
  domain rules, `web/` holds the client, `docs/` holds working documents and
  planning, `www/` is reserved for the future marketing site.

## Alternatives considered

- **Bearer tokens (Better Auth Bearer plugin)** — rejected for the browser
  path: token storage is client-side and the docs carry an explicit security
  warning; cookies are the documented fit for same-registrable-domain
  deployments. Revisit only when a non-browser consumer (agent/MCP, CLI,
  sync service) appears.
- **Hono + its tRPC adapter** — rejected as unnecessary indirection: the
  adapter wraps the same `fetchRequestHandler`; plain `Bun.serve` keeps the
  dependency surface smaller.
- **Keeping TanStack Start** — rejected: the server-function model is exactly
  the coupling the owner wants removed; the API must be addressable
  independently of the UI.
- **SSR client (Next.js/TanStack Start SPA-adjacent)** — rejected: no SEO or
  public-content requirement exists today; SSR would reintroduce a server
  runtime into the client for no current benefit.

## Consequences

- The repository is restructured into bun workspaces with top-level folders:
  `api/` (Bun server, tRPC routers, Drizzle schema + migrations, domain rules),
  `web/` (SPA client), `docs/` (existing docs + `planning/` moved under it),
  `www/` (placeholder until the marketing site is scoped).
- The API runs as its own Bun process; CORS/OPTIONS handling lives in the API
  fetch handler.
- Existing users must re-authenticate after the slice (sessions not
  portable); password hashes migrate per the slice's data-transform step.
- Schema ownership for user/session tables moves to Better Auth's generator
  (`bunx auth@latest generate` — the bun equivalent of the documented npx
  CLI); the Drizzle schema in `api/` keeps the Trekie domain tables.
- The Playwright seam changes shape but not purpose: e2e starts the API
  process and the client dev server instead of one combined dev server.
- `bun run dev` at the root will run both processes (e.g. via `bun --filter`
  or a root script); ports remain deliberately non-default.

## Reversal conditions

- Revisit **cookie sessions** if the API moves to a fully distinct registrable
  domain (`api.example.net` vs `app.example.com`) — switch to the Bearer
  plugin.
- Revisit **tRPC** if a non-TypeScript consumer of the contract appears and
  cannot be served through tRPC's HTTP surface.
- Revisit **pure SPA** if public, indexable content or SSR-required behavior
  ever becomes a product requirement.
