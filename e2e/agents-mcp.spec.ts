import { expect, test } from '@playwright/test'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

async function createWorkspace(page: import('@playwright/test').Page, email: string): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'Set this up later' }).click()
  await page.waitForURL('**/today')
}

type JsonRpcResponse = {
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: { code: number; message: string; data?: Record<string, unknown> }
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
        TREKIE_MCP_CLIENT_VERSION: 'playwright-local-client/1',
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

  notify(method: string, params?: Record<string, unknown>): void {
    this.process.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, ...(params ? { params } : {}) })}\n`)
  }

  async close(): Promise<void> {
    this.process.stdin.end()
    if (!this.process.killed) this.process.kill()
  }
}

function reportBody() {
  return {
    summary: 'Implemented and verified the receipt-only local MCP boundary.',
    work_kinds: ['implementation', 'decision'],
    completion: 'meaningful_progress',
    changes: [
      {
        summary: 'Added the one-tool MCP stdio surface and durable intake.',
        kind: 'security',
        affected_refs: ['api/src/mcp/protocol.ts', 'api/src/mcp/intake.ts'],
        user_visible_effect: 'A paired agent receives only an accepted report receipt.',
      },
    ],
    verification: [
      {
        method: 'test',
        result: 'passed',
        command: 'bunx playwright test e2e/agents-mcp.spec.ts',
        summary: 'The real local client completed initialization, submission, duplicate retry, and persistence checks.',
        evidence_refs: ['e2e/agents-mcp.spec.ts'],
      },
    ],
    decisions: [
      {
        statement: 'The MCP bridge returns a receipt before any interpretation runs.',
        rationale: 'Durable intake must not wait on correlation or AI work.',
        alternatives: ['Wait for correlation before responding'],
        consequences: 'The agent learns only that Trekie accepted the report.',
        reversal_conditions: 'Revisit only if the receipt contract gains an explicit asynchronous state.',
      },
    ],
    future_items: [
      {
        kind: 'risk',
        title: 'Keep the MCP surface receipt-only',
        description: 'Review future additions against the submission-only boundary.',
        agent_priority: 5,
        priority_rationale: 'A read capability would expose private or shared Trekie state.',
        expected_value: 'Repository evidence stays useful without expanding agent authority.',
        consequence_if_ignored: 'A later integration could leak personal planning context.',
        urgency: 'now',
        estimated_effort: 'hours',
        confidence: 'high',
        affected_refs: ['api/src/mcp/protocol.ts'],
      },
    ],
  }
}

test('pairs a real local client, accepts one receipt-only Work Report, and revokes it', async ({ page, browser }) => {
  await createWorkspace(page, uniqueEmail('agents-mcp'))
  await page.goto('/settings')

  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  let dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  await dialog.getByLabel('Device').fill('Playwright local device')
  await dialog.getByLabel('Allowed repository roots').fill(process.cwd())
  await dialog.getByLabel(/I understand this connection receives only durable receipt information/).check()
  await dialog.getByRole('button', { name: 'Generate submission-only connection' }).click()

  const credential = await dialog.getByTestId('agent-credential').textContent()
  if (!credential) throw new Error('Pairing did not return the one-time credential.')
  expect(credential).toMatch(/^trekie_/)
  await expect(dialog.getByText(/will not be shown again/i)).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByTestId('agent-credential')).toHaveCount(0)

  const client = new LocalMcpClient(credential)
  try {
    const initialized = await client.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'playwright-local-client', version: '1' },
    })
    expect(initialized.error).toBeUndefined()
    expect(initialized.result).toMatchObject({
      serverInfo: { name: 'trekie-mcp-server' },
      capabilities: { tools: { listChanged: false } },
    })
    expect(JSON.stringify(initialized.result)).not.toMatch(/resources|prompts|subscription|search|read/i)
    client.notify('notifications/initialized')

    const listed = await client.request('tools/list')
    const toolList = (listed.result as { tools: Array<{ name: string }> }).tools
    expect(toolList.map((tool) => tool.name)).toEqual(['trekie_submit_work_report'])
    expect(JSON.stringify(listed.result)).not.toMatch(/projectId|taskId|memberId|permission|interpretation/i)

    const idempotencyKey = `playwright-${randomUUID()}`
    const started = performance.now()
    const first = await client.request('tools/call', {
      name: 'trekie_submit_work_report',
      arguments: reportBody(),
      _meta: { 'trekie/idempotency-key': idempotencyKey },
    })
    const elapsed = performance.now() - started
    expect(elapsed).toBeLessThan(2000)
    expect(first.error).toBeUndefined()
    const firstReceipt = (first.result as { structuredContent: Record<string, unknown> }).structuredContent
    expect(Object.keys(firstReceipt).sort()).toEqual(['accepted', 'duplicate', 'report_id'])
    expect(firstReceipt).toMatchObject({ accepted: true, duplicate: false })
    const reportId = firstReceipt.report_id
    expect(typeof reportId).toBe('string')
    expect(JSON.stringify(first.result)).not.toMatch(/project|task|note|decision|member|permission|interpretation/i)

    const duplicate = await client.request('tools/call', {
      name: 'trekie_submit_work_report',
      arguments: reportBody(),
      _meta: { 'trekie/idempotency-key': idempotencyKey },
    })
    expect(duplicate.error).toBeUndefined()
    const duplicateReceipt = (duplicate.result as { structuredContent: Record<string, unknown> }).structuredContent
    expect(duplicateReceipt).toMatchObject({ accepted: true, duplicate: true, report_id: reportId })

    await expect(client.request('resources/list')).resolves.toMatchObject({ error: { code: -32601 } })
    await expect(client.request('tools/call', { name: 'trekie_read_today', arguments: {} })).resolves.toMatchObject({ error: { code: -32602 } })
    await expect(client.request('tools/call', { name: 'trekie_submit_work_report', arguments: { ...reportBody(), projectId: 'must-not-cross-boundary' } })).resolves.toMatchObject({ error: { code: -32001, data: { field: 'projectId' } } })

    await page.reload()
    await expect(page.getByText(`Accepted · ${reportId}`)).toBeVisible()
    await expect(page.getByText(/Interpretation remains inside Trekie/)).toBeVisible()

    const otherContext = await browser.newContext()
    const otherPage = await otherContext.newPage()
    try {
      await createWorkspace(otherPage, uniqueEmail('agents-mcp-private'))
      await otherPage.goto('/settings')
      await expect(otherPage.getByText(`Accepted · ${reportId}`)).toHaveCount(0)
      await expect(otherPage.getByText(/No Work Reports received yet/)).toBeVisible()
    } finally {
      await otherContext.close()
    }

    await page.getByRole('button', { name: 'Revoke credential' }).click()
    await expect(page.getByText(/Connection revoked/)).toBeVisible()
    const afterRevoke = await client.request('tools/call', {
      name: 'trekie_submit_work_report',
      arguments: reportBody(),
      _meta: { 'trekie/idempotency-key': `after-revoke-${randomUUID()}` },
    })
    expect(afterRevoke).toMatchObject({ error: { code: -32001 } })
    expect(JSON.stringify(afterRevoke)).not.toContain(process.cwd())
  } finally {
    await client.close()
  }
})
