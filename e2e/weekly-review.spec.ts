import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail() {
  return `weekly-review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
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
  await dialog.getByRole('button', { name: 'Save to Inbox' }).evaluate((button) => {
    if (!(button instanceof HTMLElement)) throw new Error('Expected an HTML button.')
    button.click()
  })
  await expect(dialog).toBeHidden()
}

async function convertToProject(page: Page, thought: string, active: boolean) {
  await page.goto('/inbox')
  await page.getByRole('list', { name: 'Captured thoughts' }).getByRole('listitem').filter({ hasText: thought }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill(`The weekly review needs ${thought}.`)
  await dialog.getByLabel('Definition of done').fill(`The weekly review records ${thought}.`)
  if (active) {
    await dialog.getByLabel('First next action').fill(`Start ${thought}`)
    await dialog.getByRole('radio', { name: /^active /i }).check()
  }
  await dialog.getByRole('button', { name: 'Create Project' }).click()
}

test('Weekly Review processes work, resumes, governs Projects, plans, and commits one experiment', async ({ page }) => {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')

  await capture(page, 'defer this inbox item')
  await capture(page, 'govern the weekly commitments')
  await convertToProject(page, 'govern the weekly commitments', true)

  await page.goto('/weekly-review')
  await expect(page.getByRole('heading', { name: 'Govern the week' })).toBeVisible()
  await expect(page.getByText('defer this inbox item')).toBeVisible()

  const processItems = page.locator('article')
  await processItems.filter({ hasText: 'defer this inbox item' }).getByRole('radio', { name: 'Resolve' }).check()
  await processItems.filter({ hasText: 'defer this inbox item' }).getByLabel(/Decision note/).fill('Resolve during the next Inbox processing block.')
  await page.getByRole('button', { name: 'Continue to Understand' }).click()
  await expect(page.getByRole('heading', { name: 'Understand' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Understand' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue to Decide' }).click()
  await expect(page.getByRole('heading', { name: 'Decide' })).toBeVisible()

  const commitments = page.locator('article')
  for (const name of ['govern the weekly commitments']) {
    const card = commitments.filter({ hasText: name })
    await card.getByRole('radio', { name: 'At risk' }).check()
    await card.getByLabel('Why this decision?').fill(`The ${name} needs a smaller commitment this week.`)
  }
  await page.getByRole('button', { name: 'Continue to Plan' }).click()
  await page.getByLabel('Weekly Main direction').fill('Make the next commitment decision executable')
  await page.getByRole('radio', { name: 'normal' }).check()
  await page.getByLabel('Fixed constraints').fill('One protected partner call')
  await page.getByLabel('Protected commitments').fill('Keep the smallest valuable slice protected')
  await page.getByLabel('Essential administration and support').fill('Review the Inbox once')
  await page.getByLabel('Next workday first Task').fill('Open the first commitment Task')
  await page.getByRole('button', { name: 'Continue to Improve' }).click()

  await page.getByRole('radio', { name: 'Run one experiment' }).check()
  await page.getByRole('textbox', { name: 'Experiment' }).fill('One protected start')
  await page.getByLabel('Hypothesis').fill('A protected first block will reduce re-planning.')
  await page.getByLabel('How will you measure it?').fill('Record whether the first block starts before another task is chosen.')
  await page.getByRole('button', { name: 'Commit the week' }).click()
  await expect(page.getByRole('heading', { name: 'Week committed' })).toBeVisible()
  await expect(page.getByText('One protected start: Record whether the first block starts before another task is chosen.')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Week committed' })).toBeVisible()
  await expect(page.getByText('Make the next commitment decision executable')).toBeVisible()
})
