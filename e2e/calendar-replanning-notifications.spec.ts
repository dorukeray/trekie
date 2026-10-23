import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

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

async function promoteToActiveProject(
  page: Page,
  thought: string,
  purpose: string,
  nextAction: string,
) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Inbox/ }).click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill(purpose)
  await dialog.getByLabel('Definition of done').fill(purpose)
  await dialog.getByLabel('First next action').fill(nextAction)
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function openToday(page: Page) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
}

async function buildConstrainedPlan(page: Page, thought: string) {
  await openToday(page)
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByLabel('Add calendar constraints and routines').check()
  await page.getByLabel('Current task minutes').fill('300')
  await page.getByLabel('Fixed event title').fill('Investor call')
  await page.getByLabel('Required departure time (optional)').fill('11:30')
  await page.getByLabel('Fixed event source').fill('Manual calendar')
  await page.getByLabel('Sync state').selectOption('conflict')
  await page.getByLabel('Optional work title').fill('Tidy backlog labels')
  await page.getByLabel('Optional work minutes').fill('45')
  await page.getByLabel('Approve overcommitment').check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await expect(page.getByText('Required departure: 11:30')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error('Expected an object.')
  return value as Record<string, unknown>
}

function responseData(value: unknown): unknown {
  const result = record(value).result
  const data = record(result).data
  return record(data).json ?? data
}

async function trpcPost(page: Page, path: string, input: unknown): Promise<unknown> {
  return page.evaluate(async ({ procedurePath, procedureInput }) => {
    const response = await fetch(`/trpc/${procedurePath}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(procedureInput),
    })
    return response.json()
  }, { procedurePath: path, procedureInput: input })
}

async function refreshNotifications(page: Page, date: string, time: string) {
  const envelope = await trpcPost(page, 'notifications.refresh', {
    date,
    now: `${date}T${time}:00+03:00`,
  })
  const context = responseData(envelope)
  expect(context).toBeTruthy()
  return record(context)
}

function history(context: Record<string, unknown>): Record<string, unknown>[] {
  const value = context.history
  if (!Array.isArray(value)) throw new Error('Notification history was not returned.')
  return value.map(record)
}

async function rebuildAndAccept(
  page: Page,
  capacity: 'Reduced' | 'Normal',
  reason: string,
  startFromAccepted = true,
) {
  if (startFromAccepted) await page.getByRole('button', { name: 'Rebuild', exact: true }).click()
  await page.getByRole('radio', { name: /My capacity changed/ }).check()
  await page.getByPlaceholder('e.g. I have a meeting that takes 2 hours').fill(reason)
  await page.getByRole('radio', { name: new RegExp(`^${capacity} `) }).check()
  await page.getByRole('button', { name: 'Propose revision' }).click()
  await expect(page.getByText('Proposed revision')).toBeVisible()
  await page.getByRole('button', { name: 'Accept changes' }).click()
  await expect(page.getByText(new RegExp(`^Accepted plan · ${capacity} capacity`))).toBeVisible()
}

test('calendar and replanning notifications deliver, suppress, act, and learn', async ({ page }) => {
  test.setTimeout(180_000)
  const thought = 'finalize Trekie product architecture'
  const purpose = 'The product needs one coherent architecture to build on.'
  const nextAction = 'define the Focus interaction'
  const date = new Date().toLocaleDateString('en-CA')

  await createWorkspace(page, uniqueEmail('notifications'))
  await capture(page, thought)
  await promoteToActiveProject(page, thought, purpose, nextAction)
  await buildConstrainedPlan(page, thought)

  const early = await refreshNotifications(page, date, '11:31')
  const earlyHistory = history(early)
  expect(earlyHistory.find((item) => item.type === 'fixed_event')).toMatchObject({ status: 'scheduled' })
  expect(earlyHistory.find((item) => item.type === 'required_departure')).toMatchObject({ status: 'delivered' })

  const late = await refreshNotifications(page, date, '11:46')
  const lateHistory = history(late)
  expect(lateHistory.map((item) => item.type)).toEqual(expect.arrayContaining([
    'fixed_event',
    'required_departure',
    'plan_conflict',
    'impossible_plan',
    'low_priority',
  ]))
  const fixed = lateHistory.find((item) => item.type === 'fixed_event')
  expect(fixed).toMatchObject({
    status: 'delivered',
    source: { label: 'Manual calendar' },
    target: { label: 'Investor call' },
    action: { label: 'Open Today', href: '/today' },
  })
  expect(record(fixed).reason).toContain('fixed commitment')
  expect(record(fixed).delivery).toBeTruthy()
  expect(record(fixed).dismissal).toBeTruthy()
  expect(record(fixed).expiry).toBeTruthy()
  expect(record(late).lowPriorityBatch).toMatchObject({ count: 1 })

  for (const viewport of [
    { width: 1280, height: 900, name: '1280' },
    { width: 768, height: 900, name: '768' },
    { width: 375, height: 812, name: '375' },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.reload()
    await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
    await page.getByRole('button', { name: /Notifications/ }).click()
    await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible()
    await page.screenshot({
      path: `.omo/evidence/ticket-30/visual/notifications-${viewport.name}.png`,
      fullPage: true,
    })
    await page.getByRole('button', { name: /Notifications/ }).click()
  }
  await page.setViewportSize({ width: 1280, height: 900 })

  // The browser surface is quiet while Active Focus is active, even though
  // the API continues to record the low-priority reminder as suppressed.
  await page.reload()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill('Draft the architecture decision')
  await page.getByRole('radio', { name: '10 min' }).check({ force: true })
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('region', { name: 'Active Focus' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Notifications/ })).toHaveCount(0)

  const duringFocus = await refreshNotifications(page, date, '11:46')
  expect(duringFocus.lowPriorityBatch).toBeNull()
  expect(history(duringFocus).find((item) => item.type === 'low_priority')).toMatchObject({ status: 'scheduled' })
  expect(record(history(duringFocus).find((item) => item.type === 'low_priority')).delivery).toMatchObject({ mode: 'batched' })

  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('radio', { name: 'Meaningful progress' }).check({ force: true })
  await page.getByLabel('Progress summary').fill('Meaningful progress')
  await page.getByLabel('Remaining issue').fill('The final interaction details remain.')
  await page.getByLabel('Next action').fill('Specify blocked-session interventions')
  await page.getByLabel('Restart summary').fill('Resume from the interaction decision.')
  await page.getByRole('button', { name: 'Save and close' }).click()
  await expect(page.getByText('Resume')).toBeVisible()

  // Direct consequential action opens the real Rebuild flow and records the
  // action, rather than changing the plan behind the user's back.
  await openToday(page)
  await page.reload()
  await page.getByRole('button', { name: /Notifications/ }).click()
  const impossible = page.getByRole('article').filter({ hasText: 'Your plan needs a second look' })
  await impossible.getByRole('button', { name: 'Rebuild my day' }).click()
  await page.waitForURL((url) =>
    url.pathname === '/today' &&
    (url.searchParams.get('rebuild') === '1' || url.searchParams.get('rebuild') === 'true'),
  )
  await expect(page.getByRole('region', { name: 'Rebuild plan' })).toBeVisible()

  await rebuildAndAccept(page, 'Reduced', 'A new obligation changed the available time.', false)
  await page.getByRole('button', { name: /Notifications/ }).click()
  await expect(page.getByText('Lower-priority reminders (1)')).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss batch' }).click()
  await expect(page.getByText('Lower-priority reminders (1)')).toHaveCount(0)
  await page.getByRole('button', { name: /Notifications/ }).click()

  await rebuildAndAccept(page, 'Normal', 'The remaining schedule no longer fits.')
  await page.getByRole('button', { name: /Notifications/ }).click()
  await expect(page.getByText('Lower-priority reminders (1)')).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss batch' }).click()
  await expect(page.getByText('Lower-priority reminders (1)')).toHaveCount(0)

  await rebuildAndAccept(page, 'Reduced', 'Capacity changed again.')
  const learned = await refreshNotifications(page, date, '11:46')
  expect(learned.lowPriorityBatch).toBeNull()
  expect(record(learned.notifications)).toEqual(expect.arrayContaining([
    expect.objectContaining({ type: 'plan_conflict', status: 'delivered' }),
  ]))
  const lowHistory = history(learned).filter((item) => item.type === 'low_priority')
  expect(lowHistory.length).toBeGreaterThanOrEqual(2)
  expect(lowHistory.filter((item) => item.status === 'dismissed').length).toBeGreaterThanOrEqual(2)

  await page.screenshot({
    path: '.omo/evidence/ticket-30/visual/notifications-final-desktop.png',
    fullPage: true,
  })
})
