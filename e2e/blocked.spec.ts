import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 05 — Recover a Blocked Focus session.
 *
 * Proves the Active → Blocked → diagnosis → intervention → Active (revised)
 * journey and the "End session as blocked" path through the real product
 * surface with the Trekie fixture and durable state across reloads.
 */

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

async function buildAndAccept(page: Page, thought: string, capacity: string) {
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: new RegExp(`^${capacity} `) }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan' }).click()
}

async function startFocusSession(page: Page, intendedOutput: string) {
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill(intendedOutput)
  await page.getByText('10 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(
    page.getByRole('heading', { name: intendedOutput }),
  ).toBeVisible()
}

const FIXTURE = {
  thought: 'finalize Trekie product architecture',
  purpose: 'The product needs one coherent architecture to build on.',
  nextAction: 'define the Focus interaction',
  intendedOutput: 'A decision on the Focus interaction',
  blockerDescription: 'scope is unclear',
  intervention: 'define the unresolved scope decision',
  revisedAction: 'specify blocked-session interventions',
}

test('blocked journey: report blocker, classify, use intervention, resume active', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('blocked-intervention'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(
    page,
    FIXTURE.thought,
    FIXTURE.purpose,
    FIXTURE.nextAction,
  )
  await openToday(page)
  await buildAndAccept(page, FIXTURE.thought, 'Normal')
  await startFocusSession(page, FIXTURE.intendedOutput)

  await page.getByRole('button', { name: "I'm blocked" }).click()

  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(
    page.getByText('Unclear scope', { exact: true }),
  ).toBeVisible()

  await page.getByText('Unclear scope', { exact: true }).click()
  await page.getByRole('button', { name: 'Classify blocker' }).click()

  await expect(page.getByText('Recommended intervention')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use this intervention' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'End session as blocked' })).toBeVisible()

  await page.getByRole('button', { name: 'Use this intervention' }).click()

  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()
})

test('blocked journey: end session as blocked opens closing with result preselected', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('blocked-end'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(
    page,
    FIXTURE.thought,
    FIXTURE.purpose,
    FIXTURE.nextAction,
  )
  await openToday(page)
  await buildAndAccept(page, FIXTURE.thought, 'Normal')
  await startFocusSession(page, FIXTURE.intendedOutput)

  await page.getByRole('button', { name: "I'm blocked" }).click()

  await page.getByText('Unclear scope', { exact: true }).click()
  await page.getByRole('button', { name: 'Classify blocker' }).click()

  await expect(page.getByText('Recommended intervention')).toBeVisible()
  await page.getByRole('button', { name: 'End session as blocked' }).click()

  await expect(
    page.getByRole('heading', { name: 'How did it go?' }),
  ).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Blocked' })).toBeChecked()
})

test('blocked session state persists across reload', async ({ page }) => {
  await createWorkspace(page, uniqueEmail('blocked-persist'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(
    page,
    FIXTURE.thought,
    FIXTURE.purpose,
    FIXTURE.nextAction,
  )
  await openToday(page)
  await buildAndAccept(page, FIXTURE.thought, 'Normal')
  await startFocusSession(page, FIXTURE.intendedOutput)

  await page.getByRole('button', { name: "I'm blocked" }).click()
  await page.getByText('Unclear scope', { exact: true }).click()
  await page.getByRole('button', { name: 'Classify blocker' }).click()
  await expect(page.getByText('Recommended intervention')).toBeVisible()

  await page.reload()

  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByText('Recommended intervention')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use this intervention' })).toBeVisible()
})
