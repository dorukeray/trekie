import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Ticket 13 — governed Inbox classification and promotion approval. */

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
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

function inboxItem(page: Page, text: string) {
  return page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: text })
}

test('a Project suggestion shows its attention trade-off before activation', async ({
  page,
}) => {
  const thought = 'plan the Trekie launch project'
  await createWorkspace(page, uniqueEmail('inbox-tradeoff'))
  await capture(page, thought)
  await page.goto('/inbox')

  const item = inboxItem(page, thought)
  await expect(item.getByText(/Suggested destination/)).toBeVisible()
  await expect(item.getByText(/Project — Turn this capture/)).toBeVisible()

  await item.getByRole('button', { name: 'Use suggestion' }).click()
  await item.getByLabel('Why it matters').fill('The launch needs one governed home.')
  await item.getByLabel('Definition of done').fill('The launch checklist is complete.')
  await item.getByRole('button', { name: 'Confirm' }).click()

  await expect(
    item.getByText(/Attention trade-off — before activation/i),
  ).toBeVisible()
  await expect(item.getByText('No accepted plan for today.', { exact: true })).toBeVisible()
  await expect(item.getByRole('button', { name: 'Approve and activate' })).toBeVisible()

  await item.getByRole('button', { name: 'Approve and activate' }).click()
  await expect(inboxItem(page, thought)).toHaveCount(0)
})

test('a user can replace a suggestion before confirming it', async ({ page }) => {
  const thought = 'Should this launch note stay as reference?'
  await createWorkspace(page, uniqueEmail('inbox-override'))
  await capture(page, thought)
  await page.goto('/inbox')

  const item = inboxItem(page, thought)
  await expect(item.getByText(/Suggested destination/)).toBeVisible()
  await item.getByRole('button', { name: 'Edit suggestion' }).click()

  await item.getByLabel('Destination').selectOption('note')
  await item.getByRole('button', { name: 'Save suggestion' }).click()
  await page.reload()

  const reloaded = inboxItem(page, thought)
  await expect(reloaded.getByText(/Note — Turn this capture/)).toBeVisible()
  await expect(reloaded.getByText(thought, { exact: true })).toBeVisible()

  await reloaded.getByRole('button', { name: 'Use suggestion' }).click()
  await reloaded.getByRole('button', { name: 'Confirm' }).click()
  await expect(inboxItem(page, thought)).toHaveCount(0)
})

test('batch processing keeps edits explicit and archive remains recoverable', async ({
  page,
}) => {
  const first = 'Architecture notes for the launch'
  const second = 'What if the launch had a quiet mode?'
  const archived = 'Reference the launch checklist source'
  await createWorkspace(page, uniqueEmail('inbox-batch'))
  await capture(page, first)
  await capture(page, second)
  await capture(page, archived)
  await page.goto('/inbox')

  const firstItem = inboxItem(page, first)
  const secondItem = inboxItem(page, second)
  await expect(firstItem.getByText(/Suggested destination/)).toBeVisible()
  await expect(secondItem.getByText(/Suggested destination/)).toBeVisible()
  await firstItem.getByRole('checkbox', { name: 'Select for batch processing' }).check()
  await secondItem.getByRole('checkbox', { name: 'Select for batch processing' }).check()
  await page.getByRole('button', { name: 'Process selected' }).click()

  const dialog = page.getByRole('dialog', { name: /Process 2 captures/ })
  await expect(dialog.locator('select').first()).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Process selected' })).toBeFocused()
  await page.getByRole('button', { name: 'Process selected' }).click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Edit details' }).first().click()
  await expect(dialog.getByLabel('Content')).toBeVisible()
  await dialog.getByLabel('Content').first().fill('The edited launch architecture note.')
  await dialog.getByRole('button', { name: 'Confirm batch' }).click()
  await expect(dialog).toBeHidden()
  await expect(inboxItem(page, first)).toHaveCount(0)
  await expect(inboxItem(page, second)).toHaveCount(0)

  const archivedItem = inboxItem(page, archived)
  await archivedItem.getByRole('button', { name: 'Archive' }).click()
  const archiveSection = page.getByRole('region', { name: 'Archived' })
  await expect(archiveSection.getByText(archived, { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Archived' }).getByText(archived, { exact: true })).toBeVisible()

  await page.getByRole('region', { name: 'Archived' }).getByRole('button', { name: 'Restore to Inbox' }).click()
  await expect(inboxItem(page, archived)).toHaveCount(1)
})

test('soft-deleted captures can be restored without losing their wording', async ({
  page,
}) => {
  const thought = 'Delete this temporary launch thought'
  await createWorkspace(page, uniqueEmail('inbox-delete'))
  await capture(page, thought)
  await page.goto('/inbox')

  const item = inboxItem(page, thought)
  await expect(item.getByText(/Suggested destination/)).toBeVisible()
  await item.getByRole('button', { name: 'Delete' }).click()
  await item.getByRole('button', { name: 'Confirm delete' }).click()

  const deleted = page.getByRole('region', { name: 'Recently deleted' })
  await expect(deleted.getByText(thought, { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('region', { name: 'Recently deleted' }).getByRole('button', { name: 'Restore to Inbox' }).click()
  await expect(inboxItem(page, thought)).toHaveCount(1)
  await expect(inboxItem(page, thought).getByText(thought, { exact: true })).toBeVisible()
})

test('a batch shows the attention trade-off for an untouched Project suggestion', async ({
  page,
}) => {
  const thought = 'Plan the batch launch project'
  await createWorkspace(page, uniqueEmail('inbox-batch-tradeoff'))
  await capture(page, thought)
  await page.goto('/inbox')

  const item = inboxItem(page, thought)
  await expect(item.getByText(/Suggested destination/)).toBeVisible()
  await item.getByRole('checkbox', { name: 'Select for batch processing' }).check()
  await page.getByRole('button', { name: 'Process selected' }).click()

  const dialog = page.getByRole('dialog', { name: /Process 1 capture/ })
  await expect(dialog.getByText(/Attention trade-off — 1 activation/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Edit details' }).click()
  await dialog.getByLabel('Why it matters').fill('The batch project has a clear purpose.')
  await dialog.getByLabel('Definition of done').fill('The batch project is complete.')
  await dialog.getByText(/I understand the trade-off/).click()
  await dialog.getByRole('button', { name: 'Confirm batch' }).click()
  await expect(dialog).toBeHidden()
  await expect(inboxItem(page, thought)).toHaveCount(0)
})
