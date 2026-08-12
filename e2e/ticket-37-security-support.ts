import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import postgres from 'postgres'
import type { Page } from '@playwright/test'

export const PASSWORD = 'a-good-password'
export const REPOSITORY_ROOT = process.cwd()
const STDIO_ENTRY = resolve(REPOSITORY_ROOT, 'api/src/mcp/stdio.ts')

export function uniqueEmail(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return Boolean(field && Object.keys(field).some((key) => key.startsWith('__reactProps')))
  })
}

export async function createWorkspace(page: Page, email: string): Promise<void> {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'Set this up later' }).click()
  await page.waitForURL('**/today')
}

export async function pairAgent(page: Page, device: string): Promise<string> {
  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  await dialog.getByLabel('Device').fill(device)
  await dialog.getByLabel('Allowed repository roots').fill(REPOSITORY_ROOT)
  await dialog.getByLabel(/I understand this connection receives only durable receipt information/).check()
  await dialog.getByRole('button', { name: 'Generate submission-only connection' }).click()
  const credential = await dialog.getByTestId('agent-credential').textContent()
  if (!credential) throw new Error('Pairing did not return the one-time credential.')
  await dialog.getByRole('button', { name: 'Done' }).click()
  return credential
}

export type JsonRpcResponse = Readonly<{
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: Readonly<{ code: number; message: string; data?: Record<string, unknown> }>
}>

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isJsonRpcResponse(value: unknown): value is JsonRpcResponse {
  return isRecord(value) && value.jsonrpc === '2.0' && 'id' in value
}

export function reportBody(): Record<string, unknown> {
  return {
    summary: 'Verified a local Work Report boundary without changing Trekie state.',
    work_kinds: ['implementation'],
    completion: 'meaningful_progress',
    changes: [{
      summary: 'Verified the submission-only security boundary.',
      kind: 'security',
      affected_refs: ['api/src/mcp/protocol.ts'],
    }],
  }
}

export class LocalMcpClient {
  private readonly process: ChildProcessWithoutNullStreams
  private readonly pending = new Map<string | number, (response: JsonRpcResponse) => void>()
  private readonly rejected = new Map<string | number, (error: Error) => void>()
  private buffer = ''
  private nextId = 1

  constructor(credential: string, cwd = REPOSITORY_ROOT, extraEnv: Readonly<Record<string, string>> = {}) {
    this.process = spawn('bun', [STDIO_ENTRY], {
      cwd,
      env: {
        ...process.env,
        ...extraEnv,
        TREKIE_MCP_CREDENTIAL: credential,
        TREKIE_MCP_CLIENT_VERSION: 'playwright-ticket-37/1',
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
        const resolveResponse = this.pending.get(response.id)
        if (!resolveResponse) continue
        this.pending.delete(response.id)
        this.rejected.delete(response.id)
        resolveResponse(response)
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
    return new Promise((resolveResponse, reject) => {
      this.pending.set(id, resolveResponse)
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

export async function initialize(client: LocalMcpClient): Promise<void> {
  const response = await client.request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'playwright-ticket-37', version: '1' },
  })
  if (response.error) throw new Error(`MCP initialize failed: ${response.error.message}`)
  client.notify('notifications/initialized')
}

export async function expireConnection(device: string): Promise<void> {
  const sql = postgres(process.env.DATABASE_URL ?? 'postgresql://trekie:trekie@localhost:5434/trekie')
  try {
    await sql`update agent_connections set expires_at = ${new Date(Date.now() - 60_000)} where device = ${device}`
  } finally {
    await sql.end()
  }
}

export async function auditReasons(since: Date): Promise<string[]> {
  const sql = postgres(process.env.DATABASE_URL ?? 'postgresql://trekie:trekie@localhost:5434/trekie')
  try {
    const rows = await sql<{ reason: string | null }[]>`
      select reason from agent_audit_events
      where created_at >= ${since}
        and event_type = 'submission_denied'
    `
    return rows.map((row) => row.reason).filter((reason): reason is string => Boolean(reason))
  } finally {
    await sql.end()
  }
}

export function newIdempotencyKey(label: string): string {
  return `${label}-${randomUUID()}`
}
