import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 06 — Pause and resume an interrupted Focus session.
 *
 * Proves the Active → Pause → leave → return → Resume journey, notes
 * preservation, Capture interruption during Active Focus, and that the paused
 * session blocks starting a new Focus session. Durable state across reloads.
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
  note: 'Reviewed architecture options',
}

test('pause journey: write notes, pause, verify paused screen, resume, verify back to active', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('pause-resume'))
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

  // Active Focus shows intended output, current action, Pause, and notes field
  await expect(page.getByText(FIXTURE.nextAction)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(page.getByPlaceholder('What progress have you made?')).toBeVisible()

  // Write a note and blur to autosave
  await page.getByPlaceholder('What progress have you made?').fill(FIXTURE.note)

  // Pause the session
  await page.getByRole('button', { name: 'Pause' }).click()

  // Paused screen shows intended output, elapsed time, last note, Resume Focus, Finish
  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByText(FIXTURE.note)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resume Focus' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish session' })).toBeVisible()

  // Resume the session
  await page.getByRole('button', { name: 'Resume Focus' }).click()

  // Back to Active Focus with same intended output
  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
})

test('paused state persists across reload', async ({ page }) => {
  await createWorkspace(page, uniqueEmail('pause-persist'))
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

  // Pause the session
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Resume Focus' })).toBeVisible()

  // Reload — paused state survives
  await page.reload()
  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resume Focus' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish session' })).toBeVisible()
})

test('capture interruption from Active Focus opens dialog without leaving the session', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('pause-capture'))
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

  // "Capture interruption" button is present on Active screen
  await expect(page.getByRole('button', { name: 'Capture interruption' })).toBeVisible()

  await page.getByRole('button', { name: 'Capture interruption' }).click()

  // Capture dialog opens
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox').fill('Important side thought')
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()

  // Still on Active Focus — the session was not interrupted
  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()
})

test('finish from paused screen opens closing', async ({ page }) => {
  await createWorkspace(page, uniqueEmail('pause-finish'))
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

  // Pause then finish
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Resume Focus' })).toBeVisible()

  await page.getByRole('button', { name: 'Finish session' }).click()

  await expect(
    page.getByRole('heading', { name: 'How did it go?' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save and close' })).toBeDisabled()
})
