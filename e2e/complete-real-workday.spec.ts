import { expect, test, type Page } from '@playwright/test'

/** Ticket 42 — the final real-workday seam over the completed V1 slices. */

const PASSWORD = 'a-good-password'

const FIXTURE = {
  result: 'finalize Trekie product architecture',
  definition:
    'The start, active, blocked, close, and resume states have explicit inputs, actions, and transitions.',
  direction: 'The product needs one coherent architecture to build on.',
  intendedOutput: 'A decision on the Focus interaction',
  progressSummary: 'meaningful progress',
  remainingIssue: 'scope is unclear',
  nextAction: 'specify blocked-session interventions',
  restartSummary: 'reopen the Focus interaction decision',
}

function uniqueEmail(): string {
  return `ticket-42-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function hideDevTools(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.querySelector('[data-testid="react-grab-overlay"]')?.remove()
  })
}

async function completeOnboarding(page: Page): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')

  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByLabel('The result you want').fill(FIXTURE.result)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Definition of done').fill(FIXTURE.definition)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: 'None today' }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Why this work matters now').fill(FIXTURE.direction)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radio', { name: /^Normal/ }).check()
  await page.getByRole('radio', { name: 'Unclear scope' }).check()
  await page.getByRole('radio', { name: 'Morning' }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Skip import and continue' }).click()

  await page.getByRole('button', { name: 'Build my first plan' }).click()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan and prepare Focus' }).click()
  await page.waitForURL('**/focus')
}

test('onboarding to next Focus preserves a real workday across the continuity loop', async ({
  page,
}) => {
  await completeOnboarding(page)

  await expect(page.getByRole('heading', { name: 'Prepare your Focus' })).toBeVisible()
  await expect(page.getByLabel('First action')).not.toHaveValue('')
  await page.getByLabel('Intended output').fill(FIXTURE.intendedOutput)
  await page.getByRole('radio', { name: '10 min' }).check()
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('heading', { name: FIXTURE.intendedOutput })).toBeVisible()

  await page.getByRole('button', { name: "I'm blocked" }).click()
  const blocked = page.getByRole('region', { name: 'Blocked Focus' })
  await expect(blocked).toBeVisible()
  await expect(blocked.getByText('What is blocking you?', { exact: true })).toBeVisible()
  await blocked.getByRole('radio', { name: 'Unclear scope' }).check({ force: true })
  await page.getByRole('button', { name: 'Classify blocker' }).click()
  await expect(page.getByText(/unresolved decision/i)).toBeVisible()
  await page.getByRole('button', { name: 'Use this intervention' }).click()
  await expect(page.getByText(/intervention was applied/i)).toBeVisible()

  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'How did it go?' })).toBeVisible()
  await page.getByRole('radio', { name: 'Meaningful progress' }).check({ force: true })
  await page.getByLabel('Progress summary').fill(FIXTURE.progressSummary)
  await page.getByLabel('Remaining issue').fill(FIXTURE.remainingIssue)
  await page.getByLabel('Next action').fill(FIXTURE.nextAction)
  await page.getByLabel('Restart summary').fill(FIXTURE.restartSummary)
  await page.getByRole('button', { name: 'Save and close' }).click()

  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(FIXTURE.progressSummary, { exact: true })).toBeVisible()
  await expect(page.getByText(FIXTURE.remainingIssue, { exact: true })).toBeVisible()
  await expect(page.getByText(FIXTURE.nextAction, { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(FIXTURE.restartSummary, { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Return to Today' }).click()
  await page.waitForURL('**/today')
  await page.getByRole('button', { name: 'Rebuild', exact: true }).click()
  await page.getByRole('radio', { name: 'My capacity changed' }).check()
  await page.getByPlaceholder('e.g. I have a meeting').fill('The blocked session changed capacity')
  await page.getByRole('radio', { name: /^Reduced / }).check()
  await page.getByRole('button', { name: 'Propose revision' }).click()
  await expect(page.getByText('Proposed revision')).toBeVisible()

  // The accepted plan is still visible while the consequential proposal waits
  // for approval; this is the final integration seam's no-silent-mutation proof.
  const proposal = page.getByRole('region', { name: 'Replanned proposal' })
  await expect(proposal.getByText('Accepted', { exact: true })).toBeVisible()
  await expect(proposal.getByText('Normal capacity', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Accept changes' }).click()
  await expect(
    page.getByText('Accepted plan · Reduced capacity', { exact: false }),
  ).toBeVisible()

  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(FIXTURE.nextAction, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Prepare next Focus' }).click()
  await expect(page.getByRole('heading', { name: 'Prepare your Focus' })).toBeVisible()
  await expect(page.getByLabel('First action')).toHaveValue(FIXTURE.nextAction)

  for (const viewport of [375, 768, 1280]) {
    await page.setViewportSize({ width: viewport, height: 900 })
    await hideDevTools(page)
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      )
      .toBe(true)
    await page.screenshot({
      path: `.omo/evidence/ticket-42/visual/canonical-next-focus-${viewport}.png`,
      fullPage: true,
    })
  }
})
