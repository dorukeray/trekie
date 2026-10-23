import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return (
      !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
    )
  })
}

async function signUp(page: import('@playwright/test').Page, label: string) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail(label))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
}

test('real work becomes a realistic plan and an active ten-minute Focus', async ({
  page,
}) => {
  await signUp(page, 'onboarding-first-focus')

  await expect(
    page.getByRole('heading', { name: 'Do your most important work.' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Begin' }).click()

  await page
    .getByLabel('The result you want')
    .fill('Prepare the first customer interview')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page
    .getByLabel('Definition of done')
    .fill('The interview guide is ready and the session is booked.')
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.getByRole('radio', { name: 'I have a fixed event' }).check()
  await page.getByLabel('Fixed event name').fill('Customer interview')
  await page.getByLabel('Starts').fill('14:00')
  await page.getByLabel('Ends').fill('15:00')
  await page.getByRole('button', { name: 'Continue' }).click()

  await page
    .getByLabel('Why this work matters now')
    .fill('Turn the next customer conversation into a clear learning moment.')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: /^Normal/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page
    .getByRole('button', { name: 'Skip import and continue' })
    .click()

  await expect(
    page.getByRole('heading', { name: 'Your first Today plan' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Build my first plan' }).click()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Prepare the first customer interview' }),
  ).toBeVisible()
  await expect(page.getByText(/Customer interview · 14:00–15:00/)).toBeVisible()
  await expect(page.getByText('First Focus')).toBeVisible()
  await expect(page.getByText('10 minutes', { exact: true })).toBeVisible()

  await page
    .getByRole('button', { name: 'Accept plan and prepare Focus' })
    .click()
  await page.waitForURL('**/focus')
  await expect(
    page.getByRole('heading', { name: 'Prepare your Focus' }),
  ).toBeVisible()
  await expect(page.getByLabel('First action')).not.toHaveValue('')
  await expect(page.getByRole('radio', { name: '10 min' })).toBeChecked()

  await page
    .getByLabel('Intended output')
    .fill('A ready interview guide and a booked customer session')
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(
    page.getByRole('heading', {
      name: 'A ready interview guide and a booked customer session',
    }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()
})

test('empty and error input can recover, then resume with saved work', async ({
  page,
}) => {
  await signUp(page, 'onboarding-resume')
  await page.getByRole('button', { name: 'Begin' }).click()

  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toContainText('Describe what you are currently trying to complete.')

  await page
    .getByLabel('The result you want')
    .fill('Write the launch brief')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'What does done mean?' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'What does done mean?' })).toBeVisible()
  await expect(page.getByLabel('Definition of done')).toHaveValue('')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('The result you want')).toHaveValue('Write the launch brief')
})

test('skip keeps Today usable and onboarding can be resumed', async ({ page }) => {
  await signUp(page, 'onboarding-skip')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
  await expect(page.getByRole('heading', { name: 'Nothing planned yet' })).toBeVisible()

  await page.goto('/onboarding')
  await expect(page.getByRole('button', { name: 'Resume setup' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume setup' }).click()
  await expect(
    page.getByRole('heading', { name: 'What are you currently trying to complete?' }),
  ).toBeVisible()
})

test('onboarding answers stay private to their owning workspace', async ({ browser }) => {
  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const firstPage = await firstContext.newPage()
  const secondPage = await secondContext.newPage()
  const privateResult = 'Prepare the private workspace brief'

  try {
    await signUp(firstPage, 'onboarding-owner-a')
    await firstPage.getByRole('button', { name: 'Begin' }).click()
    await firstPage.getByLabel('The result you want').fill(privateResult)
    await firstPage.getByRole('button', { name: 'Continue' }).click()
    await expect(firstPage.getByRole('heading', { name: 'What does done mean?' })).toBeVisible()

    await signUp(secondPage, 'onboarding-owner-b')
    await expect(
      secondPage.getByRole('heading', { name: 'Do your most important work.' }),
    ).toBeVisible()
    await expect(secondPage.getByText(privateResult)).toHaveCount(0)
  } finally {
    await firstContext.close()
    await secondContext.close()
  }
})
