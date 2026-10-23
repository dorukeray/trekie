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

async function createWorkspace(page: Page, email: string) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

async function capture(page: Page, text: string) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function openNotes(page: Page) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Notes' }).click()
  await page.waitForURL('**/notes')
}

async function promoteToActiveProject(page: Page, thought: string) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Inbox/ }).click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()

  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill('Focus interaction architecture')
  await dialog.getByLabel('Why it matters').fill('Decide the Focus preparation model and context boundary.')
  await dialog.getByLabel('Definition of done').fill('The Focus interaction has a reviewed context rule.')
  await dialog.getByLabel('First next action').fill('Define Focus context retrieval')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function createSourcedNote(page: Page) {
  await openNotes(page)
  await page.getByRole('link', { name: 'New Note' }).click()
  await page.waitForURL('**/notes/new')
  await page.getByLabel('Title').fill('Focus retrieval constraints')
  await page.getByLabel('Content block 1').fill('Focus interaction preparation should show directly relevant context before a session begins.')
  await page.getByLabel('Integrity for block 1').selectOption({ label: 'Direct quotation' })
  await page.getByRole('button', { name: 'Add integrity block' }).click()
  await page.getByLabel('Content block 2').fill('Only direct Focus context belongs in resurfacing; pricing archive material is weak.')
  await page.getByLabel('Integrity for block 2').selectOption({ label: 'User claim' })
  await page.getByRole('button', { name: 'Add source record' }).click()
  await page.getByLabel('Canonical reference').fill('Trekie Design Bible M13')
  await page.getByLabel('Integrity supported').selectOption({ label: 'Direct quotation' })
  await page.getByLabel('Author').fill('Product design bible')
  await page.getByLabel('Locator').fill('M13 section 12.3')
  await page.getByLabel('Source record for block 1').selectOption({ label: 'Source 1: Trekie Design Bible M13' })
  await page.getByRole('button', { name: 'Save Note' }).click()
  await page.waitForURL(/\/notes\/[0-9a-f-]+$/)
}

async function createWeakNote(page: Page) {
  await openNotes(page)
  await page.getByRole('link', { name: 'New Note' }).click()
  await page.waitForURL('**/notes/new')
  await page.getByLabel('Title').fill('Pricing archive')
  await page.getByLabel('Content block 1').fill('Renewal price experiments for the subscription page.')
  await page.getByLabel('Integrity for block 1').selectOption({ label: 'User interpretation' })
  await page.getByRole('button', { name: 'Save Note' }).click()
  await page.waitForURL(/\/notes\/[0-9a-f-]+$/)
}

test('search, Topics, contextual resurfacing, omission, and dismissal work through the UI', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('topic-search'))
  await createSourcedNote(page)
  await createWeakNote(page)

  await openNotes(page)
  await page.getByLabel('Search Notes, Topics, Questions, and Projects').fill('Focus retrieval constraints')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByRole('region', { name: 'Exact matches' }).getByText('Exact match · note')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Exact matches' }).getByText('Focus retrieval constraints')).toBeVisible()

  await page.getByLabel('Search Notes, Topics, Questions, and Projects').fill('session context retrieval')
  await page.getByRole('button', { name: 'Search' }).click()
  const semantic = page.getByRole('region', { name: 'Semantic matches' })
  await expect(semantic.getByText('Semantic match · note')).toBeVisible()
  await expect(semantic.getByText(/Matched related terms/)).toBeVisible()
  await expect(semantic.getByText('Pricing archive')).toHaveCount(0)
  await page.screenshot({ path: '.scratch/ticket-16-search-results.png', fullPage: true })

  await page.getByLabel('Topic name').fill('Focus interaction context')
  await page.getByLabel('Summary (optional)').fill('Relevant Focus preparation retrieval')
  await page.getByRole('button', { name: 'Create Topic' }).click()
  await expect(page.getByRole('link', { name: /Focus interaction context/ })).toBeVisible()
  await page.getByLabel('Topic name').fill('Standalone reflection archive')
  await page.getByRole('button', { name: 'Create Topic' }).click()
  await page.getByLabel('Search Notes, Topics, Questions, and Projects').fill('Standalone reflection archive')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByRole('region', { name: 'Exact matches' }).getByText('Exact match · topic')).toBeVisible()

  await capture(page, 'Focus interaction project')
  await promoteToActiveProject(page, 'Focus interaction project')
  await page.getByRole('tab', { name: 'Questions' }).click()
  await page.getByRole('button', { name: 'Record question' }).click()
  const questionForm = page.locator('form').filter({ hasText: 'Why it matters' })
  await questionForm.getByLabel('Question').fill('Which Focus context should appear before a session?')
  await questionForm.getByLabel('Why it matters').fill('It controls contextual resurfacing.')
  await questionForm.getByRole('button', { name: 'Record question' }).click()

  const relevant = page.getByRole('region', { name: 'Relevant Notes' })
  await expect(relevant.getByText('Focus retrieval constraints')).toBeVisible()
  await expect(relevant.getByText(/Relevance:/)).toBeVisible()
  await expect(relevant.getByText(/Direct quotation/)).toBeVisible()
  await expect(relevant.getByText('Pricing archive')).toHaveCount(0)
  await page.screenshot({ path: '.scratch/ticket-16-project-context.png', fullPage: true })

  await relevant.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByRole('region', { name: 'Relevant Notes' })).toHaveCount(0)

  await openNotes(page)
  await page.getByRole('link', { name: /Focus interaction context/ }).click()
  await page.waitForURL('**/topics/**')
  await expect(page.getByRole('region', { name: 'Current Questions' }).getByText(/Which Focus context/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Important Notes' }).getByText('Focus retrieval constraints')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Sources' }).getByText('Trekie Design Bible M13')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Claims' }).getByText(/Only direct Focus context/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Related Projects' }).getByText('Focus interaction architecture')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Drafts' }).getByText('Focus retrieval constraints')).toBeVisible()
  await page.screenshot({ path: '.scratch/ticket-16-topic-page.png', fullPage: true })

  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: 'Build today' }).click()
  await expect(page.getByRole('radio', { name: /Focus interaction architecture/ })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Standalone reflection archive/ })).toHaveCount(0)

  await openNotes(page)
  await page.getByLabel('Search Notes, Topics, Questions, and Projects').fill('Focus retrieval constraints')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByRole('region', { name: 'Exact matches' }).getByText('Focus retrieval constraints')).toBeVisible()
})
