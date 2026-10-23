import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail() {
  return `project-review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function capture(page: Page, thought: string) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill(thought)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function createActiveProject(page: Page, thought: string, name: string) {
  await capture(page, thought)
  await page.goto('/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Why it matters').fill(`The Project review needs ${name}.`)
  await dialog.getByLabel('Definition of done').fill(`The Project review records ${name}.`)
  await dialog.getByLabel('First next action').fill(`Work on ${name}`)
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function startReview(page: Page) {
  await page.getByRole('button', { name: 'Review Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Project Review' })
  await expect(dialog.getByRole('heading', { name: 'Current definition of done' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Start Review' }).click()
  await expect(dialog.getByRole('group', { name: 'Project decision' })).toBeVisible()
  return dialog
}

test('Project Review explicitly continues, pauses, and ends with continuity data', async ({ page }) => {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')

  await createActiveProject(page, 'continue after drift', 'Continue after drift')
  let review = await startReview(page)
  await expect(page.getByText('Active')).toBeVisible()
  await review.getByLabel('Next action').fill('Send the narrowed brief for review')
  await review.getByRole('button', { name: 'Continue Project' }).click()
  await expect(review).toBeHidden()
  await expect(page.getByText('Active')).toBeVisible()
  await expect(page.getByText('Send the narrowed brief for review')).toBeVisible()

  await page.goto('/today')
  await createActiveProject(page, 'pause after drift', 'Pause after drift')
  review = await startReview(page)
  await review.getByRole('radio', { name: 'Pause Project' }).check()
  await review.getByLabel('Restart condition').fill('Resume when the partner confirms the required input.')
  await review.getByRole('button', { name: 'Pause Project' }).click()
  await expect(review).toBeHidden()
  await expect(page.getByText('Paused')).toBeVisible()
  await expect(page.getByText('Resume when the partner confirms the required input.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Paused')).toBeVisible()
  await expect(page.getByText('Resume when the partner confirms the required input.')).toBeVisible()

  await page.goto('/today')
  await createActiveProject(page, 'end after drift', 'End after drift')
  review = await startReview(page)
  await review.getByRole('radio', { name: 'End Project' }).check()
  await review.getByRole('radio', { name: 'Abandoned' }).check()
  await review.getByRole('button', { name: 'Continue to End record' }).click()
  await expect(review).toBeHidden()
  const completion = page.getByRole('dialog', { name: 'Complete Project' })
  await expect(completion).toBeVisible()
  await expect(page.getByText('Active')).toBeVisible()
  await completion.getByLabel('Result').fill('The smallest valuable result was no longer worth pursuing.')
  await completion.getByLabel('Final summary').fill('The Project was ended after the assumptions changed.')
  await completion.getByLabel('Lessons').fill('Review scope before adding more execution work.')
  await completion.getByRole('radio', { name: 'Abandon Project' }).check()
  await completion.getByRole('button', { name: 'Abandon Project' }).click()
  await expect(completion).toBeHidden()
  await expect(page.getByText('Abandoned')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('The Project was ended after the assumptions changed.')
  await expect(page.getByRole('button', { name: 'Review Project' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Abandoned')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Review scope before adding more execution work.')
})
