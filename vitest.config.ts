import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Unit/domain tests only. The end-to-end seam runs under Playwright.
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
