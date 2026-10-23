import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 10 — Manage a Dependency from blocked to resolved.
 *
 * Proves the full journey through the real product surface: recording a
 * Dependency (US-18) that honestly marks affected Tasks Blocked or Waiting
 * while keeping alternative work visible (US-30), resolving it into unblock
 * proposals that are decided explicitly — never silently (PROJECT-10) — and
 * cancelling/reopening that preserves history and relationships (M06 §5.2).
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

async function openTab(page: Page, name: string) {
  const tab = page.getByRole('tab', { name })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
}

async function createTask(page: Page, action: string, definitionOfDone: string) {
  await openTab(page, 'Work')
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill(action)
  await form.getByLabel('Definition of done').fill(definitionOfDone)
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText(action)).toBeVisible()
}

const DEPENDENCY = {
  whatIsRequired: 'Approval from the design lead',
  ownerOrSource: 'Ana (design lead)',
  followUp: 'Check in Thursday',
  alternativeWork: 'Draft the landing page copy',
}

const TASK_ACTION = 'Ship the landing page'

async function recordDependency(
  page: Page,
  opts: {
    whatIsRequired: string
    ownerOrSource?: string
    followUp?: string
    alternativeWork?: string
    affectedStatus: 'Blocked' | 'Waiting'
    affectedTask: string
  },
) {
  await openTab(page, 'Dependencies')
  await page.getByRole('button', { name: 'Record dependency' }).click()
  const form = page.locator('form').filter({ hasText: 'What is required' })
  await form.getByLabel('What is required').fill(opts.whatIsRequired)
  if (opts.ownerOrSource) {
    await form.getByLabel('Owner or source (optional)').fill(opts.ownerOrSource)
  }
  if (opts.followUp) {
    await form.getByLabel('Follow-up (optional)').fill(opts.followUp)
  }
  if (opts.alternativeWork) {
    await form.getByLabel('Alternative work (optional)').fill(opts.alternativeWork)
  }
  await form.getByRole('radio', { name: opts.affectedStatus }).check()
  await form.getByRole('checkbox', { name: opts.affectedTask }).check()
  await form.getByRole('button', { name: 'Save dependency' }).click()
  await expect(page.getByText(opts.whatIsRequired)).toBeVisible()
}

test('a Dependency marks affected work honestly, proposes unblocking on resolve, and acceptance persists', async ({
  page,
}) => {
  const thought = 'finalize Trekie product architecture'
  const projectName = 'Trekie Architecture'
  await createWorkspace(page, uniqueEmail('dep'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, {
    name: projectName,
    purpose: 'The product needs a solid foundation.',
    definitionOfDone: 'All architecture decisions are recorded and reviewed.',
    nextAction: 'Define the Focus interaction model',
  })

  // ── 1. Create a Task that will be affected by the Dependency ─────────
  await createTask(page, TASK_ACTION, 'The landing page is live and reviewed')

  // ── 2. Record an Open Dependency with all its fields ─────────────────
  await recordDependency(page, {
    whatIsRequired: DEPENDENCY.whatIsRequired,
    ownerOrSource: DEPENDENCY.ownerOrSource,
    followUp: DEPENDENCY.followUp,
    alternativeWork: DEPENDENCY.alternativeWork,
    affectedStatus: 'Waiting',
    affectedTask: TASK_ACTION,
  })

  // The Dependency card shows the required item, owner/source, follow-up,
  // affected work, and the alternative work (US-18, US-30).
  const card = page.getByRole('region', { name: 'Dependency' })
  await expect(card.getByText(DEPENDENCY.whatIsRequired)).toBeVisible()
  await expect(card.getByText(DEPENDENCY.ownerOrSource)).toBeVisible()
  await expect(card.getByText(DEPENDENCY.followUp)).toBeVisible()
  await expect(card.getByText(DEPENDENCY.alternativeWork)).toBeVisible()
  await expect(card.getByText(TASK_ACTION)).toBeVisible()
  await expect(card.getByText('Open')).toBeVisible()

  // ── 3. The affected Task is honestly marked Waiting ──────────────────
  await openTab(page, 'Work')
  const taskItem = page.getByRole('listitem').filter({ hasText: TASK_ACTION })
  await expect(taskItem.getByText('Waiting')).toBeVisible()

  // ── 4. Durable state: the Dependency and the honest status survive ───
  await page.reload()
  await openTab(page, 'Dependencies')
  await expect(page.getByText(DEPENDENCY.whatIsRequired)).toBeVisible()
  await openTab(page, 'Work')
  await expect(
    page.getByRole('listitem').filter({ hasText: TASK_ACTION }).getByText('Waiting'),
  ).toBeVisible()

  // ── 5. Resolve: the Dependency proposes unblocking, never silently ───
  await openTab(page, 'Dependencies')
  await page.getByRole('button', { name: 'Mark resolved' }).click()

  // The Dependency is Resolved and a proposal awaits an explicit decision.
  const resolvedCard = page.getByRole('region', { name: 'Dependency' })
  await expect(resolvedCard.getByText('Resolved')).toBeVisible()
  await expect(
    resolvedCard.getByText('Unblock proposals awaiting your decision'),
  ).toBeVisible()

  // PROJECT-10: the Task is NOT changed silently — it stays Waiting.
  await openTab(page, 'Work')
  await expect(
    page.getByRole('listitem').filter({ hasText: TASK_ACTION }).getByText('Waiting'),
  ).toBeVisible()

  // ── 6. Accept the proposal: the Task moves to Ready ──────────────────
  await openTab(page, 'Dependencies')
  await page.getByRole('button', { name: 'Accept unblock' }).click()
  await openTab(page, 'Work')
  await expect(
    page.getByRole('listitem').filter({ hasText: TASK_ACTION }).getByText('Ready'),
  ).toBeVisible()

  // ── 7. Durable state: the resolution and the unblocked Task survive ──
  await page.reload()
  await openTab(page, 'Dependencies')
  const reloadedCard = page.getByRole('region', { name: 'Dependency' })
  await expect(reloadedCard.getByText(DEPENDENCY.whatIsRequired)).toBeVisible()
  await expect(reloadedCard.getByText('Resolved', { exact: true })).toBeVisible()
  await openTab(page, 'Work')
  await expect(
    page.getByRole('listitem').filter({ hasText: TASK_ACTION }).getByText('Ready'),
  ).toBeVisible()
})

test('cancelling and reopening a Dependency preserves history and relationships', async ({
  page,
}) => {
  const thought = 'organize the build pipeline'
  await createWorkspace(page, uniqueEmail('depcancel'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, {
    name: 'Build Pipeline',
    purpose: 'CI needs to be reliable.',
    definitionOfDone: 'All checks pass on every PR.',
    nextAction: 'Set up the test runner',
  })

  await createTask(page, 'Configure Playwright', 'Tests run in CI')

  // ── 1. Record a Dependency that blocks the Task ──────────────────────
  await recordDependency(page, {
    whatIsRequired: 'Access to the CI secrets vault',
    affectedStatus: 'Blocked',
    affectedTask: 'Configure Playwright',
  })

  // ── 2. Cancel it: the record and the affected relationship survive ───
  await page.getByRole('button', { name: 'Cancel dependency' }).click()
  const card = page.getByRole('region', { name: 'Dependency' })
  await expect(card.getByText('Cancelled')).toBeVisible()
  await expect(card.getByText('Configure Playwright')).toBeVisible()

  // ── 3. Reopen it: the relationship is preserved and the Task is
  //    honestly re-marked Blocked ───────────────────────────────────────
  await page.getByRole('button', { name: 'Reopen dependency' }).click()
  await expect(card.getByText('Open')).toBeVisible()
  await openTab(page, 'Work')
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Configure Playwright' }).getByText('Blocked'),
  ).toBeVisible()

  // ── 4. Durable state: cancel + reopen history survives a reload ──────
  await page.reload()
  await openTab(page, 'Dependencies')
  const reloadedCard = page.getByRole('region', { name: 'Dependency' })
  await expect(reloadedCard.getByText('Access to the CI secrets vault')).toBeVisible()
  await expect(reloadedCard.getByText('Open', { exact: true })).toBeVisible()
  await openTab(page, 'Work')
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Configure Playwright' }).getByText('Blocked'),
  ).toBeVisible()
})
