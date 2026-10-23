import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'a-good-password'
const FIXTURE = {
  thought: 'finalize Trekie product architecture',
  purpose: 'The product needs one coherent architecture to build on.',
  nextAction: 'define the Focus interaction',
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createAcceptedPlan(page: Page): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(`ticket-40-visual-${Date.now()}@example.com`)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')

  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill(FIXTURE.thought)
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()

  await page.getByRole('link', { name: /^Inbox/ }).click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: FIXTURE.thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const projectDialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await projectDialog.getByLabel('Why it matters').fill(FIXTURE.purpose)
  await projectDialog.getByLabel('Definition of done').fill(FIXTURE.purpose)
  await projectDialog.getByLabel('First next action').fill(FIXTURE.nextAction)
  await projectDialog.getByRole('radio', { name: /^active /i }).check()
  await projectDialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')

  await page.getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${FIXTURE.thought}`) }).check()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
}

test('Ticket 40 visual QA captures the continuity surfaces at responsive widths', async ({ page }) => {
  await createAcceptedPlan(page)
  await page.evaluate(() => document.querySelector('[data-testid="react-grab-overlay"]')?.remove())

  for (const viewport of [375, 768, 1280]) {
    await page.setViewportSize({ width: viewport, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({
      path: `.omo/evidence/ticket-40/visual/today-${viewport}.png`,
      fullPage: true,
    })
  }

  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await expect(page.getByRole('heading', { name: 'Prepare your Focus' })).toBeVisible()

  for (const viewport of [375, 768, 1280]) {
    await page.setViewportSize({ width: viewport, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({
      path: `.omo/evidence/ticket-40/visual/focus-prep-${viewport}.png`,
      fullPage: true,
    })
  }
})
