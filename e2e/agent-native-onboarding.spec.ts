import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail() {
  return `agent-native-onboarding-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return (
      !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
    )
  })
}

test('one line becomes an inspectable starting point and an accepted Today plan', async ({
  page,
}) => {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')

  await expect(page.getByRole('heading', { name: 'Start with one thing.' })).toBeVisible()
  await expect(page.locator('textarea')).toHaveCount(0)
  const result = page.getByRole('textbox', { name: 'Your result' })
  await expect(result).toHaveAttribute('maxlength', '240')
  await result.fill('Prepare the customer interview outline')
  await page.getByRole('button', { name: 'Build my starting point' }).click()

  await expect(
    page.getByRole('heading', { name: 'A small starting point, ready to inspect.' }),
  ).toBeVisible()
  await expect(
    page.locator('dd').filter({ hasText: 'Prepare the customer interview outline' }).first(),
  ).toBeVisible()
  await expect(
    page.getByText('Define the first concrete step toward Prepare the customer interview outline'),
  ).toBeVisible()

  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'A small starting point, ready to inspect.' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Prepare a Today proposal' }).click()
  await expect(
    page.getByRole('heading', { name: 'Trekie prepared your starting point.' }),
  ).toBeVisible()
  await expect(page.getByText('Accepting this plan is the only step that makes it your Today plan.')).toBeVisible()

  await page.getByRole('button', { name: 'Accept and open Today' }).click()
  await page.waitForURL('**/today')
  await expect(page.getByText('Agent layer active')).toBeVisible()
  await expect(
    page.getByRole('heading', {
      name: 'Define the first concrete step toward Prepare the customer interview outline',
    }),
  ).toBeVisible()
  await expect(page.locator('a[href="/focus"]')).toHaveCount(0)
  await expect(page.locator('a[href="/notes"]')).toHaveCount(0)
  await expect(page.locator('a[href="/review"]')).toHaveCount(0)
})

test('setup can be deferred without losing the one-line entry point', async ({ page }) => {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')

  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
  await expect(page.getByRole('heading', { name: 'Give Trekie one direction.' })).toBeVisible()

  await page.goto('/onboarding')
  await expect(page.getByRole('heading', { name: 'Start with one thing.' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your result' })).toHaveValue('')
})
