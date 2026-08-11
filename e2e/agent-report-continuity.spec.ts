import { expect, test, type Page } from '@playwright/test'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'a-good-password'

function uniqueEmail(): string {
  return `agent-continuity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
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
  const name = 'Finalize receipt-only project architecture'
  await page.getByRole('button', { name: 'Capture' }).click()
  const capture = page.getByRole('dialog', { name: 'Capture' })
  await capture.getByRole('textbox').fill('Finalize receipt-only project architecture')
  await capture.getByRole('button', { name: 'Save to Inbox' }).click()
  await page.goto('/inbox')
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Why it matters').fill('Keep repository continuity and product architecture coherent.')
  await dialog.getByLabel('Definition of done').fill('The receipt-only architecture and Focus interaction are documented.')
  await dialog.getByLabel('First next action').fill('Document the receipt-only Focus interaction')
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
      env: { ...process.env, TREKIE_MCP_CREDENTIAL: credential, TREKIE_MCP_CLIENT_VERSION: 'playwright-continuity/1' },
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

  async close(): Promise<void> {
    this.process.stdin.end()
    if (!this.process.killed) this.process.kill()
  }
}

function matchedReport() {
  return {
    summary: 'Implemented the receipt-only project architecture and verified the Focus interaction.',
    work_kinds: ['implementation'],
    completion: 'meaningful_progress',
    changes: [{ summary: 'Documented the receipt-only architecture seam.', kind: 'behavior', affected_refs: ['api/src/mcp/protocol.ts', 'web/src/routes/focus.tsx'] }],
    verification: [{ method: 'test', result: 'passed', summary: 'The continuity seam passes.', evidence_refs: ['api/src/domain/focus.test.ts'] }],
  }
}

function unmatchedReport() {
  return {
    summary: 'Updated an unrelated release checklist for an external rollout.',
    work_kinds: ['documentation'],
    completion: 'meaningful_progress',
    changes: [{ summary: 'Updated release notes.', kind: 'other', affected_refs: ['CHANGELOG.md'] }],
    verification: [{ method: 'test', result: 'passed', summary: 'Release checks pass.', evidence_refs: ['CHANGELOG.md'] }],
  }
}

async function pair(page: Page): Promise<string> {
  await page.goto('/settings')
  const rule = page.getByRole('listitem').filter({ hasText: 'Append a Project Activity entry' })
  await rule.getByRole('button', { name: 'Enable' }).click()
  const progressRule = page.getByRole('listitem').filter({ hasText: 'Update the Project last-progress record' })
  await progressRule.getByRole('button', { name: 'Enable' }).click()
  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  await dialog.getByLabel('Device').fill('Continuity local device')
  await dialog.getByLabel('Allowed repository roots').fill(process.cwd())
  await dialog.getByLabel(/I understand this connection receives only durable receipt information/).check()
  await dialog.getByRole('button', { name: 'Generate submission-only connection' }).click()
  const credential = await dialog.getByTestId('agent-credential').textContent()
  if (!credential) throw new Error('Pairing did not return the one-time credential.')
  await dialog.getByRole('button', { name: 'Done' }).click()
  return credential
}

async function submit(client: LocalMcpClient, body: Record<string, unknown>, key: string): Promise<string> {
  const response = await client.request('tools/call', {
    name: 'trekie_submit_work_report',
    arguments: body,
    _meta: { 'trekie/idempotency-key': key },
  })
  expect(response.error).toBeUndefined()
  const receipt = (response.result as { structuredContent: Record<string, unknown> }).structuredContent
  expect(Object.keys(receipt).sort()).toEqual(['accepted', 'duplicate', 'report_id'])
  expect(JSON.stringify(response.result)).not.toMatch(/project|task|interpretation|approval|priority/i)
  return String(receipt.report_id)
}

test('keeps agent intake receipt-only while privately correlating, appending Activity, and recovering Unmatched work', async ({ page }) => {
  await createWorkspace(page)
  const project = await createPrivateProject(page)
  const credential = await pair(page)
  const client = new LocalMcpClient(credential)

  try {
    const initialized = await client.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'playwright-continuity', version: '1' },
    })
    expect(initialized.error).toBeUndefined()
    client.notify('notifications/initialized')
    const matchedId = await submit(client, matchedReport(), `matched-${randomUUID()}`)
    await page.reload()
    const matchedCard = page.getByTestId(`agent-report-${matchedId}`)
    await expect(matchedCard).toContainText('Privately correlated to one Project')
    await expect(matchedCard).toContainText(project.name)
    await expect(matchedCard).toContainText('Applied low-risk outcome')
    await expect(matchedCard).toContainText('Append the Work Report to Project Activity')
    await expect(matchedCard.getByText('Original Work Report (immutable)')).toBeVisible()
    await page.screenshot({ path: '.scratch/ticket-34-visual/inbox-1280.png', fullPage: true })
    await page.setViewportSize({ width: 375, height: 900 })
    await page.screenshot({ path: '.scratch/ticket-34-visual/inbox-375.png', fullPage: true })
    await page.setViewportSize({ width: 1280, height: 720 })

    await page.goto(project.url)
    await expect(page.getByRole('region', { name: 'Current state' })).toContainText('Last progress')
    await expect(page.getByRole('region', { name: 'Current state' })).toContainText(matchedReport().summary)
    await page.getByRole('tab', { name: 'Activity' }).click()
    await expect(page.getByRole('list', { name: 'Project activity' })).toContainText('Work Report activity:')

    const unmatchedId = await submit(client, unmatchedReport(), `unmatched-${randomUUID()}`)
    await page.goto('/settings')
    const unmatchedCard = page.getByTestId(`agent-report-${unmatchedId}`)
    await expect(unmatchedCard).toContainText('Unmatched')
    await unmatchedCard.getByLabel(`Choose a private Project for report ${unmatchedId}`).selectOption({ label: `${project.name} · active` })
    await unmatchedCard.getByRole('button', { name: 'Recover into Project' }).click()
    await expect(page.getByRole('status')).toContainText('Recovered')
    await expect(page.getByTestId(`agent-report-${unmatchedId}`)).toContainText('Privately correlated to one Project')
    await page.goto(project.url)
    await page.getByRole('tab', { name: 'Activity' }).click()
    await expect(page.getByRole('list', { name: 'Project activity' }).getByText('Work Report activity:')).toHaveCount(2)
  } finally {
    await client.close()
  }
})
