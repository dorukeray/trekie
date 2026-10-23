import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 03 — Build and accept a realistic Today plan.
 *
 * Proves the capacity declaration → eligible-outcome choice → proposal
 * (proposed, explained, never the plan) → accept → durable accepted plan
 * journey through the real product surface, including reloads, the
 * supersede transition (M06 §5.2), and the honest zero-outcome state.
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

test('a realistic plan is proposed with a reason, accepted, and survives a reload', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const purpose = 'The product needs one coherent architecture to build on.'
  const nextAction = 'define the Focus interaction'

  await createWorkspace(page, uniqueEmail('plan-journey'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, purpose, nextAction)

  await openToday(page)
  await page.getByRole('button', { name: 'Build today' }).click()

  // Declare capacity (M12 §11.2) and choose the one eligible outcome.
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()

  // The proposal is clearly not yet the plan, carries the chosen outcome's
  // current Task, and explains itself in plain language (M12 §11.7).
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await expect(page.getByRole('heading', { name: thought })).toBeVisible()
  await expect(page.getByText(`Current task: ${nextAction}`)).toBeVisible()
  await expect(page.getByText(/keeps at least 25% as buffer/)).toBeVisible()
  await expect(page.getByText(/preserves momentum/)).toBeVisible()
  await expect(page.getByText(/Nothing else was left out/)).toBeVisible()

  // Accepting is the only mutation that turns the proposal into the plan.
  await page.getByRole('button', { name: 'Accept plan' }).click()

  // The accepted plan leads with capacity, Main outcome, and current Task —
  // and the proposal marking is gone.
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: thought })).toBeVisible()
  await expect(page.getByText(purpose)).toBeVisible()
  await expect(page.getByText('Current task')).toBeVisible()
  await expect(page.getByText(nextAction)).toBeVisible()
  await expect(page.getByText('Proposed — not yet your plan')).toHaveCount(0)

  // Durable state: the accepted plan survives a reload.
  await page.reload()
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: thought })).toBeVisible()
  await expect(page.getByText(nextAction)).toBeVisible()
})

test('leaving without acceptance changes nothing — the accepted plan stays', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const purpose = 'The product needs one coherent architecture to build on.'
  const nextAction = 'define the Focus interaction'

  await createWorkspace(page, uniqueEmail('cancel-keeps'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, purpose, nextAction)
  await openToday(page)
  await buildAndAccept(page, thought, 'Normal')

  // Rebuild with a different capacity...
  await page.getByRole('button', { name: 'Change capacity' }).click()
  await page.getByRole('radio', { name: /^Reduced / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()

  // ...then leave without accepting: the accepted plan is untouched and no
  // proposal survives the reload.
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toBeVisible()
  await expect(page.getByText('Proposed — not yet your plan')).toHaveCount(0)

  await page.reload()
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: thought })).toBeVisible()
})

test('accepting a new proposal supersedes the prior accepted plan', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const purpose = 'The product needs one coherent architecture to build on.'
  const nextAction = 'define the Focus interaction'

  await createWorkspace(page, uniqueEmail('supersede'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, purpose, nextAction)
  await openToday(page)
  await buildAndAccept(page, thought, 'Normal')
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toBeVisible()

  // A later acceptance replaces — never silently edits — the prior plan.
  await page.getByRole('button', { name: 'Change capacity' }).click()
  await page.getByRole('radio', { name: /^Reduced / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan' }).click()

  await expect(
    page.getByText(/^Accepted plan · Reduced capacity/),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByText(/^Accepted plan · Reduced capacity/),
  ).toBeVisible()
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toHaveCount(0)
})

test('a pending proposal survives a reload as a proposal and can be discarded', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const purpose = 'The product needs one coherent architecture to build on.'
  const nextAction = 'define the Focus interaction'

  await createWorkspace(page, uniqueEmail('pending-review'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, purpose, nextAction)
  await openToday(page)

  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()

  // A reload must not silently accept anything (PLAN-03): the proposal is
  // still a proposal, reviewable, and the accept decision stays explicit.
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Proposed plan' }),
  ).toBeVisible()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await expect(page.getByText(/keeps at least 25% as buffer/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept plan' })).toBeVisible()

  // Discarding removes the proposal; nothing is accepted.
  await page.getByRole('button', { name: 'Discard' }).click()
  await expect(
    page.getByRole('heading', { name: 'Nothing planned yet' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Nothing planned yet' }),
  ).toBeVisible()
  await expect(page.getByText('Proposed — not yet your plan')).toHaveCount(0)
})

test('build today is honest when no Project has an executable next action', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('no-outcomes'))

  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^High / }).check()

  // With zero eligible outcomes there is nothing to propose, stated plainly
  // (M09 §7.1) — no phantom outcome list, no way to accept nothing.
  await expect(
    page.getByText(/No Project has an executable next action/),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept plan' })).toHaveCount(0)
})
