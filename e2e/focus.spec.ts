import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 04 — Run the first complete Focus continuity loop.
 *
 * Proves the accepted-plan → preparation → Active Focus → Meaningful progress
 * close → Project resume journey through the real product surface, with the
 * Trekie Project fixture, durable state across reloads, and the direct
 * next-session start (RESUME-03).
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

/** Promotes `thought` to an active Project whose next action is executable. */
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

/** Builds a proposal for the single eligible outcome and accepts it. */
async function buildAndAccept(page: Page, thought: string, capacity: string) {
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: new RegExp(`^${capacity} `) }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan' }).click()
}

/** The canonical Trekie fixture (M04 §3.1). */
const FIXTURE = {
  thought: 'finalize Trekie product architecture',
  purpose: 'The product needs one coherent architecture to build on.',
  nextAction: 'define the Focus interaction',
  intendedOutput: 'A decision on the Focus interaction',
  progressSummary: 'meaningful progress',
  remainingIssue: 'scope is unclear',
  closeNextAction: 'specify blocked-session interventions',
  restartSummary: 'reopen the Focus interaction decision',
}

test('the full Focus continuity loop persists and resumes with the fixture', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('focus-loop'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(
    page,
    FIXTURE.thought,
    FIXTURE.purpose,
    FIXTURE.nextAction,
  )
  await openToday(page)
  await buildAndAccept(page, FIXTURE.thought, 'Normal')

  // Today's accepted plan offers Start Focus (TODAY-03).
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')

  // Preparation shows intended output, first action, and the ten-minute
  // option (PREP-01, PREP-04); Begin is unavailable until the output is named.
  await expect(
    page.getByRole('heading', { name: 'Prepare your Focus' }),
  ).toBeVisible()
  await expect(page.getByLabel('First action')).toHaveValue(FIXTURE.nextAction)
  await expect(page.getByRole('radio', { name: '10 min' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start Focus' })).toBeDisabled()

  await page.getByLabel('Intended output').fill(FIXTURE.intendedOutput)
  await page.getByText('10 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Start Focus' }).click()

  // Active Focus: one visual center, ordinary navigation absent (SHELL-05).
  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByText(FIXTURE.nextAction)).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Primary' }),
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

  // An active session survives a reload (FOCUS-06).
  await page.reload()
  await expect(
    page.getByRole('heading', { name: FIXTURE.intendedOutput }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

  // Finish opens completion without recording a result automatically
  // (FOCUS-07, CLOSE-01).
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(
    page.getByRole('heading', { name: 'How did it go?' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save and close' })).toBeDisabled()

  // Meaningful progress close with the fixture fields (CLOSE-02).
  await page.getByText('Meaningful progress', { exact: true }).click()
  await page.getByLabel('Progress summary').fill(FIXTURE.progressSummary)
  await page.getByLabel('Remaining issue').fill(FIXTURE.remainingIssue)
  await page.getByLabel('Next action').fill(FIXTURE.closeNextAction)
  await page.getByLabel('Restart summary').fill(FIXTURE.restartSummary)
  await page.getByRole('button', { name: 'Save and close' }).click()

  // Resume reflects the accepted close without completing the Project
  // (CLOSE-08, RESUME-01).
  await expect(
    page.getByRole('heading', { name: 'Where you left off' }),
  ).toBeVisible()
  await expect(page.getByText(FIXTURE.progressSummary)).toBeVisible()
  await expect(page.getByText(FIXTURE.remainingIssue)).toBeVisible()
  await expect(page.getByText(FIXTURE.closeNextAction)).toBeVisible()

  // The close is durable: a reload still shows the resume state.
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Where you left off' }),
  ).toBeVisible()
  await expect(page.getByText(FIXTURE.closeNextAction)).toBeVisible()

  // Prepare next Focus opens preparation with the recorded next action
  // (RESUME-03), so the next session starts directly.
  await page.getByRole('button', { name: 'Prepare next Focus' }).click()
  await expect(
    page.getByRole('heading', { name: 'Prepare your Focus' }),
  ).toBeVisible()
  await expect(page.getByLabel('First action')).toHaveValue(
    FIXTURE.closeNextAction,
  )
})

test('the Project current state reflects the accepted close without completing it', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('focus-project-state'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(
    page,
    FIXTURE.thought,
    FIXTURE.purpose,
    FIXTURE.nextAction,
  )
  await openToday(page)
  await buildAndAccept(page, FIXTURE.thought, 'Normal')

  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill(FIXTURE.intendedOutput)
  await page.getByText('10 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByText('Meaningful progress', { exact: true }).click()
  await page.getByLabel('Progress summary').fill(FIXTURE.progressSummary)
  await page.getByLabel('Remaining issue').fill(FIXTURE.remainingIssue)
  await page.getByLabel('Next action').fill(FIXTURE.closeNextAction)
  await page.getByLabel('Restart summary').fill(FIXTURE.restartSummary)
  await page.getByRole('button', { name: 'Save and close' }).click()
  await expect(
    page.getByRole('heading', { name: 'Where you left off' }),
  ).toBeVisible()

  // The Project page shows the accepted close and the new next action, and
  // the Project itself is still Active — never completed (checkbox 4).
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Projects/ })
    .click()
  await page.waitForURL('**/projects')
  await page
    .getByRole('link', { name: new RegExp(FIXTURE.thought) })
    .click()
  await page.waitForURL('**/projects/**')

  await expect(
    page.getByRole('heading', { name: 'Last Focus session' }),
  ).toBeVisible()
  await expect(page.getByText(FIXTURE.progressSummary)).toBeVisible()
  await expect(page.getByText(FIXTURE.closeNextAction)).toBeVisible()
  await expect(page.getByText(/^Active/)).toBeVisible()
})
