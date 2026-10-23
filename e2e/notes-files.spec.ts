import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 11 — Use Project-linked Notes and Files while working.
 *
 * Proves the full journey through the real product surface: creating a Note
 * and a file reference from the Project context (checkbox 1), linked context
 * with source and origin visible in the Project current state and the Resume
 * view (checkbox 2, US-38/US-42), non-destructive unlinking — the underlying
 * Note and file reference survive and can be linked again (checkbox 3) — and
 * a recoverable unavailable-file state that never removes the historical
 * reference (checkbox 4).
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
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()

  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Name').fill(opts.name)
  await dialog.getByLabel('Why it matters').fill(opts.purpose)
  await dialog.getByLabel('Definition of done').fill(opts.definitionOfDone)
  await dialog.getByLabel('First next action').fill(opts.nextAction)
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  await expect(page.getByRole('heading', { name: opts.name })).toBeVisible()
}

async function openTab(page: Page, name: string) {
  const tab = page.getByRole('tab', { name })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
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

const FIXTURE = {
  thought: 'finalize Trekie product architecture',
  projectName: 'Trekie Architecture',
  nextAction: 'define the Focus interaction',
  intendedOutput: 'A decision on the Focus interaction',
  progressSummary: 'meaningful progress',
  remainingIssue: 'scope is unclear',
  closeNextAction: 'specify blocked-session interventions',
  restartSummary: 'reopen the Focus interaction decision',
}

const NOTE = {
  title: 'Pricing must wait for the roadmap',
  content: 'Do not freeze pricing before the architecture review.',
  integrity: 'User interpretation',
}

const FILE = {
  name: 'architecture-decisions.pdf',
  source: 'docs/decisions/',
}

async function addNote(page: Page, note: typeof NOTE) {
  await openTab(page, 'Notes & files')
  await page.getByRole('button', { name: 'New note' }).click()
  const form = page.locator('form').filter({ hasText: 'Content' })
  await form.getByLabel('Title (optional)').fill(note.title)
  await form.getByLabel('Content').fill(note.content)
  await form.getByLabel('Source type (optional)').selectOption({ label: note.integrity })
  await form.getByRole('button', { name: 'Save and link note' }).click()
}

async function addFileReference(page: Page, file: typeof FILE) {
  await openTab(page, 'Notes & files')
  await page.getByRole('button', { name: 'Add file reference' }).click()
  const form = page.locator('form').filter({ hasText: 'Where it lives' })
  await form.getByLabel('Name').fill(file.name)
  await form.getByLabel('Where it lives (optional)').fill(file.source)
  await form.getByRole('button', { name: 'Save and link file' }).click()
}

test('linked Notes and files show source and origin, unlink never deletes them, and unavailable files stay recoverable', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('notesfiles'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(page, FIXTURE.thought, {
    name: FIXTURE.projectName,
    purpose: 'The product needs a solid foundation.',
    definitionOfDone: 'All architecture decisions are recorded and reviewed.',
    nextAction: FIXTURE.nextAction,
  })

  // ── 1. Create a Note from the Project context (checkbox 1) ────────────
  await addNote(page, NOTE)
  const notesRegion = page.getByRole('region', { name: 'Linked notes' })
  await expect(notesRegion.getByText(NOTE.title)).toBeVisible()
  await expect(
    notesRegion.getByRole('paragraph').filter({ hasText: NOTE.content }),
  ).toBeVisible()
  // Source and origin are visible (checkbox 2, US-38, NOTE-02).
  await expect(
    notesRegion.getByRole('definition').filter({ hasText: NOTE.integrity }),
  ).toBeVisible()
  await expect(notesRegion.getByText('· User')).toBeVisible()

  // ── 2. Create a file reference from the Project context ───────────────
  await addFileReference(page, FILE)
  const filesRegion = page.getByRole('region', { name: 'Linked files' })
  await expect(filesRegion.getByText(FILE.name)).toBeVisible()
  await expect(filesRegion.getByText(FILE.source)).toBeVisible()
  await expect(filesRegion.getByText('· User')).toBeVisible()
  await expect(filesRegion.getByText('Available', { exact: true })).toBeVisible()

  // ── 3. Durable state: both survive a reload ───────────────────────────
  await page.reload()
  await openTab(page, 'Notes & files')
  await expect(
    page.getByRole('region', { name: 'Linked notes' }).getByText(NOTE.title),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Linked files' }).getByText(FILE.name),
  ).toBeVisible()

  // ── 4. A missing file is shown as unavailable but never removed ───────
  await filesRegion.getByRole('button', { name: 'Mark unavailable' }).click()
  await expect(filesRegion.getByText('Unavailable', { exact: true })).toBeVisible()
  await expect(filesRegion.getByText(FILE.name)).toBeVisible()
  await expect(
    filesRegion.getByText(/can’t be reached right now/),
  ).toBeVisible()

  // ── 5. The unavailable state is recoverable (checkbox 4) ──────────────
  await filesRegion.getByRole('button', { name: 'Mark available' }).click()
  await expect(filesRegion.getByText('Available', { exact: true })).toBeVisible()
  await expect(filesRegion.getByText(FILE.name)).toBeVisible()

  // ── 6. Unlink the Note: it leaves the Project context… ────────────────
  await notesRegion.getByRole('button', { name: 'Unlink note' }).click()
  await expect(notesRegion.getByText(NOTE.title)).toHaveCount(0)

  // ── 7. …but the Note itself survives (checkbox 3: non-destructive) ────
  //    It is still in the caller's Notes and can be linked back.
  await notesRegion.getByRole('button', { name: 'Link a note' }).click()
  const notePicker = page.getByLabel('Note to link')
  await expect(notePicker.locator('option').filter({ hasText: NOTE.title })).toHaveCount(1)
  await notePicker.selectOption({ label: NOTE.title })
  await notesRegion.getByRole('button', { name: 'Link note' }).click()
  await expect(notesRegion.getByText(NOTE.title)).toBeVisible()
  await expect(notesRegion.getByText(NOTE.integrity)).toBeVisible()

  // ── 8. Same for the file reference: unlink keeps the record ───────────
  await filesRegion.getByRole('button', { name: 'Unlink file' }).click()
  await expect(filesRegion.getByText(FILE.name)).toHaveCount(0)

  await filesRegion.getByRole('button', { name: 'Link a file' }).click()
  const filePicker = page.getByLabel('File reference to link')
  await expect(filePicker.locator('option').filter({ hasText: FILE.name })).toHaveCount(1)
  await filePicker.selectOption({ label: FILE.name })
  await filesRegion.getByRole('button', { name: 'Link file' }).click()
  await expect(filesRegion.getByText(FILE.name)).toBeVisible()

  // ── 9. Durable state: the re-linked context survives a reload ─────────
  await page.reload()
  await openTab(page, 'Notes & files')
  await expect(
    page.getByRole('region', { name: 'Linked notes' }).getByText(NOTE.title),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Linked files' }).getByText(FILE.name),
  ).toBeVisible()
})

test('the Resume view shows linked Notes and files with source and origin', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('notesfiles-resume'))
  await capture(page, FIXTURE.thought)
  await promoteToActiveProject(page, FIXTURE.thought, {
    name: FIXTURE.projectName,
    purpose: 'The product needs a solid foundation.',
    definitionOfDone: 'All architecture decisions are recorded and reviewed.',
    nextAction: FIXTURE.nextAction,
  })

  // Link context before the session, then run the Focus loop to its close.
  await addNote(page, NOTE)
  await addFileReference(page, FILE)

  await openToday(page)
  await buildAndAccept(page, FIXTURE.projectName, 'Normal')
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

  // M13 §12.4: Resume surfaces the linked context with source and origin.
  const context = page.getByLabel('Project context')
  await expect(context.getByText('Notes and files for this project')).toBeVisible()
  await expect(context.getByText(NOTE.title)).toBeVisible()
  await expect(context.getByText(`${NOTE.integrity} · User`)).toBeVisible()
  await expect(context.getByText(FILE.name)).toBeVisible()
  await expect(context.getByText(`${FILE.source} · User · Available`)).toBeVisible()

  // The linked context is durable: it returns after a reload.
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Where you left off' }),
  ).toBeVisible()
  const reloadedContext = page.getByLabel('Project context')
  await expect(reloadedContext.getByText(NOTE.title)).toBeVisible()
  await expect(reloadedContext.getByText(FILE.name)).toBeVisible()
})
