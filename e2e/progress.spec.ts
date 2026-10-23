import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Ticket 23 — prove Progress is a durable record of evidence, not activity theater. */

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function createWorkspace(page: Page) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail('progress'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

async function capture(page: Page, text: string) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function createProject(page: Page, thought: string) {
  await page.goto('/inbox')
  await page.getByRole('list', { name: 'Captured thoughts' }).getByRole('listitem').filter({ hasText: thought }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill('A concrete result should remain inspectable.')
  await dialog.getByLabel('Definition of done').fill('The result and its evidence survive a reload.')
  await dialog.getByLabel('First next action').fill('Write the first durable result')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function createTask(page: Page, action: string) {
  await page.getByRole('tab', { name: 'Work' }).click()
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill(action)
  await form.getByLabel('Definition of done').fill('The result is recorded.')
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText(action)).toBeVisible()
}

async function closeMeaningfulFocus(page: Page, projectName: string) {
  await page.goto('/today')
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal /i }).check()
  await page.getByRole('radio', { name: new RegExp(`^${projectName}`) }).check()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill('A durable Progress record')
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(/XP|Momentum|achievement|level/i)
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByText('Meaningful progress', { exact: true }).click()
  await page.getByLabel('Progress summary').fill('Meaningful work produced a durable record.')
  await page.getByLabel('Remaining issue').fill('None for this slice')
  await page.getByLabel('Next action').fill('Review the durable result')
  await page.getByLabel('Restart summary').fill('Open the result and continue')
  await page.getByRole('button', { name: 'Save and close' }).click()
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
}

test('keeps Artifacts first, explains allowed XP, changes Momentum, and links Skill evidence', async ({ page }) => {
  await createWorkspace(page)
  const thought = 'ship an evidence-backed result'
  await capture(page, thought)
  await createProject(page, thought)
  const projectUrl = page.url()
  await createTask(page, 'Prepare the durable result')

  // Creating a Task is not meaningful Progress, and opening Progress is read-only.
  await page.goto('/progress')
  await expect(page.getByText(/No XP events yet/)).toBeVisible()
  await expect(page.getByText('50 / 100')).toBeVisible()

  await closeMeaningfulFocus(page, thought)
  await page.goto('/progress')
  await expect(page.getByText('Meaningful Focus moved a Project forward.')).toBeVisible()
  await expect(page.getByText('A concrete Project advancement was recorded.')).toBeVisible()
  await expect(page.getByText('60 / 100')).toBeVisible()

  await page.goto(projectUrl)
  await page.getByRole('button', { name: 'Complete Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Complete Project' })
  await dialog.getByRole('textbox', { name: 'Result' }).fill('The evidence-backed result is complete.')
  await dialog.getByRole('textbox', { name: 'Final summary' }).fill('The completed result remains visible in Progress.')
  await dialog.getByRole('textbox', { name: 'Lessons' }).fill('Evidence is easier to trust when it has a concrete home.')
  await dialog.getByLabel('This Project produced an Artifact').check()
  await dialog.getByLabel('Artifact title').fill('Evidence-backed result')
  await dialog.getByLabel('Artifact type').fill('Product result')
  await dialog.getByLabel('Artifact description').fill('The result used to prove Ticket 23 behavior.')
  await dialog.getByLabel('Artifact version').fill('1.0')
  await dialog.getByLabel('Artifact file').fill('docs/evidence/ticket-23.md')
  await dialog.getByLabel('Disposition for Prepare the durable result').selectOption('cancelled')
  await dialog.getByRole('button', { name: 'Complete Project' }).click()
  await expect(dialog).toBeHidden()

  await page.goto('/progress')
  await expect(page.getByRole('heading', { name: 'Artifacts' })).toBeVisible()
  const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(headings.slice(0, 5)).toEqual(['Artifacts', 'Completed Projects', 'Momentum', 'Skills', 'XP and level detail'])
  await expect(page.getByRole('heading', { name: 'Evidence-backed result' })).toBeVisible()
  await expect(page.getByText('A Project reached an explicit completion record.')).toBeVisible()
  await expect(page.getByText('An Artifact made the completed work tangible.')).toBeVisible()
  await expect(page.getByText('70 / 100')).toBeVisible()

  const artifactId = (await page.locator('p').filter({ hasText: 'Evidence ID:' }).first().textContent())?.split('Evidence ID: ')[1]?.trim()
  expect(artifactId).toBeTruthy()
  await page.getByLabel('Skill name').fill('Product delivery')
  await page.getByLabel('Evidence ID or reference').fill(artifactId ?? 'artifact')
  await page.getByLabel('What does this show?').fill('The completed Artifact demonstrates a durable delivery result.')
  await page.getByRole('button', { name: 'Save evidence' }).click()
  await expect(page.getByRole('heading', { name: 'Product delivery' })).toBeVisible()
  await expect(page.getByText('The completed Artifact demonstrates a durable delivery result.')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Evidence-backed result' })).toBeVisible()
  await expect(page.getByText('The completed Artifact demonstrates a durable delivery result.')).toBeVisible()
  await page.screenshot({ path: '.scratch/ticket-23-progress.png', fullPage: true })
})
