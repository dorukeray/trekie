import { defineConfig, devices } from '@playwright/test'

// Deliberately not 3000/5432: those ports are commonly taken by other dev
// servers, and reusing a stranger's server silently runs the suite against
// the wrong app.
//
// The e2e seam runs BOTH real servers: the API (Bun, :3518) and the web
// client (Vite SPA, :3517, proxying /api and /trpc to the API). The browser
// only ever talks to the web origin, exactly like production.
const WEB_PORT = Number(process.env.E2E_PORT ?? 3517)
const API_PORT = 3518
const BASE_URL = `http://localhost:${WEB_PORT}`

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
      command: `bun run --filter @trekie/api dev`,
      // Port-based readiness: the API serves no document root, so an HTTP
      // URL check (which requires a 2xx/3xx status) would never pass.
      port: API_PORT,
      // Never reuse: a foreign server on this port must fail loudly rather
      // than let the suite pass or fail against something that is not Trekie.
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      // The trailing --port overrides the port the package script pins, so
      // E2E_PORT stays the single knob for CI.
      command: `bun run --filter @trekie/web dev -- --port ${WEB_PORT}`,
      url: BASE_URL,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  ],
})
