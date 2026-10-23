import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

test.use({ viewport: { width: 375, height: 900 } })

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createWorkspace(page: Page): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(`ticket-39-visual-${Date.now()}@example.com`)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

test('Ticket 39 visual QA captures mobile sheets and responsive shell breakpoints', async ({ page }) => {
  await createWorkspace(page)
  await expect(page.getByRole('navigation', { name: 'Mobile primary' })).toBeVisible()
  // React Grab is a development-only inspector and is not part of the product
  // surface captured for responsive QA.
  await page.evaluate(() => document.querySelector('[data-testid="react-grab-overlay"]')?.remove())

  await page.screenshot({ path: '.omo/evidence/ticket-39/visual/today-375.png' })

  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Navigation menu' })).toBeVisible()
  await page.screenshot({ path: '.omo/evidence/ticket-39/visual/navigation-sheet-375.png' })
  await page.getByRole('dialog', { name: 'Navigation menu' }).getByRole('button', { name: 'Close menu' }).click()

  await page.getByRole('button', { name: 'Capture' }).last().click()
  await expect(page.getByRole('dialog', { name: 'Capture' })).toBeVisible()
  await page.screenshot({ path: '.omo/evidence/ticket-39/visual/capture-sheet-375.png' })
  await page.getByRole('dialog', { name: 'Capture' }).getByRole('button', { name: 'Cancel' }).click()

  await page.setViewportSize({ width: 768, height: 900 })
  await page.screenshot({ path: '.omo/evidence/ticket-39/visual/today-768.png' })

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.screenshot({ path: '.omo/evidence/ticket-39/visual/today-1280.png' })
})
