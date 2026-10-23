import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Ticket 01 — Create a private workspace and capture the first thought.
 *
 * These tests exercise the real product surface: a browser, real navigation,
 * real persistence, and a real reload. They observe user-visible behavior
 * rather than component internals.
 */

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

/**
 * Playwright can act faster than React hydrates. Interacting before the submit
 * handler is attached would exercise a native form post rather than the product.
 */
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

test('a new user reaches a purposeful Today empty state with Capture available', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('empty-state'))

  // The empty state explains the screen's purpose (M09 §7.1)...
  await expect(
    page.getByRole('heading', { name: 'Nothing planned yet' }),
  ).toBeVisible()
  await expect(page.getByText(/what actually matters now/i)).toBeVisible()

  // ...and offers one real first action: building today's plan (M05 §4.2).
  // Capture remains available in the shell for the inbox path.
  await expect(page.getByRole('button', { name: 'Build today' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Capture' })).toBeVisible()
})

test('the root path sends a signed-out visitor to sign-up, not into the product', async ({
  page,
}) => {
  await page.goto('/')
  await page.waitForURL('**/signup')

  await expect(
    page.getByRole('heading', { name: 'Create your private workspace' }),
  ).toBeVisible()
})

test('a captured thought persists verbatim across a reload, exactly once', async ({
  page,
}) => {
  const thought = 'define the Focus interaction'
  await createWorkspace(page, uniqueEmail('persistence'))
  await capture(page, thought)

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: /^Inbox/ })
    .click()
  await page.waitForURL('**/inbox')

  await expect(inboxItems(page).filter({ hasText: thought })).toHaveCount(1)

  // The acceptance criterion is survival of a reload without duplication.
  await page.reload()
  await expect(inboxItems(page).filter({ hasText: thought })).toHaveCount(1)
})

test('capture preserves the original wording, including internal line breaks', async ({
  page,
}) => {
  // CAPTURE-02: original content persists; Trekie never rewrites the thought.
  const thought = 'scope is unclear\nask about the blocked-session intervention'
  await createWorkspace(page, uniqueEmail('verbatim'))
  await capture(page, thought)

  await page.goto('/inbox')

  await expect(
    page.getByText('ask about the blocked-session intervention'),
  ).toBeVisible()
  await expect(page.getByText('scope is unclear')).toBeVisible()
})

test('an empty capture is refused with a recovery action and creates nothing', async ({
  page,
}) => {
  await createWorkspace(page, uniqueEmail('validation'))

  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill('   ')
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()

  // The dialog stays open with a stated reason and the field still focusable.
  await expect(dialog.getByRole('alert')).toHaveText(/write something/i)
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.goto('/inbox')
  await expect(inboxItems(page)).toHaveCount(0)
})

test('a failed save keeps the typed text and offers a retry that works', async ({
  page,
}) => {
  // M09 §7.1: an error states what failed, what was preserved, and the next
  // recovery action.
  const thought = 'specify blocked-session interventions'
  await createWorkspace(page, uniqueEmail('retry'))

  let failNext = true
  // The capture save is now a tRPC mutation through the Vite proxy (the old
  // server-function seam no longer exists); aborting it exercises the same
  // M09 §7.1 recovery behavior on the real request path.
  await page.route('**/trpc/captures.createCapture*', async (route) => {
    if (failNext && route.request().method() === 'POST') {
      failNext = false
      await route.abort('failed')
      return
    }
    await route.fallback()
  })

  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill(thought)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()

  await expect(dialog.getByRole('alert')).toContainText(/retry/i)
  // The thought must survive the failure, or the recovery action is a lie.
  await expect(dialog.getByRole('textbox')).toHaveValue(thought)

  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()

  await page.goto('/inbox')
  await expect(inboxItems(page).filter({ hasText: thought })).toHaveCount(1)
})

test("one workspace never discloses another workspace's captures", async ({
  browser,
}) => {
  const secret = 'private note about the Trekie architecture'

  // First user captures a private thought.
  const firstContext = await browser.newContext()
  const firstPage = await firstContext.newPage()
  await createWorkspace(firstPage, uniqueEmail('owner'))
  await capture(firstPage, secret)
  await firstPage.goto('/inbox')
  await expect(firstPage.getByText(secret)).toBeVisible()

  // A separate workspace in a separate browser context must not see it.
  const secondContext = await browser.newContext()
  const secondPage = await secondContext.newPage()
  await createWorkspace(secondPage, uniqueEmail('stranger'))
  await secondPage.goto('/inbox')

  await expect(secondPage.getByText(secret)).toHaveCount(0)
  await expect(inboxItems(secondPage)).toHaveCount(0)

  await firstContext.close()
  await secondContext.close()
})

test('a signed-out visitor cannot open Today', async ({ page }) => {
  await page.goto('/today')
  await page.waitForURL('**/signin')

  await expect(
    page.getByRole('heading', { name: 'Sign in to Trekie' }),
  ).toBeVisible()
})
