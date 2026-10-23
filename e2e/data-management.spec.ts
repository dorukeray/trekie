import { expect, test, type Page } from '@playwright/test'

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

async function createSharedProject(page: Page): Promise<string> {
  const thought = 'Coordinate the export-safe shared Project'
  await capture(page, thought)
  await page.goto('/inbox')
  await page.getByRole('list', { name: 'Captured thoughts' }).getByRole('listitem').filter({ hasText: thought }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill('Export-safe shared Project')
  await dialog.getByLabel('Why it matters').fill('Prove ownership and shared history survive portability controls.')
  await dialog.getByLabel('Definition of done').fill('Both members can inspect the shared Project without private context leaking.')
  await dialog.getByLabel('First next action').fill('Inspect the attributable export')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  return page.url()
}

test('exports shared attribution without private leakage and keeps deletion recoverable', async ({ browser }) => {
  test.setTimeout(60_000)
  const ownerEmail = uniqueEmail('export-owner')
  const memberEmail = uniqueEmail('export-member')
  const ownerContext = await browser.newContext()
  const memberContext = await browser.newContext()
  const owner = await ownerContext.newPage()
  const member = await memberContext.newPage()

  try {
    await createWorkspace(owner, ownerEmail)
    await createWorkspace(member, memberEmail)
    const projectUrl = await createSharedProject(owner)

    const sharing = owner.getByRole('region', { name: 'Project sharing' })
    await sharing.getByLabel('Invite member email').fill(memberEmail)
    await sharing.getByRole('button', { name: 'Invite member' }).click()
    await member.goto('/projects')
    const invitations = member.getByRole('region', { name: 'Pending Project invitations' })
    await invitations.getByRole('button', { name: 'Accept invitation' }).click()
    await member.goto(projectUrl)
    await expect(member.getByText('This Project is shared with you.')).toBeVisible()

    await owner.goto('/notes/new')
    await owner.getByLabel('Title (optional)').fill('Owner private context')
    await owner.getByLabel('Content block 1').fill('This private note must never appear in the member export.')
    await owner.getByRole('button', { name: 'Save Note' }).click()
    await expect(owner.getByRole('heading', { name: 'Owner private context' })).toBeVisible()
    await capture(owner, 'Owner content for recoverable deletion')

    await owner.goto('/export')
    await expect(owner.getByRole('heading', { name: 'Export or delete your Trekie data' })).toBeVisible()
    await expect(owner.getByText('Trekie JSON v1')).toBeVisible()
    await expect(owner.getByText('project memberships', { exact: false })).toBeVisible()
    await expect(owner.getByText(/Shared scope.*1 Project/)).toBeVisible()
    await owner.screenshot({ path: '.scratch/ticket-29-visual/export-desktop.png', fullPage: true })
    await owner.setViewportSize({ width: 375, height: 812 })
    await owner.screenshot({ path: '.scratch/ticket-29-visual/export-mobile.png', fullPage: true })
    await owner.setViewportSize({ width: 1280, height: 900 })
    const ownerDownloadPromise = owner.waitForEvent('download')
    await owner.getByRole('button', { name: 'Start and download export' }).click()
    const ownerDownload = await ownerDownloadPromise
    const ownerStream = await ownerDownload.createReadStream()
    if (!ownerStream) throw new Error('The owner export did not expose a readable result.')
    const ownerChunks: Buffer[] = []
    for await (const chunk of ownerStream) ownerChunks.push(Buffer.from(chunk))
    const ownerExport = Buffer.concat(ownerChunks).toString('utf8')
    expect(ownerExport).toContain('projectMemberships')
    expect(ownerExport).toContain('Export-safe shared Project')
    expect(ownerExport).toContain('Owner private context')
    expect(ownerExport).toContain('sharedProjectIds')
    await expect(owner.getByRole('status')).toContainText('Export complete')

    await member.goto('/export')
    await expect(member.getByText(/Shared scope.*1 Project/)).toBeVisible()
    await expect(member.getByText('Owner private context')).toHaveCount(0)
    const memberDownloadPromise = member.waitForEvent('download')
    await member.getByRole('button', { name: 'Start and download export' }).click()
    const memberDownload = await memberDownloadPromise
    const memberStream = await memberDownload.createReadStream()
    if (!memberStream) throw new Error('The member export did not expose a readable result.')
    const memberChunks: Buffer[] = []
    for await (const chunk of memberStream) memberChunks.push(Buffer.from(chunk))
    const memberExport = Buffer.concat(memberChunks).toString('utf8')
    expect(memberExport).toContain('projectMemberships')
    expect(memberExport).toContain('Export-safe shared Project')
    expect(memberExport).not.toContain('Owner private context')

    await owner.goto('/export')
    const target = owner.getByRole('listitem').filter({ hasText: 'Owner content for recoverable deletion' })
    await target.getByRole('button', { name: 'Move to Recently deleted' }).click()
    const recoverDialog = owner.getByRole('dialog', { name: 'Move private content to Recently deleted?' })
    await owner.screenshot({ path: '.scratch/ticket-29-visual/recoverable-dialog.png', fullPage: true })
    await recoverDialog.getByLabel(/Type MOVE TO RECENTLY DELETED/).fill('MOVE TO RECENTLY DELETED')
    await recoverDialog.getByRole('button', { name: 'Move to Recently deleted' }).click()
    await expect(owner.getByRole('status')).toContainText('moved to Recently deleted')
    const deleted = owner.getByRole('listitem').filter({ hasText: 'Owner content for recoverable deletion' })
    await expect(deleted.getByText('Recoverable', { exact: true })).toBeVisible()
    await deleted.getByRole('button', { name: 'Restore' }).click()
    await expect(owner.getByRole('status')).toContainText('restored')

    const restoredTarget = owner.getByRole('listitem').filter({ hasText: 'Owner content for recoverable deletion' })
    await restoredTarget.getByRole('button', { name: 'Move to Recently deleted' }).click()
    await owner.getByRole('dialog', { name: 'Move private content to Recently deleted?' }).getByLabel(/Type MOVE TO RECENTLY DELETED/).fill('MOVE TO RECENTLY DELETED')
    await owner.getByRole('dialog', { name: 'Move private content to Recently deleted?' }).getByRole('button', { name: 'Move to Recently deleted' }).click()
    const permanent = owner.getByRole('listitem').filter({ hasText: 'Owner content for recoverable deletion' })
    await permanent.getByRole('button', { name: 'Delete permanently' }).click()
    const permanentDialog = owner.getByRole('dialog', { name: 'Delete permanently?' })
    await owner.screenshot({ path: '.scratch/ticket-29-visual/permanent-dialog.png', fullPage: true })
    await permanentDialog.getByLabel(/Type DELETE FOREVER/).fill('DELETE FOREVER')
    await permanentDialog.getByRole('button', { name: 'Delete forever' }).click()
    await expect(owner.getByRole('status')).toContainText('permanently deleted')

    await owner.getByRole('button', { name: 'Request account deletion' }).click()
    const accountDialog = owner.getByRole('dialog', { name: 'Schedule account deletion' })
    await owner.screenshot({ path: '.scratch/ticket-29-visual/account-dialog.png', fullPage: true })
    await accountDialog.getByLabel(/Type DELETE MY ACCOUNT/).fill('DELETE MY ACCOUNT')
    await accountDialog.getByRole('button', { name: 'Schedule deletion' }).click()
    await expect(owner.getByText('Deletion scheduled for')).toBeVisible()
    await owner.getByRole('button', { name: 'Cancel account deletion' }).click()
    await expect(owner.getByRole('status')).toContainText('Account deletion cancelled')
    await owner.getByRole('button', { name: 'Request account deletion' }).click()
    await owner.getByRole('dialog', { name: 'Schedule account deletion' }).getByLabel(/Type DELETE MY ACCOUNT/).fill('DELETE MY ACCOUNT')
    await owner.getByRole('dialog', { name: 'Schedule account deletion' }).getByRole('button', { name: 'Schedule deletion' }).click()
    await expect(owner.getByText('Deletion scheduled for')).toBeVisible()
    await owner.getByRole('button', { name: 'Delete account now' }).click()
    const accountNowDialog = owner.getByRole('dialog', { name: 'Delete account now?' })
    await accountNowDialog.getByLabel(/Type DELETE MY ACCOUNT NOW/).fill('DELETE MY ACCOUNT NOW')
    await accountNowDialog.getByRole('button', { name: 'Delete my account now' }).click()
    await owner.waitForURL('**/signin')
    await member.goto(projectUrl)
    await expect(member.getByText('This Project is shared with you.')).toBeVisible()
  } finally {
    await ownerContext.close()
    await memberContext.close()
  }
})
