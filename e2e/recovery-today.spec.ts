import { expect, test } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function createWorkspace(page: import('@playwright/test').Page) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail('recovery'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

async function captureAndPromote(page: import('@playwright/test').Page) {
  const thought = 'return to the Focus interaction'
  await page.getByRole('button', { name: 'Capture' }).click()
  const captureDialog = page.getByRole('dialog', { name: 'Capture' })
  await captureDialog.getByRole('textbox').fill(thought)
  await captureDialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.getByRole('link', { name: /^Inbox/ }).click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const projectDialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await projectDialog.getByLabel('Why it matters').fill('A clear Focus interaction helps the product move forward.')
  await projectDialog.getByLabel('Definition of done').fill('The Focus interaction has a written decision.')
  await projectDialog.getByLabel('First next action').fill('write the first Focus interaction paragraph')
  await projectDialog.getByRole('radio', { name: /^active /i }).check()
  await projectDialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  return { thought, action: 'write the first Focus interaction paragraph' }
}

async function buildToday(page: import('@playwright/test').Page, thought: string) {
  await page.getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByRole('link', { name: 'Start Focus' })).toBeVisible()
}

test('return state reduces commitments and resumes one small Focus action', async ({ page }) => {
  await createWorkspace(page)
  const project = await captureAndPromote(page)
  await buildToday(page, project.thought)

  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill('A first Focus interaction paragraph')
  await page.getByText('10 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByText('Meaningful progress', { exact: true }).click()
  await page.getByLabel('Progress summary').fill('The first interaction shape is clear.')
  await page.getByLabel('Remaining issue').fill('The wording still needs a smaller pass.')
  await page.getByLabel('Next action').fill(project.action)
  await page.getByLabel('Restart summary').fill('Read the first paragraph and continue.')
  await page.getByRole('button', { name: 'Save and close' }).click()
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()

  // Simulate a return after three inactive calendar days without mutating the
  // database clock. The close remains the last durable progress.
  await page.clock.install({ time: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000) })
  await page.getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await expect(page.getByRole('heading', { name: 'Recovery Today' })).toBeVisible()
  await expect(
    page.getByText('The first interaction shape is clear.', { exact: true }).first(),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Current constraints' })).toBeVisible()
  await expect(
    page.getByText('Still open: The wording still needs a smaller pass.', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('One small executable action')).toBeVisible()
  await expect(page.getByText(/failure|debt|streak|overdue/i)).toHaveCount(0)

  await page.getByRole('radio', { name: 'Reduced', exact: true }).check()
  await page.getByRole('button', { name: 'Start this action in Focus' }).click()
  await page.waitForURL('**/focus')
  const acceptedCapacity = await page.evaluate(async () => {
    const date = new Date().toLocaleDateString('en-CA')
    const response = await fetch(
      `/trpc/plans.getTodayPlan?input=${encodeURIComponent(JSON.stringify({ date }))}`,
    )
    const envelope = await response.json()
    const data = envelope?.result?.data?.json ?? envelope?.result?.data
    return typeof data?.capacity === 'string' ? data.capacity : null
  })
  expect(acceptedCapacity).toBe('reduced')
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(project.action)).toBeVisible()
})
