import { describe, expect, it } from 'vitest'
import { createMcpHttpHandler } from './http.ts'

const handler = createMcpHttpHandler({ port: 4581, cwd: '/tmp' })

describe('localhost MCP HTTP gateway', () => {
  it('rejects a rebinding host before parsing or authenticating the message', async () => {
    const response = await handler(new Request('http://127.0.0.1:4581/mcp', {
      method: 'POST',
      headers: {
        authorization: 'Bearer trekie_sensitive-value',
        host: 'attacker.example:4581',
        origin: 'https://attacker.example',
      },
      body: '{"jsonrpc":"2.0"}',
    }))

    expect(response.status).toBe(403)
    expect(await response.text()).not.toContain('trekie_sensitive-value')
  })

  it('requires a bearer credential on an otherwise valid localhost request', async () => {
    const response = await handler(new Request('http://127.0.0.1:4581/mcp', {
      method: 'POST',
      headers: { host: '127.0.0.1:4581' },
      body: '{"jsonrpc":"2.0"}',
    }))

    expect(response.status).toBe(401)
    expect(await response.text()).not.toMatch(/allowed|root|credential.*trekie_/i)
  })
})
