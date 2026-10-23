import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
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
  await expect(page.getByRole('button', { name: 'Capture' }).last()).toBeVisible()
}

async function signIn(page: Page, email: string) {
  await page.goto('/signin')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/today')
}

async function capture(page: Page, text: string) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function promoteToActiveProject(
  page: Page,
  thought: string,
  nextAction: string,
) {
  await page.getByRole('link', { name: /^Inbox/ }).click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill('A durable continuity test needs a real Project.')
  await dialog.getByLabel('Definition of done').fill('The offline continuity path is verified.')
  await dialog.getByLabel('First next action').fill(nextAction)
  await dialog.getByRole('radio', { name: /^active /i }).check({ force: true })
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function acceptPlanAndStartFocus(page: Page, thought: string, output: string) {
  await page.getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check({ force: true })
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check({ force: true })
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill(output)
  await page.getByLabel('10 min').check({ force: true })
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
}

async function prepareWorkspace(page: Page, label: string) {
  const email = uniqueEmail(label)
  const thought = 'finalize Trekie product architecture'
  await createWorkspace(page, email)
  await capture(page, thought)
  await promoteToActiveProject(page, thought, 'define the Focus interaction')
  return { email, thought }
}

test('offline Focus, interruption Capture, and close reconnect once and return', async ({ page }) => {
  const { thought } = await prepareWorkspace(page, 'offline-close')
  await acceptPlanAndStartFocus(page, thought, 'A locally recoverable Focus result')

  let duplicateRequestUrl: string | null = null
  let duplicateRequestBody: string | null = null
  page.on('request', (request) => {
    if (
      request.url().includes('/trpc/continuity.syncChange') &&
      request.method() === 'POST' &&
      request.postData()?.includes('capture_create') === true &&
      duplicateRequestBody === null
    ) {
      duplicateRequestUrl = request.url()
      duplicateRequestBody = request.postData()
    }
  })

  await page.context().setOffline(true)
  await expect(page.getByText(/Offline — continuity work is saved on this device/)).toBeVisible()

  const notes = page.getByLabel('Progress notes')
  await notes.fill('offline progress note')
  await page.getByRole('button', { name: 'Pause' }).focus()
  await expect(page.getByTestId('sync-announcer')).toHaveText(/saved on this device/i)

  await page.getByRole('button', { name: 'Capture interruption' }).click()
  const captureDialog = page.getByRole('dialog', { name: 'Capture' })
  await captureDialog.getByRole('textbox').fill('offline interruption capture')
  await captureDialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(captureDialog).toBeHidden()

  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('radio', { name: 'Meaningful progress' }).check({ force: true })
  await page.getByLabel('Progress summary').fill('offline meaningful progress')
  await page.getByLabel('Remaining issue').fill('offline sync still needs to finish')
  await page.getByLabel('Next action').fill('reopen the Focus interaction')
  await page.getByLabel('Restart summary').fill('Read the saved close before resuming')
  await page.getByRole('button', { name: 'Save and close' }).click()

  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(/Offline — continuity work is saved on this device/i)).toBeVisible()

  await page.context().setOffline(false)
  await expect.poll(() => duplicateRequestBody, { timeout: 15_000 }).not.toBeNull()
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()

  await page.goto('/inbox')
  await expect(
    page.getByRole('list', { name: 'Captured thoughts' })
      .getByRole('listitem')
      .filter({ hasText: 'offline interruption capture' }),
  ).toHaveCount(1)

  // Replay the exact durable request once more. The server must return the
  // original result as a duplicate, without creating a second Capture.
  if (!duplicateRequestUrl || !duplicateRequestBody) {
    throw new Error('The reconnect replay request was not observed.')
  }
  const duplicateResponse = await page.context().request.post(duplicateRequestUrl, {
    data: duplicateRequestBody,
    headers: { 'content-type': 'application/json' },
  })
  expect(duplicateResponse.ok()).toBe(true)
  expect(JSON.stringify(await duplicateResponse.json())).toContain('duplicate')
  await expect(
    page.getByRole('list', { name: 'Captured thoughts' })
      .getByRole('listitem')
      .filter({ hasText: 'offline interruption capture' }),
  ).toHaveCount(1)
})

test('a failed reconnect remains visible and recovers through an explicit retry', async ({ page }) => {
  await createWorkspace(page, uniqueEmail('failed-reconnect'))
  await page.context().setOffline(true)
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill('failed reconnect stays recoverable')
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()

  await page.route('**/trpc/continuity.syncChange**', (route) => route.abort())
  await page.context().setOffline(false)
  await expect(page.getByText(/need a synchronization retry/i)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Mark for retry' })).toBeVisible()

  await page.unroute('**/trpc/continuity.syncChange**')
  await page.getByRole('button', { name: 'Mark for retry' }).click()
  await page.getByRole('button', { name: 'Synchronize now' }).click()
  await expect(page.getByText(/need a synchronization retry/i)).toHaveCount(0)

  await page.goto('/inbox')
  await expect(
    page.getByRole('list', { name: 'Captured thoughts' })
      .getByRole('listitem')
      .filter({ hasText: 'failed reconnect stays recoverable' }),
  ).toHaveCount(1)
})

test('a stale offline Focus transition is rejected with scope and server version', async ({ browser }) => {
  const firstContext = await browser.newContext()
  const firstPage = await firstContext.newPage()
  const { email, thought } = await prepareWorkspace(firstPage, 'stale-focus')
  await acceptPlanAndStartFocus(firstPage, thought, 'A stale Focus transition')

  const secondContext = await browser.newContext()
  const secondPage = await secondContext.newPage()
  await signIn(secondPage, email)
  await secondPage.goto('http://localhost:3517/focus')
  await expect(secondPage.getByRole('button', { name: 'Pause' })).toBeVisible()

  await firstContext.setOffline(true)
  await firstPage.getByRole('button', { name: 'Pause' }).click()
  await expect(firstPage.getByRole('button', { name: 'Resume Focus' })).toBeVisible()

  await secondPage.getByRole('button', { name: 'Pause' }).click()
  await expect(secondPage.getByRole('button', { name: 'Resume Focus' })).toBeVisible()

  await firstContext.setOffline(false)
  await expect(firstPage.getByText('This change is stale.')).toBeVisible({ timeout: 15_000 })
  await expect(firstPage.getByText(/Active Focus state and elapsed-time record/)).toBeVisible()
  await expect(firstPage.getByText(/Server revision/)).toBeVisible()
  await expect(firstPage.getByRole('button', { name: 'Keep server version' })).toBeVisible()

  await firstPage.getByRole('button', { name: 'Keep server version' }).click()
  await expect(firstPage.getByText('This change is stale.')).toHaveCount(0)

  await firstContext.close()
  await secondContext.close()
})

test('two devices show both Note versions and require explicit conflict resolution', async ({ browser }) => {
  const firstContext = await browser.newContext()
  const firstPage = await firstContext.newPage()
  const email = uniqueEmail('note-conflict')
  await createWorkspace(firstPage, email)
  await firstPage.goto('/notes/new')
  await firstPage.getByLabel('Title (optional)').fill('Continuity Note')
  await firstPage.getByLabel('Content block 1').fill('server baseline')
  await firstPage.getByRole('button', { name: 'Save Note' }).click()
  await expect
    .poll(() => new URL(firstPage.url()).pathname)
    .toMatch(/^\/notes\/[0-9a-f-]+$/)
  const noteUrl = firstPage.url()

  const secondContext = await browser.newContext()
  const secondPage = await secondContext.newPage()
  await signIn(secondPage, email)
  await secondPage.goto(noteUrl)
  await secondPage.getByLabel('Content block 1').fill('newer server version')
  await secondPage.getByRole('button', { name: 'Save Note' }).click()
  await expect(secondPage.getByText('Saved')).toBeVisible()

  await firstContext.setOffline(true)
  await firstPage.getByLabel('Content block 1').fill('local offline version')
  await firstPage.getByRole('button', { name: 'Save Note' }).click()
  await expect(firstPage.getByText(/Saved on this device\. Not synchronized yet\./)).toBeVisible()

  await firstContext.setOffline(false)
  await expect(firstPage.getByText('This change conflicts with a newer version.')).toBeVisible({ timeout: 15_000 })
  await expect(firstPage.getByRole('group').filter({ hasText: 'Your saved version' })).toBeVisible()
  await expect(firstPage.getByRole('textbox', { name: 'Content block 1' })).toHaveValue('local offline version')
  await expect(firstPage.getByText('newer server version').first()).toBeVisible()

  await firstPage.getByRole('button', { name: 'Apply my version' }).click()
  await expect(firstPage.getByText('This change conflicts with a newer version.')).toHaveCount(0)
  await firstPage.reload()
  await expect(firstPage.getByLabel('Content block 1')).toHaveValue('local offline version')

  await firstContext.close()
  await secondContext.close()
})
