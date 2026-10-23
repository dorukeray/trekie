import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 02 — Turn a Capture into an active Project.
 *
 * Proves the Capture → Project conversion, provenance of the unchanged
 * original, activation, and the next-action invariant (M06 §5.4) through the
 * real product surface, including a reload.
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

/** Scoped to the Inbox list so shell navigation items are never counted. */
function inboxItems(page: Page) {
  return page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
}

async function capture(page: Page, text: string) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

function promoteDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Turn into Project' })
}

/**
 * Opens promotion for the capture containing `thought` and fills the missing
 * boundary information. Status defaults to Planned; pass overrides to change.
 */
async function fillPromotion(
  page: Page,
  thought: string,
  overrides: {
    name?: string
    purpose?: string
    definitionOfDone?: string
    nextAction?: string
    status?: 'planned' | 'active' | 'blocked' | 'waiting' | 'paused'
    unresolved?: boolean
    statusReason?: string
  } = {},
) {
  // SPA navigation (not page.goto): the click handler must be attached before
  // we click, exactly as in the capture spec's persistence test.
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Inbox/ })
    .click()
  await page.waitForURL('**/inbox')
  await inboxItems(page)
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()

  const dialog = promoteDialog(page)
  await expect(dialog).toBeVisible()

  if (overrides.name !== undefined) {
    await dialog.getByLabel('Name').fill(overrides.name)
  }
  if (overrides.purpose !== undefined) {
    await dialog.getByLabel('Why it matters').fill(overrides.purpose)
  }
  if (overrides.definitionOfDone !== undefined) {
    await dialog.getByLabel('Definition of done').fill(overrides.definitionOfDone)
  }
  if (overrides.nextAction !== undefined) {
    await dialog.getByLabel('First next action').fill(overrides.nextAction)
  }
  if (overrides.status !== undefined) {
    await dialog
      .getByRole('radio', { name: new RegExp(`^${overrides.status} `, 'i') })
      .check()
  }
  if (overrides.unresolved === true) {
    await dialog.getByRole('checkbox', { name: /unresolved/ }).check()
  }
  if (overrides.statusReason !== undefined) {
    await dialog.getByLabel('What is blocking it?').fill(overrides.statusReason)
  }
  return dialog
}

test('a Capture becomes a Project with its original wording preserved, and survives a reload', async ({
  page,
}) => {
  const thought = 'define the Focus interaction'
  const purpose = 'The product needs a decided interaction model.'
  const definitionOfDone = 'Every screen and state is specified and reviewed.'
  const nextAction = 'Write the first Focus screen spec'

  await createWorkspace(page, uniqueEmail('promote'))
  await capture(page, thought)

  // The dialog presents the original Capture verbatim and never edits it.
  // (The Desired result field is prefilled with the same text, so scope the
  // check to the paragraph that renders the untouched original.)
  const dialog = await fillPromotion(page, thought, {
    purpose,
    definitionOfDone,
    nextAction,
    status: 'active',
  })
  await expect(
    dialog.getByRole('paragraph').filter({ hasText: thought }),
  ).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Create Project' }).click()

  // The resulting Project opens on its current-state view (M05 §4.12).
  await page.waitForURL('**/projects/**')
  await expect(
    page.getByRole('heading', { name: thought }),
  ).toBeVisible()
  await expect(page.getByText(purpose)).toBeVisible()
  await expect(page.getByText(definitionOfDone)).toBeVisible()
  await expect(page.getByText(nextAction)).toBeVisible()
  await expect(page.getByText('Active')).toBeVisible()

  // Provenance: the original Capture remains, unchanged, linked to the Project.
  const provenance = page.getByRole('region', { name: 'From your Inbox' })
  await expect(provenance.getByText(thought)).toBeVisible()
  await expect(provenance.getByText(/kept exactly as written/)).toBeVisible()

  // Durable state: the current-state view survives a reload.
  await page.reload()
  await expect(
    page.getByRole('heading', { name: thought }),
  ).toBeVisible()
  await expect(page.getByText(nextAction)).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'From your Inbox' }).getByText(thought),
  ).toBeVisible()
})

test('the routed Capture leaves the Inbox and the Projects list shows the new Project', async ({
  page,
}) => {
  const thought = 'finalize the Trekie architecture'
  await createWorkspace(page, uniqueEmail('routed'))
  await capture(page, thought)

  const dialog = await fillPromotion(page, thought, {
    purpose: 'The architecture must survive a year of tickets.',
    definitionOfDone: 'Every module has a named owner.',
    nextAction: 'Draft the module boundaries',
  })
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')

  // The Capture is routed, not duplicated: the Inbox no longer holds it.
  await page.goto('/inbox')
  await expect(inboxItems(page).filter({ hasText: thought })).toHaveCount(0)

  // The Projects list shows the new Project with its status.
  await page.getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Projects' })
    .click()
  await page.waitForURL('**/projects')
  await expect(
    page.getByRole('link', { name: new RegExp(thought) }),
  ).toBeVisible()
  await expect(page.getByText('Planned')).toBeVisible()
})

test('an Active Project without a next action is refused with an honest alternative', async ({
  page,
}) => {
  const thought = 'scope is unclear'
  await createWorkspace(page, uniqueEmail('invariant'))
  await capture(page, thought)

  const dialog = await fillPromotion(page, thought, {
    purpose: 'A decision about blocked-session interventions is needed.',
    definitionOfDone: 'The intervention options are named.',
    status: 'active',
  })

  // Active without a next action: refused, with the reason stated (M06 §5.4).
  await expect(dialog.getByRole('alert')).toContainText(
    /valid, unblocked next action/,
  )
  await expect(
    dialog.getByRole('button', { name: 'Create Project' }),
  ).toBeDisabled()

  // The offered alternatives remain honest, non-executable statuses.
  for (const status of ['Blocked', 'Waiting', 'Paused']) {
    await expect(
      dialog.getByRole('radio', { name: new RegExp(`^${status} `) }),
    ).toBeEnabled()
  }

  // Declaring the blocker as unresolved keeps Active refused even with an
  // action, because the next action is not genuinely unblocked.
  await dialog.getByLabel('First next action').fill('Ask the coordinator')
  await dialog.getByRole('checkbox', { name: /unresolved/ }).check()
  await expect(dialog.getByRole('alert')).toContainText(
    /valid, unblocked next action/,
  )
  await expect(
    dialog.getByRole('button', { name: 'Create Project' }),
  ).toBeDisabled()

  // Choosing Blocked instead completes the conversion honestly.
  await dialog.getByRole('radio', { name: /^Blocked / }).check()
  await dialog.getByLabel('What is blocking it?').fill('Needs clarification')
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  await expect(page.getByText('Blocked — Needs clarification')).toBeVisible()
})

test('an unknown Project id shows a not-found state, never a foreign Project', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('missing'))

  await page.goto('/projects/00000000-0000-0000-0000-000000000000')
  await expect(page.getByText('This project could not be found.')).toBeVisible()
})
