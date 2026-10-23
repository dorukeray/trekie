import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Ticket 12 — close a Project with a durable final record and Artifact. */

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
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function createProject(page: Page, thought: string) {
  await page.goto('/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill('Ship completion flow')
  await dialog.getByLabel('Why it matters').fill('A finished Project should leave a usable record.')
  await dialog.getByLabel('Definition of done').fill('The completion record survives a reload.')
  await dialog.getByLabel('First next action').fill('Write the completion flow')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function createTask(page: Page, action: string) {
  await page.getByRole('tab', { name: 'Work' }).click()
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill(action)
  await form.getByLabel('Definition of done').fill('The follow-on decision is explicit.')
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText(action)).toBeVisible()
}

test('validates, completes, and reloads a Project final record with an Artifact', async ({ page }) => {
  const thought = 'finish the completion record'
  const unfinishedTask = 'Document the remaining launch work'

  await createWorkspace(page, uniqueEmail('completion'))
  await capture(page, thought)
  await createProject(page, thought)
  await createTask(page, unfinishedTask)

  await page.getByRole('button', { name: 'Complete Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Complete Project' })
  await expect(dialog).toBeVisible()

  // Required final record fields are validated before anything is changed.
  await dialog.getByRole('button', { name: 'Complete Project' }).click()
  await expect(dialog.getByRole('alert')).toContainText(/result/i)
  await expect(dialog).toBeVisible()

  await dialog.getByLabel('Result').fill('The completion flow is implemented.')
  await dialog.getByLabel('Final summary').fill('The final record and Artifact are persisted together.')
  await dialog.getByLabel('Lessons').fill('Keep unfinished work visible at the closing boundary.')
  await dialog.getByLabel('This Project produced an Artifact').check()
  await dialog.getByLabel('Artifact title').fill('Completion flow')
  await dialog.getByLabel('Artifact type').fill('Product implementation')
  await dialog.getByLabel('Artifact description').fill('A durable Project completion record.')
  await dialog.getByLabel('Artifact version').fill('1.0')
  await dialog.getByLabel('Artifact file').fill('docs/completion-flow.md')
  await dialog.getByLabel(`Disposition for ${unfinishedTask}`).selectOption('follow_on')
  await dialog.getByLabel(`Follow-on work for ${unfinishedTask}`).fill('Review the launch checklist next.')
  await dialog.getByRole('button', { name: 'Complete Project' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByText('Completed')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Completion flow')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Met')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Version: 1.0')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('File: docs/completion-flow.md')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Review the launch checklist next.')
  await expect(page.getByRole('button', { name: 'Complete Project' })).toHaveCount(0)

  // Terminal state and the Artifact remain inspectable after a real reload.
  await page.reload()
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('The completion flow is implemented.')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Completion flow')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Met')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Version: 1.0')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('File: docs/completion-flow.md')
  await expect(page.getByRole('region', { name: 'Completion record' })).toContainText('Review the launch checklist next.')
  await expect(page.getByRole('button', { name: 'Complete Project' })).toHaveCount(0)
})
