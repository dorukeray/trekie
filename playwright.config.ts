import { defineConfig, devices } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Deliberately not 3000/5432: those ports are commonly taken by other dev
// servers, and reusing a stranger's server silently runs the suite against
// the wrong app.
//
// The e2e seam runs BOTH real servers: the API (Bun, :3518) and the web
// client (Vite SPA, :3517, proxying /api and /trpc to the API). The browser
// only ever talks to the web origin, exactly like production.
const WEB_PORT = Number(process.env.E2E_PORT ?? 3517)
const API_PORT = Number(process.env.E2E_API_PORT ?? 3518)
const DEVTOOLS_PORT = Number(process.env.E2E_DEVTOOLS_PORT ?? WEB_PORT + 10_000)
const BASE_URL = `http://localhost:${WEB_PORT}`
process.env.TREKIE_MCP_QUEUE_DIR ??= join(tmpdir(), `trekie-mcp-e2e-queue-${process.pid}-${randomUUID()}`)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'list' : [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      command: `PORT=${API_PORT} BETTER_AUTH_URL=http://localhost:${API_PORT} BETTER_AUTH_TRUSTED_ORIGINS=http://localhost:${WEB_PORT} TREKIE_TEST_MODE=true TREKIE_TEST_INTERPRETATION_FAILURE_ONCE=true bun --cwd api src/index.ts`,
      // Port-based readiness: the API serves no document root, so an HTTP
      // URL check (which requires a 2xx/3xx status) would never pass.
      port: API_PORT,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      // The trailing --port overrides the port the package script pins, so
      // E2E_PORT stays the single knob for CI.
      command: `TREKIE_API_PROXY_PORT=${API_PORT} TREKIE_DEVTOOLS_PORT=${DEVTOOLS_PORT} bun run --cwd web vite dev --port ${WEB_PORT}`,
      url: BASE_URL,
      reuseExistingServer: process.env.REUSE_E2E_WEB_SERVER === 'true',
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  ],
})
