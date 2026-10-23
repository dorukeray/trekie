import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 13 — Process the Inbox with governed classification.
 *
 * Proves the full journey through the real product surface: separate, editable
 * AI suggestions that never touch the original Capture (INBOX-01), accept and
 * override of a suggested destination (US-35), individual and batch processing
 * that apply only explicitly confirmed destinations with provenance (US-34,
 * US-37), promotion into active work showing the attention trade-off against
 * the ACCEPTED Today plan before activation with reject = no activation
 * (US-36, INBOX-03), archive that stays retrievable, and delete that is
 * recoverable — with neither creating a commitment (INBOX-04, INBOX-05).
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

/** Promotes `thought` to an active Project whose next action is executable. */
async function promoteToActiveProject(
  page: Page,
  thought: string,
  nextAction: string,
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
  await dialog.getByLabel('Why it matters').fill('The product needs one decided interaction model.')
  await dialog.getByLabel('Definition of done').fill('Every screen and state is specified and reviewed.')
  await dialog.getByLabel('First next action').fill(nextAction)
  await dialog.getByRole('radio', { name: /^Active /i }).check()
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
async function buildAndAccept(page: Page, thought: string) {
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(
    page.getByText(/^Accepted plan · Normal capacity/),
  ).toBeVisible()
}

async function openInbox(page: Page) {
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Inbox/ })
    .click()
  await page.waitForURL('**/inbox')
}

async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click()
  await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true')
}

/** Waits until the capture carries its separate, visible suggestion card. */
async function expectSuggestion(page: Page, thought: string, label: string) {
  const item = inboxItems(page).filter({ hasText: thought })
  await expect(item.getByText('Suggested destination')).toBeVisible({
    timeout: 15_000,
  })
  await expect(
    item.getByText(new RegExp(`${label} — Turn this capture into a ${label}`)),
  ).toBeVisible()
  await expect(item.getByText(/Suggested destination/)).toHaveCount(1)
}

const PROJECT_THOUGHT = 'define the Focus interaction'
const NEXT_ACTION = 'Write the first Focus screen spec'

const QUESTION_TEXT = 'Should the Focus screen hide unrelated projects?'
const QUESTION_OVERRIDE =
  'Should the Focus screen hide unrelated projects during a session?'
const TASK_TEXT = 'Write the Focus interaction spec'
const NOTE_TEXT = 'Notes on the Trekie architecture'
const MULTILINE_TEXT = 'scope is unclear\nask about the blocked-session intervention'
const ARCHIVE_TEXT = 'keep this thought archived for later'
const DELETE_TEXT = 'delete this thought eventually'

test('governed Inbox processing: suggestion, override, promotion approval, batch, archive, and recoverable delete', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('inbox-gov'))

  // Fixture: an active Project and an ACCEPTED Today plan — the reference
  // the promotion trade-off must be judged against (M12 §11.5).
  await capture(page, PROJECT_THOUGHT)
  await promoteToActiveProject(page, PROJECT_THOUGHT, NEXT_ACTION)
  await openToday(page)
  await buildAndAccept(page, PROJECT_THOUGHT)

  // The six unprocessed captures that will go through governed processing.
  await capture(page, QUESTION_TEXT)
  await capture(page, TASK_TEXT)
  await capture(page, NOTE_TEXT)
  await capture(page, MULTILINE_TEXT)
  await capture(page, ARCHIVE_TEXT)
  await capture(page, DELETE_TEXT)

  await openInbox(page)

  // ── 1. The original Capture is untouched; suggestions are separate ─────
  // CAPTURE-02/INBOX-01: content persists verbatim — including line breaks.
  await expect(
    inboxItems(page).filter({ hasText: MULTILINE_TEXT }).getByText('scope is unclear'),
  ).toBeVisible()
  await expect(
    inboxItems(page)
      .filter({ hasText: MULTILINE_TEXT })
      .getByText('ask about the blocked-session intervention'),
  ).toBeVisible()

  // US-35: Trekie suggests a destination per capture, visibly separate.
  await expectSuggestion(page, QUESTION_TEXT, 'Question')
  await expectSuggestion(page, TASK_TEXT, 'Task')
  await expectSuggestion(page, NOTE_TEXT, 'Note')

  // ── 2. Override: the user edits the suggestion before accepting ────────
  const questionItem = inboxItems(page).filter({ hasText: QUESTION_TEXT })
  await questionItem.getByRole('button', { name: 'Edit suggestion' }).click()
  await questionItem.getByLabel('Question').fill(QUESTION_OVERRIDE)
  await questionItem.getByLabel('Why it matters').fill('Focus must protect attention during a session.')
  await questionItem.getByLabel('Project').selectOption({ label: PROJECT_THOUGHT })
  await questionItem.getByRole('button', { name: 'Save suggestion' }).click()

  // The suggestion stays separate and editable — the capture text never
  // changed (the original wording is still shown verbatim in the Inbox).
  await expectSuggestion(page, QUESTION_TEXT, 'Question')
  await expect(
    inboxItems(page).filter({ hasText: QUESTION_TEXT }).getByText(QUESTION_TEXT),
  ).toBeVisible()

  // Use the edited suggestion: the confirm form carries the user's version.
  await inboxItems(page)
    .filter({ hasText: QUESTION_TEXT })
    .getByRole('button', { name: 'Use suggestion' })
    .click()
  await expect(
    inboxItems(page)
      .filter({ hasText: QUESTION_TEXT })
      .getByLabel('Question'),
  ).toHaveValue(QUESTION_OVERRIDE)
  await inboxItems(page)
    .filter({ hasText: QUESTION_TEXT })
    .getByRole('button', { name: 'Confirm' })
    .click()

  // The confirmed destination applied with provenance: the Question appears
  // on the Project's Questions tab with the user's confirmed wording.
  await expect(
    inboxItems(page).filter({ hasText: QUESTION_TEXT }),
  ).toHaveCount(0)
  await page.goto('/projects')
  await page.getByRole('link', { name: new RegExp(`^${PROJECT_THOUGHT}`) }).click()
  await openTab(page, 'Questions')
  await expect(page.getByRole('region', { name: 'Open questions' }).getByText(QUESTION_OVERRIDE)).toBeVisible()
  await expect(page.getByText(QUESTION_TEXT)).toHaveCount(0)

  // ── 3. Promotion: the trade-off against the accepted plan gates activation ─
  await openInbox(page)
  const taskItem = inboxItems(page).filter({ hasText: TASK_TEXT })
  await taskItem.getByRole('button', { name: 'Use suggestion' }).click()
  await taskItem.getByLabel('Definition of done').fill('Every screen and state is specified.')
  await taskItem.getByLabel('Project').selectOption({ label: PROJECT_THOUGHT })
  await taskItem.getByRole('button', { name: 'Confirm' }).click()

  // INBOX-03: the attention trade-off names the ACCEPTED plan before anything
  // activates — and the capture is still in the Inbox (reject = no change).
  await expect(taskItem.getByText('Attention trade-off — before activation')).toBeVisible()
  await expect(taskItem.getByText(/Accepted plan for today/)).toBeVisible()
  await expect(taskItem.getByText(new RegExp(`Main outcome: ${PROJECT_THOUGHT}`))).toBeVisible()
  await expect(taskItem.getByText(new RegExp(`Current task: ${NEXT_ACTION}`))).toBeVisible()
  await expect(taskItem.getByText(/displacing or delaying/)).toBeVisible()
  await expect(taskItem.getByText(TASK_TEXT)).toBeVisible()

  // Prohibited silent mutation 1: without approval, nothing activates.
  await taskItem.getByRole('button', { name: 'Not now — keep it in the Inbox' }).click()
  await page.goto('/projects')
  await page.getByRole('link', { name: new RegExp(`^${PROJECT_THOUGHT}`) }).click()
  await openTab(page, 'Work')
  await expect(page.getByText(TASK_TEXT)).toHaveCount(0)
  await openInbox(page)

  // The explicit approval then activates — and only then.
  const taskItemAgain = inboxItems(page).filter({ hasText: TASK_TEXT })
  await taskItemAgain.getByRole('button', { name: 'Use suggestion' }).click()
  await taskItemAgain.getByLabel('Definition of done').fill('Every screen and state is specified.')
  await taskItemAgain.getByLabel('Project').selectOption({ label: PROJECT_THOUGHT })
  await taskItemAgain.getByRole('button', { name: 'Confirm' }).click()
  await expect(taskItemAgain.getByText('Attention trade-off — before activation')).toBeVisible()
  await taskItemAgain.getByRole('button', { name: 'Approve and activate' }).click()
  await expect(
    inboxItems(page).filter({ hasText: TASK_TEXT }),
  ).toHaveCount(0)

  await page.goto('/projects')
  await page.getByRole('link', { name: new RegExp(`^${PROJECT_THOUGHT}`) }).click()
  await openTab(page, 'Work')
  await expect(page.getByText(TASK_TEXT)).toBeVisible()
  await expect(page.getByText('Ready')).toBeVisible()

  // ── 4. Batch processing: one action, only confirmed destinations ────────
  await openInbox(page)
  const noteItem = inboxItems(page).filter({ hasText: NOTE_TEXT })
  const deleteItem = inboxItems(page).filter({ hasText: DELETE_TEXT })
  await noteItem.getByLabel('Select for batch processing').check()
  await deleteItem.getByLabel('Select for batch processing').check()
  await page.getByRole('button', { name: 'Process selected' }).click()

  const batchDialog = page.getByRole('dialog', { name: /Process 2 captures/ })
  await expect(batchDialog).toBeVisible()
  // Both captures carry their confirmed destinations (from their suggestions).
  await expect(
    batchDialog.getByRole('listitem').filter({ hasText: NOTE_TEXT }).getByLabel('Destination'),
  ).toHaveValue('note')
  await expect(
    batchDialog.getByRole('listitem').filter({ hasText: DELETE_TEXT }).getByLabel('Destination'),
  ).toHaveValue('note')
  // No commitment item → no trade-off gate → Confirm is directly enabled.
  await expect(
    batchDialog.getByText(/I understand the trade-off/),
  ).toHaveCount(0)
  await batchDialog.getByRole('button', { name: 'Confirm batch' }).click()
  await expect(batchDialog).toBeHidden()
  await expect(
    inboxItems(page).filter({ hasText: NOTE_TEXT }),
  ).toHaveCount(0)
  await expect(
    inboxItems(page).filter({ hasText: DELETE_TEXT }),
  ).toHaveCount(0)

  // ── 5. Archive stays retrievable; Delete is recoverable — no commitment ──
  const multilineItem = inboxItems(page).filter({ hasText: MULTILINE_TEXT })
  await multilineItem.getByRole('button', { name: 'Archive' }).click()
  await expect(
    inboxItems(page).filter({ hasText: MULTILINE_TEXT }),
  ).toHaveCount(0)

  const archiveSection = page.getByRole('region', { name: 'Archived' })
  await expect(archiveSection).toBeVisible()
  // INBOX-04/INBOX-01: archived content is the ORIGINAL verbatim wording —
  // every suggestion ran on it and the capture was never rewritten.
  await expect(archiveSection.getByText('scope is unclear')).toBeVisible()
  await expect(
    archiveSection.getByText('ask about the blocked-session intervention'),
  ).toBeVisible()

  // Prohibited silent mutation 2: archive created no commitment.
  await page.goto('/projects')
  await page.getByRole('link', { name: new RegExp(`^${PROJECT_THOUGHT}`) }).click()
  await openTab(page, 'Work')
  await expect(page.getByText(TASK_TEXT)).toHaveCount(1)

  await openInbox(page)
  const archiveItem = inboxItems(page).filter({ hasText: ARCHIVE_TEXT })
  await archiveItem.getByRole('button', { name: 'Delete' }).click()
  await archiveItem.getByRole('button', { name: 'Confirm delete' }).click()
  await expect(
    inboxItems(page).filter({ hasText: ARCHIVE_TEXT }),
  ).toHaveCount(0)

  const deletedSection = page.getByRole('region', { name: 'Recently deleted' })
  await expect(deletedSection.getByText(ARCHIVE_TEXT)).toBeVisible()

  // Prohibited silent mutation 3: delete created no commitment.
  await page.goto('/projects')
  await page.getByRole('link', { name: new RegExp(`^${PROJECT_THOUGHT}`) }).click()
  await openTab(page, 'Questions')
  await expect(
    page.getByRole('region', { name: 'Open questions' }).getByText(QUESTION_OVERRIDE),
  ).toHaveCount(1)

  // ── 6. Recovery: restore brings both captures back, losslessly ──────────
  await openInbox(page)
  await page.getByRole('region', { name: 'Archived' }).getByRole('button', { name: 'Restore to Inbox' }).click()
  await page.getByRole('region', { name: 'Recently deleted' }).getByRole('button', { name: 'Restore to Inbox' }).click()

  await expect(
    inboxItems(page).filter({ hasText: MULTILINE_TEXT }),
  ).toHaveCount(1)
  await expect(
    inboxItems(page).filter({ hasText: ARCHIVE_TEXT }),
  ).toHaveCount(1)

  // Durable state: the recovery survives a reload, and the routed captures
  // stay routed.
  await page.reload()
  await expect(
    inboxItems(page).filter({ hasText: MULTILINE_TEXT }),
  ).toHaveCount(1)
  await expect(
    inboxItems(page).filter({ hasText: ARCHIVE_TEXT }),
  ).toHaveCount(1)
  await expect(
    inboxItems(page).filter({ hasText: NOTE_TEXT }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('region', { name: 'Archived' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('region', { name: 'Recently deleted' }),
  ).toHaveCount(0)
})

test('a manual destination is available when the suggestion is ignored, and a batch with an activation needs its trade-off approval', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('inbox-manual'))
  await capture(page, PROJECT_THOUGHT)
  await promoteToActiveProject(page, PROJECT_THOUGHT, NEXT_ACTION)
  await openToday(page)
  await buildAndAccept(page, PROJECT_THOUGHT)

  await capture(page, 'A passing thought about the resume screen')
  await capture(page, 'Write the second interaction spec')
  await capture(page, 'A second neutral thought')

  await openInbox(page)
  await expectSuggestion(page, 'A passing thought about the resume screen', 'Note')

  // INBOX-02: ignoring the suggestion, the user picks any destination by hand.
  const manualItem = inboxItems(page).filter({ hasText: 'A passing thought about the resume screen' })
  await manualItem.getByLabel('Destination').selectOption('question')
  await manualItem.getByRole('button', { name: 'Choose destination' }).click()
  await manualItem.getByLabel('Why it matters').fill('The resume screen must start the next session cheaply.')
  await manualItem.getByLabel('Project').selectOption({ label: PROJECT_THOUGHT })
  await manualItem.getByRole('button', { name: 'Confirm' }).click()
  await expect(
    inboxItems(page).filter({ hasText: 'A passing thought about the resume screen' }),
  ).toHaveCount(0)

  // Batch containing an activation: the trade-off gate blocks silent activation.
  const taskItem = inboxItems(page).filter({ hasText: 'Write the second interaction spec' })
  const neutralItem = inboxItems(page).filter({ hasText: 'A second neutral thought' })
  await taskItem.getByLabel('Select for batch processing').check()
  await neutralItem.getByLabel('Select for batch processing').check()
  await page.getByRole('button', { name: 'Process selected' }).click()

  const batchDialog = page.getByRole('dialog', { name: /Process 2 captures/ })
  await expect(batchDialog).toBeVisible()

  // Complete the Task item's details inside the batch.
  const taskEntry = batchDialog.getByRole('listitem').filter({ hasText: 'Write the second interaction spec' })
  await taskEntry.getByRole('button', { name: 'Edit details' }).click()
  await taskEntry.getByLabel('Definition of done').fill('The second spec is written and reviewed.')
  await taskEntry.getByLabel('Project').selectOption({ label: PROJECT_THOUGHT })

  // The trade-off against the accepted plan is shown and must be approved.
  await expect(batchDialog.getByText(/Attention trade-off/)).toBeVisible()
  await expect(batchDialog.getByText(/Today's accepted plan/)).toBeVisible()
  await expect(
    batchDialog.getByRole('button', { name: 'Confirm batch' }),
  ).toBeDisabled()

  await batchDialog.getByText('I understand the trade-off and want to activate this work.').click()
  await batchDialog.getByRole('button', { name: 'Confirm batch' }).click()
  await expect(batchDialog).toBeHidden()

  await expect(
    inboxItems(page).filter({ hasText: 'Write the second interaction spec' }),
  ).toHaveCount(0)
  await expect(
    inboxItems(page).filter({ hasText: 'A second neutral thought' }),
  ).toHaveCount(0)

  // Both landed: the activation became executable work, the manual Question
  // stayed a Question.
  await page.goto('/projects')
  await page.getByRole('link', { name: new RegExp(`^${PROJECT_THOUGHT}`) }).click()
  await openTab(page, 'Work')
  await expect(page.getByText('Write the second interaction spec')).toBeVisible()
  await openTab(page, 'Questions')
  await expect(
    page.getByRole('region', { name: 'Open questions' }).getByText('A passing thought about the resume screen'),
  ).toBeVisible()
})
