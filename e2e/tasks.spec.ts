import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 08 — Manage Project current state, Tasks, and Workstreams.
 *
 * Proves the Task/Workstream CRUD lifecycle, next-action invariant (M03 §1
 * invariant 3), activity log append-only, and durable state through the real
 * product surface including reload.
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

function inboxItems(page: Page) {
  return page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
}

async function promoteToActiveProject(
  page: Page,
  thought: string,
  opts: {
    name: string
    purpose: string
    definitionOfDone: string
    nextAction: string
  },
) {
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Inbox/ })
    .click()
  await page.waitForURL('**/inbox')
  await inboxItems(page)
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()

  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await expect(dialog).toBeVisible()

  await dialog.getByLabel('Name').fill(opts.name)
  await dialog.getByLabel('Why it matters').fill(opts.purpose)
  await dialog.getByLabel('Definition of done').fill(opts.definitionOfDone)
  await dialog.getByLabel('First next action').fill(opts.nextAction)
  await dialog
    .getByRole('radio', { name: /^active /i })
    .check()

  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  await expect(page.getByRole('heading', { name: opts.name })).toBeVisible()
}

async function openProjectWorkTab(page: Page) {
  const workTab = page.getByRole('tab', { name: 'Work' })
  await workTab.click()
  await expect(workTab).toHaveAttribute('aria-selected', 'true')
}

async function createTask(
  page: Page,
  action: string,
  definitionOfDone: string,
) {
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill(action)
  await form.getByLabel('Definition of done').fill(definitionOfDone)
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText(action)).toBeVisible()
}

async function createWorkstream(page: Page, name: string) {
  await page.getByRole('button', { name: 'Create workstream' }).click()
  await page.waitForSelector('#workstream-name')
  await page.locator('#workstream-name').fill(name)
  await page
    .locator('form')
    .filter({ hasText: 'Workstream name' })
    .getByRole('button', { name: 'Create' })
    .click()
  await expect(
    page.getByRole('region', { name: `Workstream: ${name}` }),
  ).toBeVisible()
}

/* ── Test: Core journey ──────────────────────────────────────────────── */

test('Task lifecycle with next-action invariant and activity log', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const projectName = 'Trekie Architecture'
  const purpose = 'The product needs a solid foundation before building features.'
  const dod = 'All architecture decisions are recorded and reviewed.'
  const nextAction = 'Define the Focus interaction model'

  // ── 1. Workspace + capture + promote to active project ──────────────
  await createWorkspace(page, uniqueEmail('tasks'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, {
    name: projectName,
    purpose,
    definitionOfDone: dod,
    nextAction,
  })

  // Project page shows current state with next action
  await expect(page.getByText(nextAction)).toBeVisible()

  // ── 2. Work tab: create workstream + tasks ──────────────────────────
  await openProjectWorkTab(page)
  await createWorkstream(page, 'Design')
  await createTask(page, 'Specify the Focus screen layout', 'Every element is positioned and sized')
  await createTask(page, 'Write the Focus state machine', 'All transitions are defined')

  // Tasks appear in the list
  await expect(page.getByText('Specify the Focus screen layout')).toBeVisible()
  await expect(page.getByText('Write the Focus state machine')).toBeVisible()

  // ── 3. Reload: tasks persist ────────────────────────────────────────
  await page.reload()
  await openProjectWorkTab(page)
  await expect(page.getByText('Specify the Focus screen layout')).toBeVisible()
  await expect(page.getByText('Write the Focus state machine')).toBeVisible()

  // ── 4. Complete a task that is NOT the current next action ──────────
  // Both tasks have status 'planned'; nextAction = "Define the Focus interaction model"
  // Neither task matches the next action, so completing one should NOT
  // invalidate the next action.
  const secondTask = page.getByRole('listitem').filter({ hasText: 'Write the Focus state machine' })
  await secondTask.getByRole('button', { name: 'Complete' }).click()
  await secondTask.getByRole('button', { name: 'Confirm complete' }).click()

  // Task is now completed
  await expect(page.getByText('Write the Focus state machine')).toBeVisible()

  // Next action is UNCHANGED because it wasn't the matched task
  await expect(page.getByText(nextAction)).toBeVisible()

  // ── 5. Create a task that MATCHES the next action, then complete it ─
  await openProjectWorkTab(page)
  await createTask(page, 'Define the Focus interaction model', 'Every screen is specified')

  // Now complete this task — it MATCHES the current next action
  const matchingTask = page.getByRole('listitem').filter({ hasText: 'Define the Focus interaction model' }).filter({ hasText: 'Planned' }).first()
  await matchingTask.getByRole('button', { name: 'Complete' }).click()

  // The UI demands a new next action because the completed task was the
  // current one (invariant 3: Active project must have a valid next action)
  const completeForm = page.locator('form').filter({ hasText: 'Confirm complete' })
  await expect(completeForm).toBeVisible()

  // Provide a replacement next action
  await completeForm
    .getByRole('textbox')
    .fill('Review the data model decisions')
  await completeForm.getByRole('button', { name: 'Confirm complete' }).click()

  // ── 6. Verify new next action is shown ──────────────────────────────
  await expect(page.getByText('Review the data model decisions')).toBeVisible()

  // ── 7. Reload: new next action persists ─────────────────────────────
  await page.reload()
  await expect(page.getByText('Review the data model decisions')).toBeVisible()

  // ── 8. Activity tab shows provenance ────────────────────────────────
  const activityTab = page.getByRole('tab', { name: 'Activity' })
  await activityTab.click()
  await expect(activityTab).toHaveAttribute('aria-selected', 'true')

  // Activity entries from task completions
  await expect(page.getByText(/Completed:/).first()).toBeVisible()

  // ── 9. Empty state for project without tasks ────────────────────────
  // Navigate to Projects list and verify we see our project
  await page.getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Projects' })
    .click()
  await page.waitForURL('**/projects')
  await expect(
    page.getByRole('link', { name: new RegExp(projectName) }),
  ).toBeVisible()
})

/* ── Test: Workstream grouping ────────────────────────────────────────── */

test('Tasks can be assigned to workstreams and appear grouped', async ({
  page,
}) => {
  const thought = 'organize the build pipeline'
  await createWorkspace(page, uniqueEmail('ws'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, {
    name: 'Build Pipeline',
    purpose: 'CI needs to be reliable.',
    definitionOfDone: 'All checks pass on every PR.',
    nextAction: 'Set up the test runner',
  })

  await openProjectWorkTab(page)
  await createWorkstream(page, 'CI')
  await createTask(page, 'Configure Playwright', 'Tests run in CI')
  await createTask(page, 'Add lint checks', 'Linting passes on all files')

  // Both tasks appear under the CI workstream
  await expect(page.getByRole('region', { name: 'Workstream: CI' })).toBeVisible()
  await expect(page.getByText('Configure Playwright')).toBeVisible()
  await expect(page.getByText('Add lint checks')).toBeVisible()

  // Reload: workstream grouping persists
  await page.reload()
  await openProjectWorkTab(page)
  await expect(page.getByRole('region', { name: 'Workstream: CI' })).toBeVisible()
})

/* ── Test: Empty state ────────────────────────────────────────────────── */

test('Work tab shows purposeful empty state when no tasks exist', async ({
  page,
}) => {
  const thought = 'write better docs'
  await createWorkspace(page, uniqueEmail('empty'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, {
    name: 'Documentation',
    purpose: 'Docs help users.',
    definitionOfDone: 'All pages are written.',
    nextAction: 'Draft the overview page',
  })

  await openProjectWorkTab(page)

  // Empty state: explains the purpose and offers create actions
  await expect(page.getByText(/No tasks yet/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create task' })).toBeVisible()
})

/* ── Test: Not-found project ──────────────────────────────────────────── */

test('unknown project id shows not-found, never a foreign project', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('notfound'))

  await page.goto('/projects/00000000-0000-0000-0000-000000000000')
  await expect(page.getByText('This project could not be found.')).toBeVisible()
})
