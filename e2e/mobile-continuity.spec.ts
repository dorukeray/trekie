import { expect, test, type Page } from '@playwright/test'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'a-good-password'

test.use({ viewport: { width: 375, height: 900 } })

function uniqueEmail(): string {
  return `mobile-shell-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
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

async function openSecondary(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Navigation menu' })
  await menu.getByRole('link', { name: new RegExp(`^${label}`) }).click()
}

async function capture(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: 'Capture' }).last().click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByRole('textbox').fill(text)
  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

async function promoteToActiveProject(
  page: Page,
  thought: string,
  purpose: string,
  nextAction: string,
): Promise<void> {
  await openSecondary(page, 'Inbox')
  await page.waitForURL('**/inbox')
  await page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: thought })
    .getByRole('button', { name: 'Turn into Project' })
    .click()

  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await expect(dialog).toBeVisible()
  const dialogBox = await dialog.boundingBox()
  expect(dialogBox?.width).toBe(375)
  expect(dialogBox?.height ?? 0).toBeGreaterThanOrEqual(890)
  await dialog.getByLabel('Why it matters').fill(purpose)
  await dialog.getByLabel('Definition of done').fill(purpose)
  await dialog.getByLabel('First next action').fill(nextAction)
  await dialog.getByRole('radio', { name: /^active /i }).check()
  await dialog.getByRole('button', { name: 'Create Project' }).click()
  await page.waitForURL('**/projects/**')
}

async function openToday(page: Page): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Mobile primary' })
    .getByRole('link', { name: 'Today', exact: true })
    .click()
  await page.waitForURL('**/today')
}

async function buildAndAccept(page: Page, thought: string): Promise<void> {
  await page.getByRole('button', { name: 'Build today' }).click()
  await page.getByRole('radio', { name: /^Normal / }).check()
  await page.getByRole('radio', { name: new RegExp(`^${thought}`) }).check()
  await expect(page.getByText('Proposed — not yet your plan')).toBeVisible()
  await page.getByRole('button', { name: 'Accept plan' }).click()
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }))
  expect(widths.documentWidth).toBeLessThanOrEqual(widths.viewportWidth)
}

test('mobile navigation has five primary actions and safe full-height sheets', async ({ page }) => {
  await createWorkspace(page)
  await expectNoHorizontalOverflow(page)

  const mobileNavigation = page.getByRole('navigation', { name: 'Mobile primary' })
  await expect(mobileNavigation.getByRole('link')).toHaveCount(5)

  await page.getByRole('button', { name: 'Menu' }).click()
  const navigationSheet = page.getByRole('dialog', { name: 'Navigation menu' })
  await expect(navigationSheet).toBeVisible()
  await expect(navigationSheet.getByRole('link', { name: 'Inbox', exact: true })).toBeVisible()
  await expect(navigationSheet.getByRole('link', { name: 'Agent Inbox' })).toBeVisible()
  await navigationSheet.getByRole('button', { name: 'Close menu' }).click()
  await expect(navigationSheet).toBeHidden()
  await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused()

  const captureTrigger = page.getByRole('button', { name: 'Capture' }).last()
  await captureTrigger.focus()
  await captureTrigger.click()
  const captureSheet = page.getByRole('dialog', { name: 'Capture' })
  await expect(captureSheet).toBeVisible()
  const captureBox = await captureSheet.boundingBox()
  expect(captureBox?.width).toBe(375)
  expect(captureBox?.height ?? 0).toBeGreaterThanOrEqual(890)
  await captureSheet.getByRole('button', { name: 'Cancel' }).click()
  await expect(captureTrigger).toBeFocused()

  await page.getByRole('button', { name: 'Menu' }).click()
  await page
    .getByRole('dialog', { name: 'Navigation menu' })
    .getByRole('button', { name: 'Notifications', exact: true })
    .click()
  const notificationSheet = page.getByRole('dialog', { name: 'Notifications' })
  await expect(notificationSheet).toBeVisible()
  const notificationBox = await notificationSheet.boundingBox()
  expect(notificationBox?.width).toBe(375)
  expect(notificationBox?.height ?? 0).toBeGreaterThanOrEqual(890)
  await notificationSheet.getByRole('button', { name: 'Close notifications' }).click()
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeFocused()
})

test('mobile continuity carries a blocked Focus through close, Resume, and Replan', async ({ page }) => {
  const fixture = {
    thought: 'finalize Trekie product architecture',
    purpose: 'The product needs one coherent architecture to build on.',
    nextAction: 'define the Focus interaction',
    intendedOutput: 'A decision on the Focus interaction',
    progressSummary: 'meaningful progress',
    remainingIssue: 'scope is unclear',
    closeNextAction: 'specify blocked-session interventions',
    restartSummary: 'reopen the Focus interaction decision',
  }

  await createWorkspace(page)
  await capture(page, fixture.thought)
  await promoteToActiveProject(page, fixture.thought, fixture.purpose, fixture.nextAction)

  const projectReview = page.getByRole('button', { name: 'Review Project' })
  await projectReview.click()
  const reviewSheet = page.getByRole('dialog', { name: 'Project Review' })
  await expect(reviewSheet).toBeVisible()
  const reviewBox = await reviewSheet.boundingBox()
  expect(reviewBox?.width).toBe(375)
  expect(reviewBox?.height ?? 0).toBeGreaterThanOrEqual(890)
  await page.keyboard.press('Escape')
  await expect(reviewSheet).toBeHidden()

  await openToday(page)
  await buildAndAccept(page, fixture.thought)

  await page.getByRole('link', { name: 'Start Focus' }).click()
  await page.waitForURL('**/focus')
  await expect(page.getByRole('heading', { name: 'Prepare your Focus' })).toBeVisible()
  await page.getByLabel('Intended output').fill(fixture.intendedOutput)
  await page.getByText('10 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Start Focus' }).click()
  await expect(page.getByRole('heading', { name: fixture.intendedOutput })).toBeVisible()

  await page.getByRole('button', { name: "I'm blocked" }).click()
  await expect(page.getByText('Unclear scope', { exact: true })).toBeVisible()
  await page.getByText('Unclear scope', { exact: true }).click()
  await page.getByRole('button', { name: 'Classify blocker' }).click()
  await expect(page.getByText('Recommended intervention')).toBeVisible()
  await page.getByRole('button', { name: 'Use this intervention' }).click()
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'How did it go?' })).toBeVisible()
  await page.getByText('Meaningful progress', { exact: true }).click()
  await page.getByLabel('Progress summary').fill(fixture.progressSummary)
  await page.getByLabel('Remaining issue').fill(fixture.remainingIssue)
  await page.getByLabel('Next action').fill(fixture.closeNextAction)
  await page.getByLabel('Restart summary').fill(fixture.restartSummary)
  await page.getByRole('button', { name: 'Save and close' }).click()

  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(fixture.closeNextAction)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Where you left off' })).toBeVisible()
  await expect(page.getByText(fixture.closeNextAction)).toBeVisible()

  await page.goto('/today')
  await expect(page.getByText(/^Accepted plan · Normal capacity/)).toBeVisible()
  await page.getByRole('button', { name: 'Rebuild' }).click()
  await page.getByRole('radio', { name: /My capacity changed/ }).check()
  await page.getByPlaceholder('e.g. I have a meeting').fill('My capacity changed after the blocked session')
  await page.getByRole('radio', { name: /^Reduced / }).check()
  await page.getByRole('button', { name: 'Propose revision' }).click()
  await expect(page.getByText('Proposed revision')).toBeVisible()
  await expect(page.getByText('Your accepted plan stays unchanged')).toBeVisible()
  await expect(page.getByText('Capacity: Normal → Reduced')).toBeVisible()
  const beforeAfter = page.getByText('Before / after').locator('..')
  const acceptedLabel = beforeAfter.getByText('Accepted', { exact: true })
  const proposedLabel = beforeAfter.getByText('Proposed', { exact: true })
  expect((await proposedLabel.boundingBox())?.y).toBeGreaterThan((await acceptedLabel.boundingBox())?.y ?? 0)
  await page.getByRole('button', { name: 'Accept changes' }).click()
  await expect(page.getByText(/^Accepted plan · Reduced capacity/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/^Accepted plan · Reduced capacity/)).toBeVisible()

  await page.screenshot({ path: '.omo/evidence/ticket-39/mobile-continuity-375.png', fullPage: true })
})

type JsonRpcResponse = {
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: unknown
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
        TREKIE_MCP_CLIENT_VERSION: 'playwright-mobile-continuity/1',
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

  notify(method: string): void {
    this.process.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`)
  }

  close(): void {
    this.process.stdin.end()
    if (!this.process.killed) this.process.kill()
  }
}

async function pairCodingAgent(page: Page): Promise<string> {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Connect coding agent' }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect coding agent' })
  const panel = dialog.locator('div').first()
  const panelBox = await panel.boundingBox()
  expect(panelBox?.width).toBe(375)
  expect(panelBox?.height ?? 0).toBeGreaterThanOrEqual(890)
  await dialog.getByLabel('Device').fill('Mobile continuity device')
  await dialog.getByLabel('Allowed repository roots').fill(process.cwd())
  await dialog
    .getByLabel(/I understand this connection receives only durable receipt information/)
    .check()
  // React Grab is a development-only inspector; its full-screen mobile overlay
  // is not part of the production surface and otherwise intercepts this click.
  await page.evaluate(() => document.querySelector('[data-testid="react-grab-overlay"]')?.remove())
  await dialog.getByRole('button', { name: 'Generate submission-only connection' }).click({ force: true })
  const credential = await dialog.getByTestId('agent-credential').textContent()
  if (!credential) throw new Error('Pairing did not return a one-time credential.')
  await dialog.getByRole('button', { name: 'Done' }).click()
  return credential
}

async function submitFutureItem(client: LocalMcpClient, title: string): Promise<string> {
  const response = await client.request('tools/call', {
    name: 'trekie_submit_work_report',
    arguments: {
      summary: 'Implemented governed review for the Finalize mobile agent review Project.',
      work_kinds: ['implementation'],
      completion: 'meaningful_progress',
      changes: [{
        summary: 'Added owner review evidence for the mobile agent proposal.',
        kind: 'behavior',
        affected_refs: ['web/src/routes/agent-inbox.tsx'],
      }],
      verification: [{
        method: 'test',
        result: 'passed',
        summary: 'Mobile Agent Inbox review is covered through the real surface.',
        evidence_refs: ['e2e/mobile-continuity.spec.ts'],
      }],
      future_items: [{
        kind: 'investigation',
        title,
        description: 'The owner must decide whether this reported item should become a governed proposal.',
        agent_priority: 4,
        priority_rationale: 'The next continuity decision depends on this evidence.',
        expected_value: 'The owner keeps a private, auditable decision record.',
        consequence_if_ignored: 'The next session may repeat the same uncertainty.',
        urgency: 'next',
        estimated_effort: 'hours',
        confidence: 'high',
      }],
    },
    _meta: { 'trekie/idempotency-key': `mobile-continuity-${randomUUID()}` },
  })
  expect(response.error).toBeUndefined()
  const receipt = (response.result as { structuredContent: Record<string, unknown> }).structuredContent
  expect(receipt).toMatchObject({ accepted: true, duplicate: false })
  return String(receipt.report_id)
}

test('mobile Agent Inbox keeps agent context private while recording a proposal rejection', async ({ page }) => {
  const projectName = 'Finalize mobile agent review'
  const purpose = 'Keep agent evidence separate from private commitments.'
  const nextAction = 'Review the mobile agent proposal'
  const futureItemTitle = 'Review mobile continuity evidence'

  await createWorkspace(page)
  await capture(page, projectName)
  await promoteToActiveProject(page, projectName, purpose, nextAction)

  const credential = await pairCodingAgent(page)
  const client = new LocalMcpClient(credential)
  try {
    const initialized = await client.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'playwright-mobile-continuity', version: '1' },
    })
    expect(initialized.error).toBeUndefined()
    client.notify('notifications/initialized')
    const reportId = await submitFutureItem(client, futureItemTitle)

    await page.goto('/agent-inbox')
    await expectNoHorizontalOverflow(page)
    const report = page.getByTestId(`agent-report-${reportId}`)
    await expect(report).toContainText('Original Work Report (immutable)')
    await expect(report).toContainText(futureItemTitle)
    await expect(page.getByText(purpose, { exact: true })).toHaveCount(0)

    const item = page.locator('[data-testid^="future-item-"]').filter({ hasText: futureItemTitle }).first()
    await item.getByRole('button', { name: 'Present editable proposal' }).click()
    await expect(item).toContainText('Editable proposal')
    await item.getByRole('button', { name: 'Reject proposal' }).click()
    await expect(item).toContainText('Proposal rejected')

    await page.screenshot({ path: '.omo/evidence/ticket-39/agent-inbox-375.png', fullPage: true })
  } finally {
    client.close()
  }
})
