import { describe, expect, it } from 'vitest'
import { createMcpSession, MCP_TOOL_NAME } from './protocol.ts'

describe('Trekie MCP protocol surface', () => {
  it('negotiates one tool and no readable or subscribable Trekie capabilities', async () => {
    const session = createMcpSession({ credential: 'test', cwd: '/tmp' })
    const initialized = await session.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', clientInfo: { name: 'local-test', version: '1' } },
    })
    const listed = await session.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' })

    expect(initialized).toMatchObject({
      result: {
        serverInfo: { name: 'trekie-mcp-server' },
        capabilities: { tools: { listChanged: false } },
      },
    })
    if (!listed || !('result' in listed)) throw new Error('tools/list did not return a result')
    const tools = (listed.result as { tools: Array<Record<string, unknown>> }).tools
    expect(tools).toHaveLength(1)
    expect(tools[0]?.name).toBe(MCP_TOOL_NAME)
    expect(JSON.stringify(initialized)).not.toMatch(/resources|prompts|subscription|search|read/i)
    expect(JSON.stringify(tools[0])).not.toMatch(/projectId|taskId|memberId|permission|interpretation/i)
  })

  it('does not provide read methods or alternate tools', async () => {
    const session = createMcpSession({ credential: 'test', cwd: '/tmp' })
    await session.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })

    await expect(session.handleMessage({ jsonrpc: '2.0', id: 2, method: 'resources/list' })).resolves.toMatchObject({
      error: { code: -32601 },
    })
    await expect(session.handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'trekie_read_today', arguments: {} } })).resolves.toMatchObject({
      error: { code: -32602 },
    })
  })

  it('publishes a strict model-filled schema with no Trekie identifier fields', async () => {
    const session = createMcpSession({ credential: 'test', cwd: '/tmp' })
    await session.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
    const listed = await session.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    if (!listed || !('result' in listed)) throw new Error('tools/list did not return a result')
    const tool = (listed.result as { tools: Array<{ name: string; inputSchema: Record<string, unknown> }> }).tools[0]
    expect(tool.name).toBe(MCP_TOOL_NAME)
    expect(tool.inputSchema).toMatchObject({ type: 'object', additionalProperties: false })
    expect(JSON.stringify(tool.inputSchema)).not.toMatch(/projectId|taskId|memberId|permissionId|goalId|noteId|decisionId/i)
  })
})
