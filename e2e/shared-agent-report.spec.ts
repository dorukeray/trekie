import { expect, test, type Page } from '@playwright/test'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'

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
  await page.getByRole('button', { name: 'Set this up later' }).click()
  await page.waitForURL('**/today')
}

async function createSharedProject(page: Page): Promise<string> {
  const thought = 'Coordinate the shared product direction'
  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill(thought)
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.goto('/inbox')
  await page.getByRole('listitem').filter({ hasText: thought }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill('Shared product direction')
  await dialog.getByLabel('Why it matters').fill('Both members need one durable working context.')
  await dialog.getByLabel('Definition of done').fill('Both members can continue the shared product direction without private workspace leakage.')
  await dialog.getByLabel('First next action').fill('Document the shared product direction')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  return page.url()
}

async function acceptInvitation(page: Page): Promise<void> {
  await page.goto('/projects')
  const invitations = page.getByRole('region', { name: 'Pending Project invitations' })
  await invitations.getByRole('button', { name: 'Accept invitation' }).click()
}

async function createSharedTask(page: Page, projectUrl: string): Promise<string> {
  const action = 'Review shared agent consequence'
  await page.goto(projectUrl)
  await page.getByRole('tab', { name: 'Work' }).click()
  await page.getByRole('button', { name: 'Create task' }).click()
  const form = page.locator('form').filter({ hasText: 'Action' })
  await form.getByLabel('Action').fill(action)
  await form.getByLabel('Definition of done').fill('A member explicitly reviews the shared agent proposal.')
  await form.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByText(action)).toBeVisible()
  return action
}

async function createPrivateNote(page: Page, title: string): Promise<void> {
  await page.goto('/notes/new')
  await page.getByLabel('Title (optional)').fill(title)
  await page.getByLabel('Content block 1').fill(`${title} must remain private.`)
  await page.getByRole('button', { name: 'Save Note' }).click()
  await page.waitForFunction(() => window.location.pathname !== '/notes/new')
}

type JsonRpcResponse = {
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isJsonRpcResponse(value: unknown): value is JsonRpcResponse {
  return isRecord(value) && value.jsonrpc === '2.0' && ('id' in value)
}

class LocalMcpClient {
  private readonly process: ChildProcessWithoutNullStreams
  private readonly pending = new Map<string | number, (response: JsonRpcResponse) => void>()
  private readonly rejected = new Map<string | number, (error: Error) => void>()
  private buffer = ''
  private nextId = 1

  constructor(credential: string) {
    this.process = spawn('bun', ['--cwd', 'api', 'src/mcp/stdio.ts'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        TREKIE_MCP_CREDENTIAL: credential,
        TREKIE_MCP_CLIENT_VERSION: 'playwright-shared-agent-report/1',
      },
    })
    this.process.stdout.on('data', (chunk: Buffer) => {
      this.buffer += chunk.toString()
      while (true) {
        const newline = this.buffer.indexOf('\n')
        if (newline < 0) break
        const line = this.buffer.slice(0, newline).trim()
        this.buffer = this.buffer.slice(newline + 1)
        if (!line) continue
        const parsed: unknown = JSON.parse(line)
        if (!isJsonRpcResponse(parsed)) throw new Error('Local MCP returned an invalid JSON-RPC response.')
        const response = parsed
        const resolve = this.pending.get(response.id)
        if (!resolve) continue
        this.pending.delete(response.id)
        this.rejected.delete(response.id)
        resolve(response)
      }
    })
    this.process.on('exit', () => {
      for (const reject of this.rejected.values()) reject(new Error('Local MCP process exited.'))
      this.pending.clear()
      this.rejected.clear()
    })
  }

  request(method: string, params?: Record<string, unknown>): Promise<JsonRpcResponse> {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, resolve)
      this.rejected.set(id, reject)
      this.process.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) })}\n`)
    })
  }

  notify(method: string): void {
    this.process.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`)
  }

  async close(): Promise<void> {
    this.process.stdin.end()
    if (!this.process.killed) this.process.kill()
  }
}

async function pairMemberAgent(page: Page, memberEmail: string): Promise<string> {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  await expect(dialog.getByLabel('Owning member')).toHaveValue(memberEmail)
  await dialog.getByLabel('Device').fill('Member shared-project device')
  await dialog.getByLabel('Allowed repository roots').fill(process.cwd())
  await dialog.getByLabel(/I understand this connection receives only durable receipt information/).check()
  await dialog.getByRole('button', { name: 'Generate submission-only connection' }).click()
  const credential = await dialog.getByTestId('agent-credential').textContent()
  if (!credential) throw new Error('Member pairing did not return the one-time credential.')
  await dialog.getByRole('button', { name: 'Done' }).click()
  return credential
}

function sharedCompletedReport(): Record<string, unknown> {
  return {
    summary: 'Completed the shared product direction and verified the shared Project continuation.',
    work_kinds: ['implementation'],
    completion: 'completed',
    changes: [{
      summary: 'Documented the shared product direction for both members.',
      kind: 'behavior',
      affected_refs: ['docs/shared-project-direction.md'],
    }],
    verification: [{
      method: 'test',
      result: 'passed',
      summary: 'The shared Project continuation seam passes.',
      evidence_refs: ['e2e/shared-agent-report.spec.ts'],
    }],
  }
}

async function submit(client: LocalMcpClient): Promise<string> {
  const response = await client.request('tools/call', {
    name: 'trekie_submit_work_report',
    arguments: sharedCompletedReport(),
    _meta: { 'trekie/idempotency-key': `shared-project-${randomUUID()}` },
  })
  expect(response.error).toBeUndefined()
  if (!isRecord(response.result) || !isRecord(response.result.structuredContent)) {
    throw new Error('The Work Report response did not contain a structured receipt.')
  }
  const receipt = response.result.structuredContent
  expect(receipt).toMatchObject({ accepted: true, duplicate: false })
  expect(Object.keys(receipt).sort()).toEqual(['accepted', 'duplicate', 'report_id'])
  return String(receipt.report_id)
}

async function openAgentReports(page: Page, projectUrl: string): Promise<void> {
  await page.goto(projectUrl)
  const tab = page.getByRole('tab', { name: 'Agent reports' })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
}

test('shares correlated agent work with provenance, private isolation, approval governance, and revocation', async ({ browser }) => {
  const ownerEmail = uniqueEmail('shared-owner')
  const memberEmail = uniqueEmail('shared-member')
  const ownerContext = await browser.newContext()
  const memberContext = await browser.newContext()
  const owner = await ownerContext.newPage()
  const member = await memberContext.newPage()
  let client: LocalMcpClient | null = null

  try {
    await createWorkspace(owner, ownerEmail)
    await createWorkspace(member, memberEmail)
    const projectUrl = await createSharedProject(owner)

    const sharing = owner.getByRole('region', { name: 'Project sharing' })
    await sharing.getByLabel('Invite member email').fill(memberEmail)
    await sharing.getByRole('button', { name: 'Invite member' }).click()
    await expect(sharing.getByText('Pending invitation')).toBeVisible()
    await acceptInvitation(member)
    await member.goto(projectUrl)
    await expect(member.getByRole('heading', { name: 'Shared product direction' })).toBeVisible()
    const taskAction = await createSharedTask(owner, projectUrl)
    await openAgentReports(member, projectUrl)
    await expect(member.getByText('No shared agent Reports have been correlated to this Project yet.')).toBeVisible()

    await createPrivateNote(member, 'Member private workspace marker')
    const credential = await pairMemberAgent(member, memberEmail)
    await owner.goto('/settings')
    await expect(owner.getByText('No coding agents are paired yet')).toBeVisible()

    client = new LocalMcpClient(credential)
    const initialized = await client.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'playwright-shared-agent-report', version: '1' },
    })
    expect(initialized.error).toBeUndefined()
    client.notify('notifications/initialized')
    const reportId = await submit(client)

    await member.goto(projectUrl)
    await member.getByRole('tab', { name: 'Work' }).click()
    await expect(member.getByText(taskAction)).toBeVisible()
    await expect(member.getByText('Planned', { exact: true })).toBeVisible()
    await openAgentReports(member, projectUrl)
    const memberReport = member.getByTestId(`shared-agent-report-${reportId}`)
    await expect(memberReport).toContainText(memberEmail)
    await expect(memberReport).toContainText('Codex')
    await expect(memberReport).toContainText('Member shared-project device')
    await expect(memberReport).toContainText(process.cwd())
    await expect(memberReport).toContainText('Original Work Report (immutable)')
    await expect(memberReport).toContainText('Shared Trekie interpretation')
    await expect(memberReport).toContainText('Proposal · presented')
    await expect(memberReport).toContainText('Approval is required before any assignment or shared commitment changes')
    await expect(memberReport).not.toContainText('Member private workspace marker')
    await expect(member.getByText('Last Focus session')).toHaveCount(0)
    await expect(member.getByRole('heading', { name: 'Active' })).toHaveCount(0)

    await member.route('**/trpc/agentMcp.getProjectReports*', (route) => route.abort())
    await member.reload()
    await member.getByRole('tab', { name: 'Agent reports' }).click()
    await expect(member.getByRole('alert')).toContainText('Shared agent Reports could not be loaded')
    await member.unroute('**/trpc/agentMcp.getProjectReports*')
    await member.getByRole('button', { name: 'Retry shared Reports' }).click()
    await expect(memberReport).toBeVisible()

    await memberReport.scrollIntoViewIfNeeded()
    await member.setViewportSize({ width: 1280, height: 900 })
    await memberReport.scrollIntoViewIfNeeded()
    await member.screenshot({ path: '.scratch/ticket-36-visual/shared-reports-1280.png', fullPage: false })
    await member.setViewportSize({ width: 768, height: 900 })
    await memberReport.scrollIntoViewIfNeeded()
    await member.screenshot({ path: '.scratch/ticket-36-visual/shared-reports-768.png', fullPage: false })
    await member.setViewportSize({ width: 375, height: 900 })
    await memberReport.scrollIntoViewIfNeeded()
    await member.screenshot({ path: '.scratch/ticket-36-visual/shared-reports-375.png', fullPage: false })

    await openAgentReports(owner, projectUrl)
    const ownerReport = owner.getByTestId(`shared-agent-report-${reportId}`)
    await expect(ownerReport).toContainText(memberEmail)
    await expect(ownerReport).toContainText('Proposal · presented')
    await expect(owner.getByText('Member private workspace marker')).toHaveCount(0)
    await owner.getByRole('tab', { name: 'Work' }).click()
    await expect(owner.getByText(taskAction)).toBeVisible()
    await expect(owner.getByText('Planned', { exact: true })).toBeVisible()
    await expect(owner.getByText('Active', { exact: true })).toBeVisible()

    await owner.getByRole('region', { name: 'Project sharing' }).getByRole('button', { name: 'Remove member' }).click()
    await expect(owner.getByText('Membership removed')).toBeVisible()
    await openAgentReports(owner, projectUrl)
    await expect(owner.getByTestId(`shared-agent-report-${reportId}`)).toBeVisible()

    await member.goto(projectUrl)
    await expect(member.getByText('This shared Project is no longer available to you.')).toBeVisible()
    await expect(member.getByRole('tab', { name: 'Agent reports' })).toHaveCount(0)
    await member.goto('/settings')
    await expect(member.getByTestId(`agent-report-${reportId}`)).toContainText('Original Work Report (immutable)')
  } finally {
    await client?.close()
    await ownerContext.close()
    await memberContext.close()
  }
})
