import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createWorkspace(page: Page, email: string): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

async function capture(page: Page, content: string): Promise<void> {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill(content)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function createActiveProject(page: Page, thought: string): Promise<string> {
  await capture(page, thought)
  await page.goto('/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill('Shared product direction')
  await dialog.getByLabel('Why it matters').fill('Doruk and Afşin need one durable working context.')
  await dialog.getByLabel('Definition of done').fill('Both members can continue the Project without sharing personal context.')
  await dialog.getByLabel('First next action').fill('Write the shared Project brief')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  return page.url()
}

async function openTab(page: Page, name: string): Promise<void> {
  const tab = page.getByRole('tab', { name })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
}

async function createTask(page: Page, action: string): Promise<void> {
  await openTab(page, 'Work')
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill(action)
  await form.getByLabel('Definition of done').fill('The shared update is visible to both members.')
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText(action)).toBeVisible()
}

async function createPrivateNote(page: Page, title: string, content: string): Promise<void> {
  await page.goto('/notes/new')
  await page.getByLabel('Title (optional)').fill(title)
  await page.getByLabel('Content block 1').fill(content)
  await page.getByRole('button', { name: 'Save Note' }).click()
  await page.waitForFunction(() => window.location.pathname !== '/notes/new')
}

test('two members accept, synchronize, isolate private work, and revoke a shared Project', async ({
  browser,
}) => {
  const ownerEmail = uniqueEmail('doruk')
  const memberEmail = uniqueEmail('afsin')
  const ownerContext = await browser.newContext()
  const memberContext = await browser.newContext()
  const owner = await ownerContext.newPage()
  const member = await memberContext.newPage()

  try {
    await createWorkspace(owner, ownerEmail)
    await createWorkspace(member, memberEmail)
    const projectUrl = await createActiveProject(owner, 'Coordinate the shared Project')
    if (!projectUrl.includes('/projects/')) throw new Error('Project URL did not include an id.')

    const sharing = owner.getByRole('region', { name: 'Project sharing' })
    await sharing.getByLabel('Invite member email').fill(memberEmail)
    await sharing.getByRole('button', { name: 'Invite member' }).click()
    await expect(sharing.getByText('Pending invitation')).toBeVisible()
    await owner.screenshot({
      path: '.scratch/ticket-31-visual/owner-pending-1280.png',
      fullPage: true,
    })

    await member.goto('/projects')
    const invitations = member.getByRole('region', { name: 'Pending Project invitations' })
    await expect(invitations.getByText('Shared product direction')).toBeVisible()
    await expect(invitations.getByRole('button', { name: 'Accept invitation' })).toBeVisible()
    await member.setViewportSize({ width: 375, height: 812 })
    await member.screenshot({
      path: '.scratch/ticket-31-visual/member-pending-375.png',
      fullPage: true,
    })
    await member.goto(projectUrl)
    await expect(member.getByText('This Project is waiting for your acceptance.')).toBeVisible()

    await member.goto('/projects')
    await invitations.getByRole('button', { name: 'Accept invitation' }).click()
    await expect(invitations.getByRole('button', { name: 'Accept invitation' })).toHaveCount(0)
    await member.goto(projectUrl)
    await expect(member.getByRole('heading', { name: 'Shared product direction' })).toBeVisible()
    await expect(member.getByText('This Project is shared with you.')).toBeVisible()
    await expect(member.getByRole('link', { name: 'Prepare Focus' })).toHaveCount(0)
    await member.setViewportSize({ width: 1280, height: 900 })
    await member.screenshot({
      path: '.scratch/ticket-31-visual/member-active-1280.png',
      fullPage: true,
    })

    await createTask(owner, 'Document the shared decision')
    await member.reload()
    await openTab(member, 'Work')
    await expect(member.getByText('Document the shared decision')).toBeVisible()
    await openTab(member, 'Activity')
    await expect(member.getByText(/Task created/)).toBeVisible()

    await createPrivateNote(member, 'Afşin private context', 'This stays in Afşin personal Notes.')
    await owner.goto('/notes')
    await expect(owner.getByText('Afşin private context')).toHaveCount(0)
    await createPrivateNote(owner, 'Doruk private context', 'This stays in Doruk personal Notes.')
    await member.goto(projectUrl)
    await openTab(member, 'Notes & files')
    await expect(member.getByText('Doruk private context')).toHaveCount(0)

    await owner.goto(projectUrl)
    await owner.getByRole('region', { name: 'Project sharing' })
      .getByRole('button', { name: 'Remove member' }).click()
    await expect(owner.getByText('Membership removed')).toBeVisible()
    await member.goto(projectUrl)
    await expect(member.getByText('This shared Project is no longer available to you.')).toBeVisible()
    await member.screenshot({
      path: '.scratch/ticket-31-visual/member-revoked-1280.png',
      fullPage: true,
    })
    await member.goto('/notes')
    await expect(member.getByText('Afşin private context')).toHaveCount(1)
  } finally {
    await ownerContext.close()
    await memberContext.close()
  }
})
