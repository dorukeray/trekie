import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return (
      !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
    )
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

async function promoteToActiveProject(
  page: Page,
  thought: string,
  purpose: string,
  nextAction: string,
) {
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Inbox/ })
    .click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()

  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Why it matters').fill(purpose)
  await dialog.getByLabel('Definition of done').fill(purpose)
  await dialog.getByLabel('First next action').fill(nextAction)
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function openToday(page: Page) {
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Today/ })
    .click()
  await page.waitForURL('**/today')
}

test('manual calendar constraints and routines produce an honest movable plan', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const purpose = 'The product needs one coherent architecture to build on.'
  const nextAction = 'define the Focus interaction'

  await createWorkspace(page, uniqueEmail('calendar-constraints'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, purpose, nextAction)
  await openToday(page)

  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByLabel('Add calendar constraints and routines').check()

  await page.getByLabel('Current task minutes').fill('300')
  await page.getByLabel('Fixed event title').fill('Investor call')
  await page.getByLabel('Fixed event source').fill('Manual Google Calendar import')
  await page.getByLabel('Sync state').selectOption('conflict')
  await page.getByLabel('Routine title').fill('Morning planning routine')
  await page.getByLabel('Routine desired minutes').fill('60')
  await page.getByLabel('Routine minimum minutes').fill('15')
  await page
    .getByLabel('Routine minimum version')
    .fill('Review today and choose first action')
  await page.getByLabel('Protected work title').fill('Review launch contract')
  await page.getByLabel('Protected work minutes').fill('30')
  await page.getByLabel('Optional work title').fill('Tidy backlog labels')
  await page.getByLabel('Optional work minutes').fill('45')
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()

  await expect(page.getByRole('alert')).toContainText('Approve overcommitment')
  await expect(page.getByText('Proposed — not yet your plan')).toHaveCount(0)

  await page.getByLabel('Current task minutes').fill('220')
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  const sequence = page.getByLabel('Day sequence')
  await expect(
    sequence.getByText('265 of 273 schedulable minutes used'),
  ).toBeVisible()
  await expect(sequence.getByText('Fixed event', { exact: true })).toBeVisible()
  await expect(sequence.getByText('Flexible work', { exact: true })).toBeVisible()
  await expect(sequence.getByText('Protected work', { exact: true })).toBeVisible()
  await expect(sequence.getByText('Routine', { exact: true })).toBeVisible()
  await expect(sequence.getByText('Buffer', { exact: true }).first()).toBeVisible()
  await expect(sequence.getByText('Optional work', { exact: true })).toBeVisible()
  await expect(sequence.getByText('Minimum version', { exact: true })).toBeVisible()
  await expect(
    sequence.getByText('Minimum version: Review today and choose first action.'),
  ).toBeVisible()
  await expect(sequence.getByText('Dropped', { exact: true })).toBeVisible()
  await expect(
    sequence.getByText(/Source: Manual Google Calendar import/),
  ).toBeVisible()
  await expect(sequence.getByText(/State: conflict/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keep fixed event' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
  await expect(page.getByText('Fixed commitments cannot be moved by Trekie')).toBeVisible()

  await page.getByRole('button', { name: 'Move flexible work later' }).click()
  await expect(page.getByText('Moved by user')).toBeVisible()

  await page.getByRole('button', { name: 'Keep fixed event' }).click()
  await expect(page.getByText('Conflict reviewed: Keep fixed event')).toBeVisible()

  await page.reload()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
  await expect(page.getByText('Moved by user')).toBeVisible()
  await expect(page.getByText('Conflict reviewed: Keep fixed event')).toBeVisible()
  await page.screenshot({
    path: '.scratch/ticket-17-calendar-desktop.png',
    fullPage: true,
  })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
  await expect(page.getByLabel('Day sequence')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.screenshot({
    path: '.scratch/ticket-17-calendar-mobile.png',
    fullPage: false,
  })
})
