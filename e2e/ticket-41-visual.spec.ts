import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createWorkspace(page: Page, label: string): Promise<string> {
  const email = `ticket-41-visual-${label}-${Date.now()}@example.com`
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
  await expect(page.getByRole('button', { name: 'Capture' }).last()).toBeVisible()
  return email
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/signin')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/today')
}

async function hideDevTools(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.querySelector('[data-testid="react-grab-overlay"]')?.remove()
  })
}

test('Ticket 41 visual QA captures offline recovery at responsive widths', async ({ page }) => {
  await createWorkspace(page, 'offline')
  await hideDevTools(page)
  await page.context().setOffline(true)
  await expect(page.getByText(/Offline — continuity work is saved on this device/)).toBeVisible()

  for (const viewport of [375, 768, 1280]) {
    await page.setViewportSize({ width: viewport, height: 900 })
    await hideDevTools(page)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({
      path: `.omo/evidence/ticket-41/visual/offline-${viewport}.png`,
      fullPage: true,
    })
  }

  await page.setViewportSize({ width: 375, height: 900 })
  await hideDevTools(page)
  await page.getByRole('button', { name: 'Capture' }).last().click()
  await expect(page.getByRole('dialog', { name: 'Capture' })).toBeVisible()
  await page.screenshot({
    path: '.omo/evidence/ticket-41/visual/offline-capture-375.png',
    fullPage: true,
  })
})

test('Ticket 41 visual QA captures explicit conflict resolution', async ({ browser }) => {
  const firstContext = await browser.newContext({ viewport: { width: 375, height: 900 } })
  const firstPage = await firstContext.newPage()
  const email = await createWorkspace(firstPage, 'conflict')
  await firstPage.goto('/notes/new')
  await firstPage.getByLabel('Title (optional)').fill('Continuity Note')
  await firstPage.getByLabel('Content block 1').fill('server baseline')
  await firstPage.getByRole('button', { name: 'Save Note' }).click()
  await expect.poll(() => new URL(firstPage.url()).pathname).toMatch(/^\/notes\/[0-9a-f-]+$/)
  const noteUrl = firstPage.url()

  const secondContext = await browser.newContext()
  const secondPage = await secondContext.newPage()
  await signIn(secondPage, email)
  await secondPage.goto(noteUrl)
  await secondPage.getByLabel('Content block 1').fill('newer server version')
  await secondPage.getByRole('button', { name: 'Save Note' }).click()
  await expect(secondPage.getByText('Saved')).toBeVisible()

  await firstContext.setOffline(true)
  await firstPage.getByLabel('Content block 1').fill('local offline version')
  await firstPage.getByRole('button', { name: 'Save Note' }).click()
  await expect(firstPage.getByText(/Saved on this device\. Not synchronized yet\./)).toBeVisible()
  await firstContext.setOffline(false)
  await expect(firstPage.getByText('This change conflicts with a newer version.')).toBeVisible({ timeout: 15_000 })
  await expect(firstPage.getByText('newer server version').first()).toBeVisible()
  await hideDevTools(firstPage)
  await firstPage.screenshot({
    path: '.omo/evidence/ticket-41/visual/conflict-resolution-375.png',
    fullPage: true,
  })

  await firstContext.close()
  await secondContext.close()
})
