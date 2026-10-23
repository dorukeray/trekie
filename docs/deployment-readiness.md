# Deployment readiness

Trekie is currently a local, usable product. No deployment provider has been
selected or configured; the application stack deliberately leaves that choice
open.

## Runtime shape

- `api/` is a Bun server serving tRPC and better-auth.
- `web/` is a Vite-built SPA that can be served as static assets.
- PostgreSQL 17 stores durable state. Local development uses the Compose
  service in `api/docker-compose.yml` on host port `5434`.
- The MCP HTTP gateway is a loopback-only local integration and must not be
  exposed as a public production endpoint in V1.

## Required decisions before a public deployment

1. Choose a host for the Bun API and a managed PostgreSQL 17-compatible
   database.
2. Choose static hosting for the Vite output, or serve it from the selected
   application host.
3. Choose the production web/API origins and configure cookie sharing only for
   the intended domain.
4. Configure secret storage, database backups, migration execution, logging,
   health checks, and error monitoring.
5. Decide the still-unfrozen email, AI, billing, and operational support
   providers before enabling those integrations.

## Minimum production configuration

Set these through the deployment platform's secret/configuration store:

- `DATABASE_URL`
- `BETTER_AUTH_SECRET` — a new high-entropy production secret
- `BETTER_AUTH_URL` — the API origin
- `BETTER_AUTH_TRUSTED_ORIGINS` — the exact web origin(s), comma-separated
- `COOKIE_DOMAIN` — only when the web and API use an intentional shared parent
  domain
- `PORT` — the API listener port required by the host

Run `bun run db:migrate` against the production database before serving the
new application version. Do not set `TREKIE_MCP_HTTP_PORT` on a public API
process; the V1 MCP boundary is local and submission-only.

## Release gate

The repository's current local release checks are:

```bash
bun run typecheck
bun run test
bun run build
bun run test:e2e
```

Deployment remains intentionally blocked until the provider, domain, secret,
backup, and operational decisions above are explicitly selected.
