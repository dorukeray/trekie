import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import postgres from 'postgres'
import {
  createWorkspace,
  initialize,
  isRecord,
  LocalMcpClient,
  newIdempotencyKey,
  pairAgent,
  reportBody,
  REPOSITORY_ROOT,
  uniqueEmail,
  type JsonRpcResponse,
} from './ticket-37-security-support.ts'

type Receipt = Readonly<{
  accepted: boolean
  duplicate: boolean
  report_id: string
}>

type ReportSnapshot = Readonly<{
  count: number
  reportId: string | null
  status: string | null
  sourceMetadataPreserved: boolean
}>

async function snapshotForKey(idempotencyKey: string): Promise<ReportSnapshot> {
  const sql = postgres(process.env.DATABASE_URL ?? 'postgresql://trekie:trekie@localhost:5434/trekie')
  try {
    const rows = await sql<Array<{
      reportId: string
      status: string
      client: string
      device: string
      repositoryRoot: string
      idempotencyKey: string
    }>>`
      select
        id as "reportId",
        status,
        source_metadata->>'client' as client,
        source_metadata->>'device' as device,
        source_metadata->>'repositoryRoot' as "repositoryRoot",
        source_metadata->>'idempotencyKey' as "idempotencyKey"
      from agent_work_reports
      where idempotency_key = ${idempotencyKey}
      order by created_at asc
    `
    const row = rows[0]
    return {
      count: rows.length,
      reportId: row?.reportId ?? null,
      status: row?.status ?? null,
      sourceMetadataPreserved: Boolean(
        row &&
        row.client &&
        row.device &&
        row.repositoryRoot === REPOSITORY_ROOT &&
        row.idempotencyKey === idempotencyKey,
      ),
    }
  } finally {
    await sql.end()
  }
}

async function interpretationFailureCount(reportId: string): Promise<number> {
  const sql = postgres(process.env.DATABASE_URL ?? 'postgresql://trekie:trekie@localhost:5434/trekie')
  try {
    const rows = await sql<Array<{ count: string }>>`
      select count(*)::text as count
      from agent_audit_events
      where report_id = ${reportId} and event_type = 'interpretation_failed'
    `
    return Number(rows[0]?.count ?? '0')
  } finally {
    await sql.end()
  }
}

async function queueCancellationAuditCount(queueId: string): Promise<number> {
  const sql = postgres(process.env.DATABASE_URL ?? 'postgresql://trekie:trekie@localhost:5434/trekie')
  try {
    const rows = await sql<Array<{ count: string }>>`
      select count(*)::text as count
      from agent_audit_events
      where event_type = 'queue_cancelled' and metadata->>'queueId' = ${queueId}
    `
    return Number(rows[0]?.count ?? '0')
  } finally {
    await sql.end()
  }
}

function workReportCall(client: LocalMcpClient, body: Record<string, unknown>, idempotencyKey: string): Promise<JsonRpcResponse> {
  return client.request('tools/call', {
    name: 'trekie_submit_work_report',
    arguments: body,
    _meta: { 'trekie/idempotency-key': idempotencyKey },
  })
}

function receipt(response: JsonRpcResponse): Receipt {
  if (response.error) throw new Error(`Expected a receipt, got ${response.error.message}`)
  if (!isRecord(response.result) || !isRecord(response.result.structuredContent)) throw new Error('The MCP response did not contain structured receipt content.')
  const accepted = response.result.structuredContent.accepted
  const duplicate = response.result.structuredContent.duplicate
  const reportId = response.result.structuredContent.report_id
  if (typeof accepted !== 'boolean' || typeof duplicate !== 'boolean' || typeof reportId !== 'string') throw new Error('The MCP receipt shape was invalid.')
  const structured: Receipt = { accepted, duplicate, report_id: reportId }
  expect(Object.keys(structured).sort()).toEqual(['accepted', 'duplicate', 'report_id'])
  return structured
}

test('queues a timed-out report, cancels one owner-scoped item, and delivers the other exactly once after restart', async ({ page, browser }) => {
  await createWorkspace(page, uniqueEmail('ticket-38'))
  await page.goto('/settings')
  const credential = await pairAgent(page, 'Ticket 38 local device')
  const timeoutClient = new LocalMcpClient(credential, REPOSITORY_ROOT, {
    TREKIE_TEST_MODE: 'true',
    TREKIE_TEST_MCP_INTAKE_TIMEOUT_ONCE: 'true',
    TREKIE_TEST_MCP_INTAKE_DELAY_MS: '25',
  })
  const cancelKey = newIdempotencyKey('ticket-38-cancel')
  const deliveryKey = newIdempotencyKey('ticket-38-delivery')
  const body = {
    ...reportBody(),
    summary: '[trekie-test:intake-timeout-once] Verified a local Work Report boundary without changing Trekie state.',
  }

  try {
    await initialize(timeoutClient)
    const timedOutCancel = await workReportCall(timeoutClient, body, cancelKey)
    expect(timedOutCancel).toMatchObject({ error: { code: -32002 } })
    expect(timedOutCancel.error?.message).toContain('encrypted local queue')
  } finally {
    await timeoutClient.close()
  }

  const secondTimeoutClient = new LocalMcpClient(credential, REPOSITORY_ROOT, {
    TREKIE_TEST_MODE: 'true',
    TREKIE_TEST_MCP_INTAKE_TIMEOUT_ONCE: 'true',
    TREKIE_TEST_MCP_INTAKE_DELAY_MS: '25',
  })
  try {
    await initialize(secondTimeoutClient)
    const timedOutDelivery = await workReportCall(secondTimeoutClient, body, deliveryKey)
    expect(timedOutDelivery).toMatchObject({ error: { code: -32002 } })
    expect(timedOutDelivery.error?.message).toContain('encrypted local queue')
  } finally {
    await secondTimeoutClient.close()
  }

  await page.reload()
  const queueItems = page.locator('[data-testid^="queued-report-"]')
  await expect(queueItems).toHaveCount(2)
  await mkdir('.omo/evidence/ticket-38/visual', { recursive: true })
  await page.mouse.move(0, 0)
  await page.screenshot({ path: '.omo/evidence/ticket-38/visual/agents-mcp-1280.png', fullPage: true })
  await page.setViewportSize({ width: 768, height: 900 })
  await page.screenshot({ path: '.omo/evidence/ticket-38/visual/agents-mcp-768.png', fullPage: true })
  await page.setViewportSize({ width: 375, height: 900 })
  await page.screenshot({ path: '.omo/evidence/ticket-38/visual/agents-mcp-375.png', fullPage: true })
  await page.setViewportSize({ width: 1280, height: 720 })
  const cancelCard = queueItems.filter({ hasText: cancelKey })
  const cancelTestId = await cancelCard.first().getAttribute('data-testid')
  if (!cancelTestId) throw new Error('The queued cancellation item did not expose an owner-scoped identity.')
  const cancelQueueId = cancelTestId.replace('queued-report-', '')

  const otherContext = await browser.newContext()
  const otherPage = await otherContext.newPage()
  let otherOwnerSawNoQueue = false
  try {
    await createWorkspace(otherPage, uniqueEmail('ticket-38-other-owner'))
    await otherPage.goto('/settings')
    await expect(otherPage.getByText(/No queued Work Reports\./)).toBeVisible()
    otherOwnerSawNoQueue = true
  } finally {
    await otherContext.close()
  }

  await cancelCard.first().getByRole('button', { name: 'Cancel before delivery' }).click()
  await expect(page.getByRole('status')).toContainText('cancelled before delivery')
  await expect(page.getByTestId(cancelTestId)).toContainText('Cancelled before delivery')
  const cancellationAudits = await queueCancellationAuditCount(cancelQueueId)
  expect(cancellationAudits).toBe(1)
  await page.reload()
  await expect(page.getByTestId(cancelTestId)).toContainText('Cancelled before delivery')

  const deliveryClient = new LocalMcpClient(credential)
  let deliveryReceipt: Receipt
  let duplicateReceipt: Receipt
  let cancelledRetryMessage = ''
  try {
    await initialize(deliveryClient)
    deliveryReceipt = receipt(await workReportCall(deliveryClient, body, deliveryKey))
    duplicateReceipt = receipt(await workReportCall(deliveryClient, body, deliveryKey))
    const cancelledRetry = await workReportCall(deliveryClient, body, cancelKey)
    expect(cancelledRetry).toMatchObject({ error: { code: -32002 } })
    cancelledRetryMessage = cancelledRetry.error?.message ?? ''
    expect(cancelledRetryMessage).toContain('cancelled')
  } finally {
    await deliveryClient.close()
  }

  expect(deliveryReceipt).toMatchObject({ accepted: true, duplicate: false })
  expect(duplicateReceipt).toMatchObject({ accepted: true, duplicate: true, report_id: deliveryReceipt.report_id })
  const deliveredSnapshot = await snapshotForKey(deliveryKey)
  const cancelledSnapshot = await snapshotForKey(cancelKey)
  expect(deliveredSnapshot).toMatchObject({ count: 1, reportId: deliveryReceipt.report_id, sourceMetadataPreserved: true })
  expect(cancelledSnapshot.count).toBe(0)

  await page.reload()
  await expect(page.getByText(`Accepted · ${deliveryReceipt.report_id}`)).toBeVisible()
  await expect(page.locator('[data-testid^="queued-report-"]')).toHaveCount(1)
  await expect(page.getByTestId(cancelTestId)).toContainText('Cancelled before delivery')

  const interpretationKey = newIdempotencyKey('ticket-38-interpretation')
  const interpretationBody = {
    ...reportBody(),
    summary: '[trekie-test:interpretation-failure-once] Delayed private interpretation remains retryable.',
  }
  const interpretationClient = new LocalMcpClient(credential, REPOSITORY_ROOT, { TREKIE_TEST_MODE: 'true' })
  let interpretationId = ''
  try {
    await initialize(interpretationClient)
    interpretationId = receipt(await workReportCall(interpretationClient, interpretationBody, interpretationKey)).report_id
  } finally {
    await interpretationClient.close()
  }

  await page.reload()
  const pendingCard = page.getByTestId(`agent-report-${interpretationId}`)
  await expect(pendingCard).toContainText('status: pending_interpretation')
  await expect(pendingCard).toContainText('retries its private interpretation internally')
  const pendingSnapshot = await snapshotForKey(interpretationKey)
  expect(pendingSnapshot.status).toBe('pending_interpretation')

  await page.reload()
  const interpretedCard = page.getByTestId(`agent-report-${interpretationId}`)
  await expect(interpretedCard).toContainText('status: interpreted')
  await expect(interpretedCard).toContainText('Unmatched')
  const interpretedSnapshot = await snapshotForKey(interpretationKey)
  expect(interpretedSnapshot.status).toBe('interpreted')
  expect(interpretationId).toBeTruthy()
  const interpretationFailures = await interpretationFailureCount(interpretationId)
  expect(interpretationFailures).toBeGreaterThanOrEqual(1)

  await mkdir('.omo/evidence/ticket-38', { recursive: true })
  await writeFile('.omo/evidence/ticket-38/e2e-idempotent-retry.json', `${JSON.stringify({
    timeoutErrorQueued: true,
    queuedItemsBeforeCancellation: 2,
    ownerScopedQueue: otherOwnerSawNoQueue,
    cancelledQueueId: cancelQueueId,
    cancelledRetryMessage,
    cancelledReportCount: cancelledSnapshot.count,
    cancellationAuditCount: cancellationAudits,
    deliveredReportId: deliveryReceipt.report_id,
    deliveredReportCount: deliveredSnapshot.count,
    deliveredDuplicateReportId: duplicateReceipt.report_id,
    sourceMetadataPreserved: deliveredSnapshot.sourceMetadataPreserved,
    pendingInterpretationStatus: pendingSnapshot.status,
    interpretedAfterInternalRetry: interpretedSnapshot.status === 'interpreted',
    interpretationFailureAuditCount: interpretationFailures,
  }, null, 2)}\n`)
})
