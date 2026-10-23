import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 09 — Resolve an open Question with a durable Decision.
 *
 * Proves the full journey through the real product surface: recording an open
 * Question (US-29), answering it with a durable Decision (US-28) while keeping
 * BOTH records and their relationship, and the immutable Decision history —
 * reversal never rewrites the prior record (M06 §5.3, PROJECT-09).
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

async function promoteToActiveProject(
  page: Page,
  thought: string,
  opts: { purpose: string; definitionOfDone: string; nextAction: string },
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
  await dialog.getByLabel('Why it matters').fill(opts.purpose)
  await dialog.getByLabel('Definition of done').fill(opts.definitionOfDone)
  await dialog.getByLabel('First next action').fill(opts.nextAction)
  await dialog
    .getByRole('radio', { name: /^Active /i })
    .check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function openTab(page: Page, name: string) {
  const tab = page.getByRole('tab', { name })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
}

/**
 * Creates the fixture used by both tests: a workspace, an active Project, and
 * one open Question recorded on the Questions tab.
 */
async function recordOpenQuestion(
  page: Page,
  question: string,
  why: string,
) {
  await openTab(page, 'Questions')
  await page.getByRole('button', { name: 'Record question' }).click()
  const form = page.locator('form').filter({ hasText: 'Why it matters' })
  await form.getByLabel('Question').fill(question)
  await form.getByLabel('Why it matters').fill(why)
  await form.getByRole('button', { name: 'Record question' }).click()
  await expect(page.getByText(question)).toBeVisible()
}

const QUESTION_TEXT = 'Should the Focus screen hide unrelated projects?'
const QUESTION_WHY = 'Focus must protect attention from the whole system.'

const DECISION = {
  statement: 'Focus hides unrelated system content during a session.',
  context: 'The Focus screen was showing the entire system.',
  rationale: 'Attention is the scarce resource in a session.',
  alternatives: 'A side panel that can be expanded on demand.',
  evidence: 'Two prototype sessions without cross-project context.',
  assumptions: 'Users return to other work after the session closes.',
  consequences: 'Today no longer lists other projects while Focus is active.',
  reversalConditions:
    'If the user needs cross-project context mid-session, reopen the case.',
}

const REVERSAL = {
  statement: 'Focus may show other projects on explicit request.',
  context: 'Users reported needing cross-project context mid-session.',
  rationale: 'Hiding everything cost more than showing nothing extra.',
  alternatives: 'Keep hiding everything and rely on notes.',
}

async function fillDecisionForm(page: Page, fields: typeof DECISION) {
  const dialog = page.getByRole('dialog', { name: 'Record Decision' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Decision').fill(fields.statement)
  await dialog.getByLabel('Context').fill(fields.context)
  await dialog.getByLabel('Rationale').fill(fields.rationale)
  await dialog.getByLabel('Alternatives').fill(fields.alternatives)
  await dialog.getByLabel('Evidence').fill(fields.evidence)
  await dialog.getByLabel('Assumptions').fill(fields.assumptions)
  await dialog.getByLabel('Consequences').fill(fields.consequences)
  await dialog
    .getByLabel('Reversal conditions')
    .fill(fields.reversalConditions)
  await dialog.getByRole('button', { name: 'Record Decision' }).click()
  await expect(dialog).toBeHidden()
}

test('an open Question is answered by a Decision that preserves both records, and both survive a reload', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('q2d'))
  await capture(page, 'define the Focus interaction')
  await promoteToActiveProject(page, 'define the Focus interaction', {
    purpose: 'The product needs a decided interaction model.',
    definitionOfDone: 'Every screen and state is specified and reviewed.',
    nextAction: 'Write the first Focus screen spec',
  })

  // ── 1. Record an open Question with why it matters ───────────────────
  await recordOpenQuestion(page, QUESTION_TEXT, QUESTION_WHY)

  // The Question appears as open work — with its reason — never disguised
  // as an executable Task (US-29).
  const openSection = page.getByRole('region', { name: 'Open questions' })
  await expect(openSection.getByText(QUESTION_TEXT)).toBeVisible()
  await expect(openSection.getByText(QUESTION_WHY)).toBeVisible()

  // ── 2. Resolve it as a Decision ──────────────────────────────────────
  await openSection
    .getByRole('button', { name: 'Resolve as Decision' })
    .click()
  await fillDecisionForm(page, DECISION)

  // The Question moved to Answered, still showing its original wording and
  // why — the Question record is preserved, not deleted (M06 §5.3).
  await openTab(page, 'Questions')
  const answeredSection = page.getByRole('region', {
    name: 'Answered questions',
  })
  await expect(answeredSection.getByText(QUESTION_TEXT)).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Open questions' }),
  ).toHaveCount(0)

  // ── 3. The Decision record is complete and linked in history ─────────
  await openTab(page, 'Decisions')
  const history = page.getByRole('region', { name: 'Decision history' })
  await expect(history.getByText(DECISION.statement)).toBeVisible()
  await expect(history.getByText('Recorded')).toBeVisible()
  for (const field of [
    DECISION.context,
    DECISION.rationale,
    DECISION.alternatives,
    DECISION.evidence,
    DECISION.assumptions,
    DECISION.consequences,
    DECISION.reversalConditions,
  ]) {
    await expect(history.getByText(field)).toBeVisible()
  }

  // ── 4. Durable state: both records survive a reload ──────────────────
  await page.reload()
  await openTab(page, 'Questions')
  await expect(
    page.getByRole('region', { name: 'Answered questions' }).getByText(QUESTION_TEXT),
  ).toBeVisible()
  await openTab(page, 'Decisions')
  await expect(
    page.getByRole('region', { name: 'Decision history' }).getByText(DECISION.statement),
  ).toBeVisible()
})

test('reversing a Decision creates a linked record and never rewrites the prior one', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('reversal'))
  await capture(page, 'define the Focus interaction')
  await promoteToActiveProject(page, 'define the Focus interaction', {
    purpose: 'The product needs a decided interaction model.',
    definitionOfDone: 'Every screen and state is specified and reviewed.',
    nextAction: 'Write the first Focus screen spec',
  })

  // Fixture: one open Question answered by one Decision.
  await recordOpenQuestion(page, QUESTION_TEXT, QUESTION_WHY)
  await page
    .getByRole('region', { name: 'Open questions' })
    .getByRole('button', { name: 'Resolve as Decision' })
    .click()
  await fillDecisionForm(page, DECISION)

  // ── 1. Reverse the recorded Decision ─────────────────────────────────
  await openTab(page, 'Decisions')
  await page.getByRole('button', { name: 'Reverse decision' }).click()
  const reverseDialog = page.getByRole('dialog', { name: 'Reverse decision' })
  await expect(reverseDialog).toBeVisible()
  await expect(reverseDialog.getByText(/stays unchanged/)).toBeVisible()
  await reverseDialog.getByLabel('Decision').fill(REVERSAL.statement)
  await reverseDialog.getByLabel('Context').fill(REVERSAL.context)
  await reverseDialog.getByLabel('Rationale').fill(REVERSAL.rationale)
  await reverseDialog
    .getByRole('button', { name: 'Record Decision' })
    .click()
  await expect(reverseDialog).toBeHidden()

  // ── 2. The chain shows BOTH records: the reversal is history ─────────
  await openTab(page, 'Decisions')
  const history = page.getByRole('region', { name: 'Decision history' })

  // The prior Decision is preserved verbatim — never rewritten (PROJECT-09).
  await expect(history.getByText(DECISION.statement)).toBeVisible()
  await expect(history.getByText(DECISION.context)).toBeVisible()
  await expect(history.getByText('Reversed')).toBeVisible()

  // The new Decision is the current, recorded one and is linked back.
  await expect(history.getByText(REVERSAL.statement)).toBeVisible()
  await expect(history.getByText('Recorded — linked')).toBeVisible()

  // ── 3. Durable state: the full history survives a reload ─────────────
  await page.reload()
  await openTab(page, 'Decisions')
  await expect(
    page.getByRole('region', { name: 'Decision history' }).getByText(DECISION.statement),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Decision history' }).getByText(REVERSAL.statement),
  ).toBeVisible()
})
