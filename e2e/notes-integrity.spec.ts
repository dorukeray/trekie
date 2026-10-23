import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function createWorkspace(page: import('@playwright/test').Page, email: string) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

test('mixed-integrity Note content survives reload and conversions retain backlinks', async ({ page }) => {
  await createWorkspace(page, uniqueEmail('notes-integrity'))

  await page.getByRole('link', { name: 'Notes' }).click()
  await page.waitForURL('**/notes')
  await page.getByRole('link', { name: 'New Note' }).click()
  await page.waitForURL('**/notes/new')

  await page.getByLabel('Content block 1').fill('The source states the constraint exactly.')
  await page.getByLabel('Integrity for block 1').selectOption({ label: 'Direct quotation' })
  for (let index = 2; index <= 5; index += 1) {
    await page.getByRole('button', { name: 'Add integrity block' }).click()
    await page.getByLabel(`Content block ${index}`).fill(`Material for block ${index}.`)
  }
  await page.getByLabel('Integrity for block 2').selectOption({ label: 'Source summary' })
  await page.getByLabel('Integrity for block 3').selectOption({ label: 'User interpretation' })
  await page.getByLabel('Integrity for block 4').selectOption({ label: 'User claim' })
  await page.getByLabel('Integrity for block 5').selectOption({ label: 'AI-generated' })

  await page.getByRole('button', { name: 'Add source record' }).click()
  await page.getByLabel('Canonical reference').fill('https://example.com/research')
  await page.getByLabel('Integrity supported').selectOption({ label: 'Direct quotation' })
  await page.getByLabel('Author').fill('A. Researcher')
  await page.getByLabel('Publication date').fill('2026-07-01')
  await page.getByLabel('Access date').fill('2026-08-04')
  await page.getByLabel('Locator').fill('p. 14, paragraph 2')
  await page.getByLabel('Excerpt (optional)').fill('The exact passage used in the Note.')
  await page.getByLabel('Source record for block 1').selectOption({ label: 'Source 1: https://example.com/research' })
  await page.getByLabel('Source record for block 2').selectOption({ label: 'Source 1: https://example.com/research' })

  await page.getByRole('button', { name: 'Save Note' }).click()
  await page.waitForURL(/\/notes\/[0-9a-f-]+$/)
  await expect(page.locator('span[role="status"]').filter({ hasText: /^Saved$/ })).toBeVisible()
  for (const label of ['Direct quotation', 'Source summary', 'User interpretation', 'User claim', 'AI-generated']) {
    await expect(page.locator('p[role="status"]').filter({ hasText: label })).toHaveCount(1)
  }
  await expect(page.getByLabel('Canonical reference')).toHaveValue('https://example.com/research')
  await expect(page.getByLabel('Author')).toHaveValue('A. Researcher')
  await expect(page.getByLabel('Locator')).toHaveValue('p. 14, paragraph 2')
  await expect(page.getByLabel('Source record for block 1')).toHaveValue(/.+/)

  await page.getByLabel('Locator').fill('')
  await page.getByRole('button', { name: 'Save Note' }).click()
  await expect(page.getByRole('alert')).toContainText('Direct quotations need a linked source record with a locator.')
  await page.getByLabel('Locator').fill('p. 14, paragraph 2')
  await page.getByRole('button', { name: 'Save Note' }).click()
  await expect(page.locator('span[role="status"]').filter({ hasText: /^Saved$/ })).toBeVisible()

  await page.reload()
  await expect(page.locator('p[role="status"]').filter({ hasText: 'Direct quotation' })).toHaveCount(1)
  await expect(page.getByLabel('Canonical reference')).toHaveValue('https://example.com/research')

  await page.getByLabel('Destination').selectOption('project')
  await page.getByLabel('Project name').fill('Note-derived Project')
  await page.getByLabel('Why it matters').fill('The sourced thought needs an executable home.')
  await page.getByLabel('Desired result').fill('Turn the sourced thought into reviewed work.')
  await page.getByLabel('Definition of done').fill('The sourced thought has a durable Project record.')
  await page.getByRole('button', { name: 'Create with Note backlink' }).click()
  await expect(page.getByText(/Project created\. Backlink preserved to this Note/)).toBeVisible()

  await page.getByLabel('Destination').selectOption('task')
  await page.getByLabel('Project', { exact: true }).selectOption({ label: 'Note-derived Project' })
  await page.getByLabel('Task action').fill('Review the source notes')
  await page.getByLabel('Definition of done').fill('Review is recorded')
  await page.getByRole('button', { name: 'Create with Note backlink' }).click()
  await expect(page.getByText(/Task created\. Backlink preserved to this Note/)).toBeVisible()

  await page.getByLabel('Destination').selectOption('decision')
  await page.getByLabel('Project', { exact: true }).selectOption({ label: 'Note-derived Project' })
  await page.getByLabel('Decision').fill('Use the sourced constraint as the working boundary.')
  await page.getByLabel('Context').fill('The mixed-integrity Note was reviewed.')
  await page.getByLabel('Rationale').fill('The source and interpretation are inspectable.')
  await page.getByRole('button', { name: 'Create with Note backlink' }).click()
  await expect(page.getByText(/Decision created\. Backlink preserved to this Note/)).toBeVisible()

  await page.getByLabel('Destination').selectOption('draft')
  await page.getByRole('button', { name: 'Create with Note backlink' }).click()
  const draftMessage = page.getByText(/Draft created\. Backlink preserved to this Note/)
  await expect(draftMessage).toBeVisible()
  const draftId = (await draftMessage.textContent())?.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0]
  if (!draftId) throw new Error('Draft conversion did not return a destination ID.')
  await page.goto(`/notes/${draftId}`)
  await expect(page.getByText(/This Draft Note was created from source Note/)).toBeVisible()
  await expect(page.getByLabel('Source record for block 1')).toHaveValue(/.+/)

  await page.getByRole('link', { name: 'Projects' }).click()
  await page.waitForURL('**/projects')
  await page.getByRole('link', { name: /Note-derived Project/ }).click()
  await page.waitForURL('**/projects/**')
  await expect(page.getByText('Source Note backlink preserved.')).toBeVisible()
  await expect(page.getByText('From a Note')).toBeVisible()
  await page.getByRole('tab', { name: 'Decisions' }).click()
  await expect(page.getByText('inspect source')).toBeVisible()
})
