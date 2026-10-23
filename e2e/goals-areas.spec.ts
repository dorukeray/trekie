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

async function createWorkspace(page: Page, label: string) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail(label))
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

async function createActiveProject(page: Page, thought: string) {
  await page.goto('/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill('A concrete result should advance the Goal.')
  await dialog.getByLabel('Definition of done').fill('The Project result and relationship remain inspectable.')
  await dialog.getByLabel('First next action').fill('Write the first Goal evidence')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

test('creates hierarchy, links a Project, derives evidence, isolates Today, and preserves work on lifecycle changes', async ({ page }) => {
  const goalResult = 'Ship a calm continuity system'
  const areaName = 'Trekie product'
  const projectResult = 'Define the Goal evidence flow'

  await createWorkspace(page, 'goals-areas')

  await page.goto('/goals')
  await expect(page.getByRole('heading', { name: 'Goals' })).toBeVisible()
  await expect(page.getByText('No Goals yet.')).toBeVisible()

  await page.goto('/areas')
  await page.getByRole('button', { name: 'New Area' }).click()
  await page.getByLabel('Area name').fill(areaName)
  await page.getByLabel('Area description').fill('Product decisions and durable work.')
  await page.getByRole('button', { name: 'Create Area' }).click()
  await expect(page.getByRole('link', { name: areaName })).toBeVisible()

  await page.goto('/goals')
  await page.getByRole('button', { name: 'New Goal' }).click()
  await page.getByLabel('Area').selectOption({ label: areaName })
  await page.getByLabel('Desired result').fill(goalResult)
  await page.getByLabel('Why it matters').fill('The Area needs a visible direction.')
  await page.getByLabel('Time horizon').fill('This year')
  await page.getByLabel('Success criteria').fill('The Goal has linked Project evidence.')
  await page.getByRole('button', { name: 'Create Goal' }).click()
  await expect(page.getByRole('link', { name: goalResult })).toBeVisible()

  await capture(page, projectResult)
  await createActiveProject(page, projectResult)
  const projectUrl = page.url()

  await page.getByRole('region', { name: 'Goals and Areas' }).getByLabel('Goal').selectOption({ label: goalResult })
  await page.getByRole('region', { name: 'Goals and Areas' }).getByRole('button', { name: 'Save hierarchy links' }).click()
  await expect(page.getByText(`Area: ${areaName} (inherited through Goal)`)).toBeVisible()

  await page.goto('/goals')
  await expect(page.getByText('0 of 1 linked Projects completed')).toBeVisible()
  await expect(page.getByText(projectResult)).toBeVisible()

  for (const viewport of [
    { name: '375', width: 375, height: 812 },
    { name: '768', width: 768, height: 900 },
    { name: '1280', width: 1280, height: 900 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/goals')
    await expect(page.getByRole('heading', { name: 'Goals' })).toBeVisible()
    await page.screenshot({ path: `.scratch/ticket-24-visual/goals-${viewport.name}.png`, fullPage: true })
    await page.goto('/areas')
    await expect(page.getByRole('heading', { name: 'Areas' })).toBeVisible()
    await page.screenshot({ path: `.scratch/ticket-24-visual/areas-${viewport.name}.png`, fullPage: true })
    await page.goto(projectUrl)
    await expect(page.getByRole('heading', { name: 'Current state' })).toBeVisible()
    await page.screenshot({ path: `.scratch/ticket-24-visual/project-${viewport.name}.png`, fullPage: true })
  }

  await page.goto('/goals')
  const goalLink = page.getByRole('link', { name: goalResult })
  const goalUrl = await goalLink.getAttribute('href')
  expect(goalUrl).toBeTruthy()

  await page.goto('/areas')
  const areaLink = page.getByRole('link', { name: areaName })
  const areaUrl = await areaLink.getAttribute('href')
  expect(areaUrl).toBeTruthy()

  await page.goto('/today')
  await expect(page.getByText(goalResult)).toHaveCount(0)
  await expect(page.getByText(areaName)).toHaveCount(0)

  await page.goto(goalUrl ?? '/goals/missing')
  await page.getByRole('button', { name: 'Pause Goal' }).click()
  await expect(page.getByText('Paused')).toBeVisible()

  await page.goto(areaUrl ?? '/areas/missing')
  await page.getByRole('button', { name: 'Archive Area' }).click()
  await expect(page.getByText('Archived')).toBeVisible()

  await page.goto(projectUrl)
  await expect(page.getByText('Active')).toBeVisible()
  await expect(page.getByText('Write the first Goal evidence')).toBeVisible()
  const hierarchy = page.getByRole('region', { name: 'Goals and Areas' })
  await hierarchy.getByLabel('Direct Area').selectOption({ label: areaName })
  await hierarchy.getByRole('button', { name: 'Save hierarchy links' }).click()
  await expect(page.getByText(`Area: ${areaName} (direct Project relation)`)).toBeVisible()
  await hierarchy.getByLabel('Direct Area').selectOption({ label: 'No direct Area' })
  await hierarchy.getByRole('button', { name: 'Save hierarchy links' }).click()
  await expect(page.getByText('inherited through Goal')).toBeVisible()
})

test('keeps hierarchy empty, missing, and validation recovery states inspectable', async ({ page }) => {
  await createWorkspace(page, 'goals-areas-empty')

  await page.goto('/goals')
  await expect(page.getByText('No Goals yet.')).toBeVisible()
  await page.getByRole('button', { name: 'New Goal' }).click()
  await page.getByRole('button', { name: 'Create Goal' }).click()
  await expect(page.getByRole('alert')).toContainText('Describe the result')
  await expect(page.getByLabel('Desired result')).toBeVisible()

  await page.goto('/areas')
  await expect(page.getByText('No Areas yet.')).toBeVisible()
  await page.getByRole('button', { name: 'New Area' }).click()
  await page.getByRole('button', { name: 'Create Area' }).click()
  await expect(page.getByRole('alert')).toContainText('Give this Area a name')
  await expect(page.getByLabel('Area name')).toBeVisible()

  await page.goto('/goals/00000000-0000-0000-0000-000000000000')
  await expect(page.getByText('This Goal could not be found.')).toBeVisible()
  await page.goto('/areas/00000000-0000-0000-0000-000000000000')
  await expect(page.getByText('This Area could not be found.')).toBeVisible()
})
