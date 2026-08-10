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

async function reachImport(page: Page, label: string) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail(label))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByLabel('The result you want').fill('Prepare the imported work review')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Definition of done').fill('The imported work is reviewed and routed.')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Why this work matters now').fill('Keep existing work honest and recoverable.')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Bring in existing work, if useful' })).toBeVisible()
}

async function continueToInbox(page: Page) {
  await page.getByRole('button', { name: 'Continue safely to first plan' }).click()
  await page.getByRole('button', { name: 'Build my first plan' }).click()
  await page.getByRole('button', { name: 'Accept plan and prepare Focus' }).click()
  await page.waitForURL('**/focus')
  await page.goto('/inbox')
}

test('imports existing Notes into Inbox, then preserves integrity through explicit routing', async ({
  page,
}) => {
  await reachImport(page, 'onboarding-import-success')
  const content = 'Quoted launch evidence\n\nMy interpretation'
  await page.getByLabel('Choose a supported import file').setInputFiles({
    name: 'existing-notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        items: [
          {
            kind: 'note',
            title: 'Imported launch evidence',
            content,
            receivedAt: '2026-08-01T09:30:00.000Z',
            blocks: [
              {
                text: 'Quoted launch evidence',
                integrity: 'direct_quotation',
                source: { reference: 'https://example.com/launch', locator: 'p. 4' },
              },
              { text: 'My interpretation', integrity: 'user_interpretation' },
            ],
          },
        ],
      }),
    ),
  })
  await page.getByRole('button', { name: 'Import and keep in Inbox' }).click()
  await expect(page.getByRole('status')).toContainText('1 of 1 rows entered Inbox')
  await continueToInbox(page)

  const item = page.getByRole('listitem').filter({ hasText: content })
  await expect(item).toContainText('Imported from existing-notes.json')
  await expect(item).toContainText('Original timestamp: 1 Aug')
  await item.getByRole('button', { name: 'Use suggestion' }).click()
  await item.getByRole('button', { name: 'Confirm' }).click()
  await expect(item).toBeHidden()

  await page.goto('/notes')
  const note = page.getByRole('listitem').filter({ hasText: 'Imported launch evidence' })
  await expect(note).toContainText('Direct quotation')
  await expect(note).toContainText('User interpretation')
  await expect(note).toContainText('1 source record')
})

test('partial import preserves failed rows and allows safe continuation', async ({ page }) => {
  await reachImport(page, 'onboarding-import-partial')
  await page.getByLabel('Choose a supported import file').setInputFiles({
    name: 'mixed-work.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        items: [
          { kind: 'task', content: 'Review the old launch checklist' },
          { kind: 'note', content: '' },
        ],
      }),
    ),
  })
  await page.getByRole('button', { name: 'Import and keep in Inbox' }).click()
  await expect(page.getByRole('status')).toContainText('1 of 2 rows entered Inbox')
  await expect(page.getByRole('status')).toContainText('Row 2')
  await expect(page.getByRole('status')).toContainText('Each imported row needs original content.')

  await page.getByRole('button', { name: 'Continue safely to first plan' }).click()
  await expect(page.getByRole('heading', { name: 'Your first Today plan' })).toBeVisible()
  await page.getByRole('button', { name: 'Build my first plan' }).click()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
})
