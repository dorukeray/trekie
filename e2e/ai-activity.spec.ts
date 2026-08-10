import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail() {
  return `ai-activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function createWorkspace(page: import('@playwright/test').Page) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'Set this up later' }).click()
  await page.waitForURL('**/today')
}

async function createProject(page: import('@playwright/test').Page, content: string) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill(content)
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.getByRole('link', { name: /^Inbox/ }).click()
  await page.getByRole('listitem').filter({ hasText: content }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill('Keep the AI governance contract inspectable.')
  await dialog.getByLabel('Definition of done').fill('Proposal history and permission boundaries are durable.')
  await dialog.getByLabel('First next action').fill('Review the AI activity surface')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function buildToday(page: import('@playwright/test').Page) {
  await page.getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: /Build today|Change capacity/ }).click()
  await page.getByRole('radio', { name: /^normal /i }).check()
  await page.getByRole('radio', { name: /Inspect the AI activity surface/ }).check()
}

test('inspects AI activity, governs a suggestion, reverses an accepted change, and narrows future scope', async ({ page }) => {
  const projectName = 'Inspect the AI activity surface'
  await createWorkspace(page)
  await createProject(page, projectName)
  await buildToday(page)
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()

  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'AI permissions and activity' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Planning and Today' })).toBeVisible()
  await expect(page.getByText('Proposal history')).toBeVisible()
  await expect(page.getByText(projectName, { exact: true }).last()).toBeVisible()
  await expect(page.getByText('Presented', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Affected objects').first()).toBeVisible()
  await expect(page.getByText(/Prepared a planning suggestion/)).toBeVisible()
  await page.screenshot({ path: '.scratch/ticket-28-visual/ai-activity-presented.png', fullPage: true })

  await page.getByRole('button', { name: 'Reject suggestion' }).first().click()
  await expect(page.getByRole('status')).toContainText('Suggestion rejected')
  await expect(page.getByText('Rejected', { exact: true })).toBeVisible()

  await buildToday(page)
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByText('Current task', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Rebuild' }).click()
  await page.getByRole('radio', { name: /My capacity changed/ }).check()
  await page.getByRole('textbox', { name: 'e.g. I have a meeting that takes 2 hours' }).fill('The governance review changed the available capacity.')
  await page.getByRole('radio', { name: /^Reduced /i }).check()
  await page.getByRole('button', { name: 'Propose revision' }).click()
  await expect(page.getByRole('region', { name: 'Replanned proposal' })).toBeVisible()
  await page.getByRole('button', { name: 'Accept changes' }).click()
  await expect(page.getByText('Current task', { exact: true })).toBeVisible()

  await page.goto('/settings')
  await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Undo accepted change' }).first().click()
  await expect(page.getByRole('status')).toContainText('Accepted change reversed')
  await expect(page.getByText('Reversed', { exact: true })).toBeVisible()
  await page.screenshot({ path: '.scratch/ticket-28-visual/ai-activity-reversed.png', fullPage: true })

  const planningScope = page.getByRole('heading', { name: 'Planning and Today' }).locator('..').locator('..')
  await planningScope.getByRole('button', { name: 'Disable scope' }).click()
  await expect(page.getByRole('status')).toContainText('Planning and Today is disabled')

  await page.goto('/today')
  await page.getByRole('button', { name: 'Change capacity' }).click()
  await page.getByRole('radio', { name: /^normal /i }).check()
  await page.getByRole('radio', { name: /Inspect the AI activity surface/ }).check()
  await expect(page.getByRole('alert')).toContainText('Planning suggestions are disabled')
  await expect(page.getByRole('button', { name: 'Use manual fallback' })).toBeVisible()
  await page.screenshot({ path: '.scratch/ticket-28-visual/ai-activity-disabled.png', fullPage: true })
})
