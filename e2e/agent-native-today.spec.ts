import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail() {
  return `agent-native-today-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return (
      !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
    )
  })
}

test('Today keeps the user at the decision surface and preserves one-line intent', async ({
  page,
}) => {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')

  await expect(
    page.getByRole('heading', { name: 'Give Trekie one direction.' }),
  ).toBeVisible()
  await expect(page.locator('textarea')).toHaveCount(0)
  await expect(page.locator('a[href="/focus"]')).toHaveCount(0)
  await expect(page.locator('a[href="/notes"]')).toHaveCount(0)
  await expect(page.locator('a[href="/review"]')).toHaveCount(0)

  const intent = page.getByRole('textbox', { name: 'Tell Trekie what changed' })
  await expect(intent).toHaveAttribute('maxlength', '240')
  await intent.fill('Prepare the customer interview outline')
  await page.getByRole('button', { name: 'Add Intent' }).click()
  await expect(page.getByRole('status')).toContainText('Added to Needs you')
  await expect(
    page.getByRole('link', { name: /Inbox, Needs you, 1 unprocessed/ }),
  ).toBeVisible()

  await page.reload()
  await expect(page.getByRole('link', { name: /Inbox, Needs you, 1 unprocessed/ })).toBeVisible()
  await page.goto('/inbox')
  await expect(
    page.getByRole('list', { name: 'Captured thoughts' }).getByText(
      'Prepare the customer interview outline',
    ),
  ).toBeVisible()
})
