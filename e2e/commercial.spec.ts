import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail() {
  return `commercial-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function expireTrial(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    const response = await fetch('/trpc/commercial.testExpireTrial', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })
    if (!response.ok) throw new Error(`Could not expire test trial: ${response.status}`)
  })
}

test('trial expiry, safe checkout retry, return, and cancellation preserve Focus', async ({ page }) => {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')

  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
  await expect(page.getByRole('complementary', { name: 'Trial status' })).toContainText('Trial:')
  await expect(page.getByRole('complementary', { name: 'Trial status' })).toContainText('ends')

  // Build the smallest real plan through the product surface, then start an
  // actual session so the paywall has an interrupted destination to restore.
  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill('Prepare the commercial test brief')
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.getByRole('link', { name: /^Inbox/ }).click()
  await page.getByRole('listitem').filter({ hasText: 'Prepare the commercial test brief' }).getByRole('button', { name: 'Turn into Project' }).click()
  const projectDialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await projectDialog.getByLabel('Why it matters').fill('Prove the commercial continuity path.')
  await projectDialog.getByLabel('Definition of done').fill('The trial and checkout path is observable.')
  await projectDialog.getByLabel('First next action').fill('Run the commercial continuity test')
  await projectDialog.getByRole('radio', { name: /^active /i }).check()
  await projectDialog.getByRole('button', { name: 'Create Project' }).click()
  await page.getByRole('link', { name: /^Today/ }).click()
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^normal /i }).check()
  await page.getByRole('radio', { name: /^Prepare the commercial test brief/ }).check()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await page.getByRole('link', { name: /^Focus/ }).click()
  await page.getByLabel('Intended output').fill('A verified commercial continuity path')
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

  await expireTrial(page)
  // Expiry never interrupts the currently active session.
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()
  await expect(page.getByText(/Trial:/)).toHaveCount(0)

  await page.goto('/focus')
  await page.waitForURL('**/paywall**')
  await expect(page.getByRole('heading', { name: 'Keep your work continuity.' })).toBeVisible()
  await expect(page.getByText('$18 per month')).toBeVisible()
  await expect(page.getByText('$180 per year')).toBeVisible()
  await expect(page.getByText(/no charge is made/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Export retained data' })).toBeVisible()

  await page.getByRole('radio', { name: /Annual/ }).check()
  await page.getByRole('button', { name: 'Continue with annual' }).click()
  await page.getByRole('button', { name: 'Simulate failed payment' }).click()
  await expect(page.getByRole('alert')).toContainText('No subscription was created')
  await page.getByRole('button', { name: 'Try checkout again' }).click()
  await page.getByRole('button', { name: 'Continue with annual' }).click()
  await page.getByRole('button', { name: 'Complete test checkout' }).click()

  await page.waitForURL('**/focus')
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Account and subscription' })).toBeVisible()
  await expect(page.getByText(/renews/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Receipts', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel renewal' }).click()
  await expect(page.getByRole('status')).toContainText('will not renew')
  await expect(page.getByText(/access through .* will not renew/)).toBeVisible()
})
