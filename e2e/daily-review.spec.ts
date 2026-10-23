import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function createWorkspace(page: Page) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail('daily-review'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

async function captureProject(page: Page) {
  const thought = 'prepare the Daily Review launch'
  await page.getByRole('button', { name: 'Capture' }).click()
  const captureDialog = page.getByRole('dialog', { name: 'Capture' })
  await captureDialog.getByRole('textbox').fill(thought)
  await captureDialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Inbox/ }).click()
  await page.getByRole('list', { name: 'Captured thoughts' }).getByRole('listitem').filter({ hasText: thought }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill('The review needs a usable launch path.')
  await dialog.getByLabel('Definition of done').fill('A browser journey proves the review flow.')
  await dialog.getByLabel('First next action').fill('write the review journey')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
}

async function closeFocusWithOpenLoop(page: Page) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Today/ }).click()
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: /^prepare the Daily Review launch/ }).check()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.getByLabel('Intended output').fill('A tested Daily Review flow')
  await page.getByText('10 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByText('Meaningful progress', { exact: true }).click()
  await page.getByLabel('Progress summary').fill('The review flow has meaningful progress.')
  await page.getByLabel('Remaining issue').fill('Need to choose how open loops carry forward.')
  await page.getByLabel('Next action').fill('review the open-loop decision')
  await page.getByLabel('Restart summary').fill('Resume from the review decision.')
  await page.getByRole('button', { name: 'Save and close' }).click()
}

test('Daily Review records decisions, resumes, and closes with an editable tomorrow proposal', async ({ page }) => {
  await createWorkspace(page)
  await captureProject(page)
  await closeFocusWithOpenLoop(page)

  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Review' }).click()
  await expect(page.getByRole('heading', { name: 'Close the day' })).toBeVisible()
  await expect(page.getByText(/Need to choose how open loops carry forward/)).toBeVisible()
  await page.getByRole('radio', { name: 'Preserve for tomorrow' }).check()
  await page.getByRole('button', { name: 'Continue to open loops' }).click()

  await expect(page.getByRole('heading', { name: 'Decide open loops' })).toBeVisible()
  await page.getByRole('radio', { name: 'Carry forward' }).check()
  await page.getByRole('button', { name: 'Continue to tomorrow' }).click()
  await expect(page.getByRole('heading', { name: 'Prepare tomorrow' })).toBeVisible()

  // The last completed decision is durable: reload resumes at tomorrow.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Prepare tomorrow' })).toBeVisible()
  await page.getByLabel('Proposed Main outcome').fill('Start the smallest launch slice')
  await page.getByLabel('Proposed first Task').fill('Review the first launch constraint')
  await page.getByLabel('Fixed commitments').fill('One 30-minute partner call')
  await page.getByRole('button', { name: 'Close day' }).click()

  await expect(page.getByRole('heading', { name: 'Day closed' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Day closed' })).toBeVisible()
  await expect(page.getByText('Start the smallest launch slice')).toBeVisible()
  await expect(page.getByText('One 30-minute partner call')).toBeVisible()
})
