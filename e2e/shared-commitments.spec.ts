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

async function createActiveProject(page: Page): Promise<string> {
  await capture(page, 'Coordinate a shared commitment')
  await page.goto('/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: 'Coordinate a shared commitment' })
    .getByRole('button', { name: 'Turn into Project' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill('Shared commitment seam')
  await dialog.getByLabel('Why it matters').fill('Both members need one shared commitment record.')
  await dialog.getByLabel('Definition of done').fill('The shared commitment is explicit and reviewable.')
  await dialog.getByLabel('First next action').fill('Review the shared commitment')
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

async function createTask(page: Page): Promise<void> {
  await openTab(page, 'Work')
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill('Review the shared commitment')
  await form.getByLabel('Definition of done').fill('Both members can inspect the accepted shared state.')
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText('Review the shared commitment')).toBeVisible()
}

async function inviteAndAccept(owner: Page, member: Page, projectUrl: string, memberEmail: string): Promise<void> {
  const sharing = owner.getByRole('region', { name: 'Project sharing' })
  await sharing.getByLabel('Invite member email').fill(memberEmail)
  await sharing.getByRole('button', { name: 'Invite member' }).click()
  await expect(sharing.getByText('Pending invitation')).toBeVisible()

  await member.goto('/projects')
  const invitations = member.getByRole('region', { name: 'Pending Project invitations' })
  await expect(invitations.getByRole('button', { name: 'Accept invitation' })).toBeVisible()
  await invitations.getByRole('button', { name: 'Accept invitation' }).click()
  await expect(invitations.getByRole('button', { name: 'Accept invitation' })).toHaveCount(0)
  await member.goto(projectUrl)
  await expect(member.getByText('This Project is shared with you.')).toBeVisible()
}

async function proposeAssignment(owner: Page, memberLocalPart: string): Promise<void> {
  await openTab(owner, 'Coordination')
  const panel = owner.getByRole('region', { name: 'Shared coordination' })
  await panel.getByLabel('Proposed shared field').selectOption('assignment')
  await panel.getByLabel('Assignee').selectOption({ label: memberLocalPart })
  await panel.getByRole('button', { name: 'Propose shared change' }).click()
  await expect(panel.getByText(/accepted Task stays unchanged/i)).toBeVisible()
  await expect(panel.getByText(/assignment · proposed ·/)).toBeVisible()
}

async function proposeDeadline(page: Page, value: string): Promise<void> {
  await page.reload()
  await openTab(page, 'Coordination')
  const panel = page.getByRole('region', { name: 'Shared coordination' })
  await panel.getByLabel('Proposed shared field').selectOption('deadline')
  await panel.getByLabel('Deadline').fill(value)
  await panel.getByRole('button', { name: 'Propose shared change' }).click()
}

test('two-account shared commitment proposals preserve private state and resolve conflicts explicitly', async ({ browser }) => {
  const ownerEmail = uniqueEmail('owner')
  const memberEmail = uniqueEmail('member')
  const memberLocalPart = memberEmail.split('@')[0]
  const ownerContext = await browser.newContext()
  const memberContext = await browser.newContext()
  const owner = await ownerContext.newPage()
  const member = await memberContext.newPage()

  try {
    await createWorkspace(owner, ownerEmail)
    await createWorkspace(member, memberEmail)
    const projectUrl = await createActiveProject(owner)
    await createTask(owner)
    await inviteAndAccept(owner, member, projectUrl, memberEmail)

    await proposeAssignment(owner, memberLocalPart)
    await expect(owner.getByRole('button', { name: 'Approve shared change' })).toHaveCount(0)

    await member.goto(projectUrl)
    await openTab(member, 'Coordination')
    const memberPanel = member.getByRole('region', { name: 'Shared coordination' })
    await expect(memberPanel.getByText(/Personal Today, capacity, Focus notes/i)).toBeVisible()
    await memberPanel.getByRole('button', { name: 'Approve shared change' }).click()
    await expect(memberPanel.getByText(/Accepted state/)).toBeVisible()

    await owner.reload()
    await openTab(owner, 'Coordination')
    const ownerPanel = owner.getByRole('region', { name: 'Shared coordination' })
    await expect(ownerPanel.getByText(`Affected: ${memberLocalPart}`)).toBeVisible()
    await expect(ownerPanel.getByText(/assignment · approved ·/)).toBeVisible()
    await owner.screenshot({ path: '.scratch/ticket-32-visual/owner-assignment-1280.png', fullPage: true })
    await owner.setViewportSize({ width: 768, height: 900 })
    await owner.screenshot({ path: '.scratch/ticket-32-visual/owner-assignment-768.png', fullPage: true })
    await owner.setViewportSize({ width: 1280, height: 900 })

    await proposeDeadline(owner, '2030-01-15')
    await member.reload()
    await openTab(member, 'Coordination')
    await member.getByRole('region', { name: 'Shared coordination' }).getByRole('button', { name: 'Reject shared change' }).last().click()
    await expect(member.getByText('Accepted shared state unchanged.')).toBeVisible()

    await proposeDeadline(owner, '2030-02-15')
    await proposeDeadline(owner, '2030-03-15')
    await member.reload()
    await openTab(member, 'Coordination')
    const pendingButtons = member.getByRole('region', { name: 'Shared coordination' }).getByRole('button', { name: 'Approve shared change' })
    await expect(pendingButtons).toHaveCount(2)
    await pendingButtons.first().click()
    await expect(pendingButtons).toHaveCount(1)
    await pendingButtons.first().click()
    await expect(member.getByText(/This Task changed while the proposal was pending/)).toBeVisible()
    await expect(member.getByRole('region', { name: 'Accepted state' })).toBeVisible()
    await expect(member.getByRole('region', { name: 'Proposed state' })).toBeVisible()
    await member.setViewportSize({ width: 375, height: 900 })
    await member.screenshot({ path: '.scratch/ticket-32-visual/member-conflict-375.png', fullPage: true })
    await member.getByRole('button', { name: 'Apply proposed state' }).click()
    await expect(member.getByText(/Applied the proposed shared/i)).toBeVisible()

    await member.goto('/notes/new')
    await member.getByLabel('Title (optional)').fill('Private member context')
    await member.getByLabel('Content block 1').fill('Private capacity and Focus evidence stay personal.')
    await member.getByRole('button', { name: 'Save Note' }).click()
    await member.waitForFunction(() => window.location.pathname !== '/notes/new')
    await owner.goto('/notes')
    await expect(owner.getByText('Private member context')).toHaveCount(0)
  } finally {
    await ownerContext.close()
    await memberContext.close()
  }
})
