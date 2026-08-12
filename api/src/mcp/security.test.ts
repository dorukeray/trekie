import { describe, expect, it } from 'vitest'
import {
  validateLocalMcpRequest,
  validateWorkReportFormat,
} from './security.ts'

describe('MCP submission security boundary', () => {
  it('accepts an authenticated localhost request with a same-port origin', () => {
    const result = validateLocalMcpRequest(
      new Request('http://127.0.0.1:4581/mcp', {
        headers: {
          authorization: 'Bearer trekie_test-credential',
          host: '127.0.0.1:4581',
          origin: 'http://localhost:4581',
        },
      }),
      4581,
    )

    expect(result).toMatchObject({ ok: true, credential: 'trekie_test-credential' })
  })

  it('accepts the standard default-port localhost origin', () => {
    const result = validateLocalMcpRequest(
      new Request('http://127.0.0.1:4581/mcp', {
        headers: {
          authorization: 'Bearer trekie_test-credential',
          host: '127.0.0.1:4581',
          origin: 'http://localhost',
        },
      }),
      4581,
    )

    expect(result).toMatchObject({ ok: true, credential: 'trekie_test-credential' })
  })

  it('rejects a DNS-rebinding host and origin without touching the credential', () => {
    const result = validateLocalMcpRequest(
      new Request('http://127.0.0.1:4581/mcp', {
        headers: {
          authorization: 'Bearer trekie_sensitive-value',
          host: 'attacker.example:4581',
          origin: 'https://attacker.example',
        },
      }),
      4581,
    )

    expect(result).toMatchObject({ ok: false, status: 403, reason: 'host' })
    expect(JSON.stringify(result)).not.toContain('trekie_sensitive-value')
  })

  it('rejects unsupported Work Report formats with an upgrade path and no echo', () => {
    const result = validateWorkReportFormat('trekie.work-report/2')

    expect(result).toMatchObject({
      ok: false,
      field: 'format',
      category: 'version',
      supported: ['trekie.work-report/1'],
    })
    expect(JSON.stringify(result)).not.toContain('trekie.work-report/2')
  })
})
