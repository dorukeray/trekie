import { expect, test, type Locator, type Page } from '@playwright/test'

const PASSWORD = 'a-good-password'
const FIXTURE = {
  thought: 'finalize Trekie product architecture',
  purpose: 'The product needs one coherent architecture to build on.',
  nextAction: 'define the Focus interaction',
  intendedOutput: 'A decision on the Focus interaction',
  progressSummary: 'meaningful progress',
  remainingIssue: 'scope is unclear',
  closeNextAction: 'specify blocked-session interventions',
  restartSummary: 'reopen the Focus interaction decision',
}

function uniqueEmail(): string {
  return `accessibility-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createAcceptedPlan(page: Page): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')

  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill(FIXTURE.thought)
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()

  await page.getByRole('link', { name: /^Inbox/ }).click()
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: FIXTURE.thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const projectDialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await projectDialog.getByLabel('Why it matters').fill(FIXTURE.purpose)
  await projectDialog.getByLabel('Definition of done').fill(FIXTURE.purpose)
  await projectDialog.getByLabel('First next action').fill(FIXTURE.nextAction)
  await projectDialog.getByRole('radio', { name: /^active /i }).check()
  await projectDialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')

  await page.getByRole('link', { name: /^Today/ }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${FIXTURE.thought}`) }).check()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
}

async function startActiveFocus(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await page.getByLabel('Intended output').fill(FIXTURE.intendedOutput)
  await page.getByLabel('10 min').check({ force: true })
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
}

async function activate(page: Page, control: Locator, key = 'Enter'): Promise<void> {
  await control.focus()
  await page.keyboard.press(key)
}

async function typeByKeyboard(page: Page, control: Locator, value: string): Promise<void> {
  await control.focus()
  await page.keyboard.type(value)
}

async function tabTo(page: Page, target: Locator): Promise<void> {
  await page.evaluate(() => document.body.focus())
  for (let index = 0; index < 80; index += 1) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((element) => element === document.activeElement)) return
  }
  throw new Error('Target was not reachable through keyboard tab order')
}

async function expectEnabledActionsKeyboardReachable(page: Page): Promise<void> {
  const actionSelector = 'main button:not(:disabled), main a, main input:not(:disabled), main textarea:not(:disabled), main select:not(:disabled)'
  const inaccessible = await page.locator(actionSelector).evaluateAll((elements) =>
    elements
      .filter((element) => element instanceof HTMLElement && element.tabIndex < 0)
      .map((element) => element.outerHTML.slice(0, 160)),
  )
  expect(inaccessible, 'enabled actions in the current continuity surface must be keyboard reachable').toEqual([])

  const undersized = await page.locator('main button:not(:disabled), main a, main .trekie-choice').evaluateAll((elements) =>
    elements
      .map((element) => ({
        name: element.textContent?.trim().slice(0, 80) ?? element.tagName,
        rect: element.getBoundingClientRect(),
      }))
      .filter(({ rect }) => rect.width < 44 || rect.height < 44)
      .map(({ name, rect }) => `${name}: ${Math.round(rect.width)}x${Math.round(rect.height)}`),
  )
  expect(undersized, 'continuity actions must retain the documented 44px touch target').toEqual([])
}

test('keyboard users can operate the continuity loop and receive state announcements', async ({ page }) => {
  await createAcceptedPlan(page)

  const skipLink = page.getByRole('link', { name: 'Skip to main content' })
  await tabTo(page, skipLink)
  await expect(skipLink).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()

  const startFocus = page.getByRole('link', { name: 'Start Focus' })
  await tabTo(page, startFocus)
  await expect(startFocus).toBeFocused()
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/focus')
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Focus preparation is ready/)
  await expectEnabledActionsKeyboardReachable(page)

  await typeByKeyboard(page, page.getByLabel('Intended output'), FIXTURE.intendedOutput)
  await activate(page, page.getByRole('radio', { name: '10 min' }), 'Space')
  await activate(page, page.getByRole('button', { name: 'Start Focus' }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Focus started/)
  await expect(page.getByRole('timer')).toHaveAttribute('aria-live', 'off')
  await expect(page.getByTestId('timer-announcer')).toHaveAttribute('aria-live', 'polite')
  await expectEnabledActionsKeyboardReachable(page)

  await typeByKeyboard(page, page.getByLabel('Progress notes'), 'progress note')
  await page.getByRole('button', { name: "I'm blocked" }).focus()
  await expect(page.getByTestId('sync-announcer')).toHaveText(/synchronized/)

  await activate(page, page.getByRole('button', { name: "I'm blocked" }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Focus is blocked/)
  await activate(page, page.getByRole('radio', { name: 'Unclear scope' }), 'Space')
  await activate(page, page.getByRole('button', { name: 'Classify blocker' }))
  await activate(page, page.getByRole('button', { name: 'Use this intervention' }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/intervention was applied/)
  await expectEnabledActionsKeyboardReachable(page)

  await activate(page, page.getByRole('button', { name: 'Finish' }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Session completion is ready/)
  await activate(page, page.getByRole('radio', { name: 'Meaningful progress' }), 'Space')
  await typeByKeyboard(page, page.getByLabel('Progress summary'), FIXTURE.progressSummary)
  await typeByKeyboard(page, page.getByLabel('Remaining issue'), FIXTURE.remainingIssue)
  await typeByKeyboard(page, page.getByLabel('Next action'), FIXTURE.closeNextAction)
  await typeByKeyboard(page, page.getByLabel('Restart summary'), FIXTURE.restartSummary)
  await activate(page, page.getByRole('button', { name: 'Save and close' }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Project resume is ready/)
  await expect(page.getByRole('link', { name: 'Return to Today' })).toBeVisible()
  await expectEnabledActionsKeyboardReachable(page)

  await activate(page, page.getByRole('link', { name: 'Return to Today' }))
  await page.waitForURL('**/today')
  await activate(page, page.getByRole('button', { name: 'Rebuild', exact: true }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Revision flow is open/)
  await activate(page, page.getByRole('radio', { name: /My capacity changed/ }), 'Space')
  await typeByKeyboard(page, page.getByLabel('What specifically changed?'), 'The blocked session changed capacity')
  await activate(page, page.getByRole('radio', { name: /^Reduced / }), 'Space')
  await activate(page, page.getByRole('button', { name: 'Propose revision' }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Replanned proposal is ready/)
  await activate(page, page.getByRole('button', { name: 'Accept changes' }))
  await expect(page.getByTestId('continuity-announcer')).toHaveText(/Today plan accepted/)

  await activate(page, page.getByRole('link', { name: 'Start Focus' }))
  await page.waitForURL('**/focus')
  await expect(page.getByRole('heading', { name: 'Prepare your Focus' })).toBeVisible()
})

test('reduced motion removes transition duration while preserving the real surface', async ({ page }) => {
  await createAcceptedPlan(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })

  const motion = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.transition = 'transform 200ms ease'
    document.body.append(probe)
    const result = {
      preference: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      durationMs: (() => {
        const value = getComputedStyle(probe).transitionDuration
        const numericValue = Number.parseFloat(value)
        return value.endsWith('s') && !value.endsWith('ms')
          ? numericValue * 1000
          : numericValue
      })(),
    }
    probe.remove()
    return result
  })

  expect(motion.preference).toBe(true)
  expect(motion.durationMs).toBeLessThanOrEqual(0.01)
})

test('synchronization errors announce recovery without losing the draft', async ({ page }) => {
  await createAcceptedPlan(page)
  await startActiveFocus(page)

  await page.route('**/trpc/focus.updateNotes*', (route) => route.abort())
  const notes = page.getByLabel('Progress notes')
  await notes.fill('draft preserved during a temporary sync failure')
  await page.getByRole('button', { name: "I'm blocked" }).focus()
  await expect(page.getByTestId('sync-announcer')).toHaveText(/not synchronized/)
  await expect(notes).toHaveValue('draft preserved during a temporary sync failure')

  await page.unroute('**/trpc/focus.updateNotes*')
  await notes.focus()
  await page.getByRole('button', { name: "I'm blocked" }).focus()
  await expect(page.getByTestId('sync-announcer')).toHaveText(/synchronized/)
})
