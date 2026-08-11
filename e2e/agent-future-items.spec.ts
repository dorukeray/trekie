import { expect, test, type Page } from '@playwright/test'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'a-good-password'

function uniqueEmail(): string {
  return `agent-future-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createWorkspace(page: Page): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'Set this up later' }).click()
  await page.waitForURL('**/today')
}

async function createPrivateProject(page: Page): Promise<{ url: string; name: string }> {
  const name = 'Finalize governed agent future items'
  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill(name)
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.goto('/inbox')
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Why it matters').fill('Keep reported agent evidence separate from human commitments.')
  await dialog.getByLabel('Definition of done').fill('Every future item has an explicit owner decision and provenance.')
  await dialog.getByLabel('First next action').fill('Review the next governed agent item')
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
  return { url: page.url(), name }
}

type JsonRpcResponse = { jsonrpc: '2.0'; id: string | number | null; result?: unknown; error?: unknown }

class LocalMcpClient {
  private readonly process: ChildProcessWithoutNullStreams
  private readonly pending = new Map<string | number, (response: JsonRpcResponse) => void>()
  private readonly rejected = new Map<string | number, (error: Error) => void>()
  private buffer = ''
  private nextId = 1

  constructor(credential: string) {
    this.process = spawn('bun', ['--cwd', 'api', 'src/mcp/stdio.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, TREKIE_MCP_CREDENTIAL: credential, TREKIE_MCP_CLIENT_VERSION: 'playwright-future-items/1' },
    })
    this.process.stdout.on('data', (chunk: Buffer) => {
      this.buffer += chunk.toString()
      while (true) {
        const newline = this.buffer.indexOf('\n')
        if (newline < 0) break
        const line = this.buffer.slice(0, newline).trim()
        this.buffer = this.buffer.slice(newline + 1)
        if (!line) continue
        const response = JSON.parse(line) as JsonRpcResponse
        const resolve = this.pending.get(response.id)
        if (resolve) {
          this.pending.delete(response.id)
          this.rejected.delete(response.id)
          resolve(response)
        }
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

  close(): void {
    this.process.stdin.end()
    if (!this.process.killed) this.process.kill()
  }
}

function futureItem(title: string, kind: 'todo' | 'risk' | 'opportunity' | 'technical_debt' | 'investigation'): Record<string, unknown> {
  return {
    kind,
    title,
    description: `${title} needs an explicit owner decision after the agent report.`,
    agent_priority: 5,
    priority_rationale: 'The next continuity decision depends on this evidence.',
    expected_value: 'The owner can keep a clear, auditable continuity record.',
    consequence_if_ignored: 'A later session may repeat the uncertainty or lose the context.',
    urgency: 'next',
    estimated_effort: 'hours',
    confidence: 'high',
  }
}

function reportBody() {
  return {
    summary: 'Implemented governed agent future item handling for the governed agent future items Project.',
    work_kinds: ['implementation'],
    completion: 'meaningful_progress',
    changes: [{ summary: 'Added durable future item evidence and owner decisions.', kind: 'behavior', affected_refs: ['api/src/trpc/agent-future-item-governance.ts'] }],
    verification: [{ method: 'test', result: 'passed', summary: 'The governed future item journey is covered.', evidence_refs: ['e2e/agent-future-items.spec.ts'] }],
    future_items: [
      futureItem('Ignore duplicate future item', 'todo'),
      futureItem('Create draft future item', 'opportunity'),
      futureItem('Notify owner future item', 'risk'),
      futureItem('Reject proposal future item', 'technical_debt'),
      futureItem('Accept and reverse future item', 'investigation'),
    ],
  }
}

async function pair(page: Page): Promise<string> {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  await dialog.getByLabel('Device').fill('Future item local device')
  await dialog.getByLabel('Allowed repository roots').fill(process.cwd())
  await dialog.getByLabel(/I understand this connection receives only durable receipt information/).check()
  await dialog.getByRole('button', { name: 'Generate submission-only connection' }).click()
  const credential = await dialog.getByTestId('agent-credential').textContent()
  if (!credential) throw new Error('Pairing did not return the one-time credential.')
  await dialog.getByRole('button', { name: 'Done' }).click()
  return credential
}

async function submit(client: LocalMcpClient, body: Record<string, unknown>): Promise<string> {
  const response = await client.request('tools/call', {
    name: 'trekie_submit_work_report',
    arguments: body,
    _meta: { 'trekie/idempotency-key': `future-items-${randomUUID()}` },
  })
  expect(response.error).toBeUndefined()
  const receipt = (response.result as { structuredContent: Record<string, unknown> }).structuredContent
  expect(receipt).toMatchObject({ accepted: true, duplicate: false })
  return String(receipt.report_id)
}

function itemCard(page: Page, title: string) {
  return page.locator('[data-testid^="future-item-"]').filter({ hasText: title }).first()
}

test('governs ignored, drafted, notified, rejected, accepted, and reversed future items', async ({ page }) => {
  await createWorkspace(page)
  const project = await createPrivateProject(page)
  const credential = await pair(page)
  const client = new LocalMcpClient(credential)

  try {
    const initialized = await client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'playwright-future-items', version: '1' } })
    expect(initialized.error).toBeUndefined()
    client.notify('notifications/initialized')
    const reportId = await submit(client, reportBody())

    await page.goto('/settings')
    const report = page.getByTestId(`agent-report-${reportId}`)
    await expect(report).toContainText('Original Work Report (immutable)')
    await expect(report).toContainText('Agent-reported priority')

    const ignored = itemCard(page, 'Ignore duplicate future item')
    await ignored.getByRole('button', { name: 'Ignore as duplicate' }).click()
    await expect(ignored).toContainText('Ignored as duplicate')

    const drafted = itemCard(page, 'Create draft future item')
    await drafted.getByRole('button', { name: 'Create editable draft' }).click()
    await expect(drafted).toContainText('Editable draft created')
    await expect(drafted).toContainText('View uncommitted draft')

    const notified = itemCard(page, 'Notify owner future item')
    await notified.getByRole('button', { name: 'Notify owner' }).click()
    await expect(notified).toContainText('Notification sent')
    await page.getByRole('button', { name: /Notifications, 1 need attention/ }).click()
    await expect(page.getByRole('button', { name: 'Review Agent Inbox' })).toBeVisible()
    await page.getByRole('button', { name: 'Review Agent Inbox' }).click()
    await page.waitForURL('**/settings')

    const rejected = itemCard(page, 'Reject proposal future item')
    await rejected.getByRole('button', { name: 'Present editable proposal' }).click()
    await expect(rejected).toContainText('Editable proposal')
    await rejected.getByRole('button', { name: 'Reject proposal' }).click()
    await expect(rejected).toContainText('Proposal rejected')
    await page.goto(project.url)
    await expect(page.getByText('Active', { exact: true })).toBeVisible()

    await page.goto('/settings')
    const accepted = itemCard(page, 'Accept and reverse future item')
    await accepted.getByRole('button', { name: 'Present editable proposal' }).click()
    await accepted.getByRole('button', { name: 'Edit proposal' }).click()
    await accepted.getByLabel('Recommendation').fill('Owner-edited status proposal for a reversible review.')
    await accepted.getByRole('button', { name: 'Save proposal edits' }).click()
    await expect(page.locator('p[role="status"][aria-live="polite"]')).toContainText('Proposal edits saved')
    await accepted.getByRole('button', { name: 'Accept proposal' }).click()
    await expect(accepted).toContainText('Proposal accepted')
    await page.goto(project.url)
    await expect(page.getByText('Paused', { exact: true })).toBeVisible()

    await page.goto('/settings')
    const acceptedAgain = itemCard(page, 'Accept and reverse future item')
    await acceptedAgain.getByRole('button', { name: 'Undo accepted proposal' }).click()
    await expect(acceptedAgain).toContainText('Accepted proposal reversed')
    await page.goto(project.url)
    await expect(page.getByText('Active', { exact: true })).toBeVisible()

    await page.goto('/settings')
    await expect(page.getByRole('heading', { name: 'Agent Inbox' })).toBeVisible()
    await page.screenshot({ path: '.omo/evidence/ticket-35/inbox-1280.png', fullPage: true })
    await page.setViewportSize({ width: 375, height: 900 })
    await page.screenshot({ path: '.omo/evidence/ticket-35/inbox-375.png', fullPage: true })
  } finally {
    client.close()
  }
})
