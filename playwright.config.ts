import { defineConfig, devices } from '@playwright/test'

// Deliberately not 3000: that port is commonly taken by another dev server,
// and reusing a stranger's server silently runs the suite against the wrong app.
const PORT = Number(process.env.E2E_PORT ?? 3517)
const BASE_URL = `http://localhost:${PORT}`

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
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: BASE_URL,
    // Never reuse: a foreign server on this port must fail loudly rather than
    // let the suite pass or fail against something that is not Trekie.
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
})
