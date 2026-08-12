import { randomUUID } from 'node:crypto'
import { createMcpSession, type JsonRpcResponse } from './protocol.ts'
import { validateLocalMcpRequest } from './security.ts'

const MCP_PATH = '/mcp'
const MAX_SESSIONS = 64

type McpSession = ReturnType<typeof createMcpSession>
type HttpSession = Readonly<{
  credential: string
  session: McpSession
}>

export type McpHttpGatewayOptions = Readonly<{
  port: number
  cwd?: string
  clientVersion?: string | null
  sessions?: Map<string, HttpSession>
}>

function jsonResponse(body: unknown, status = 200, sessionId?: string): Response {
  const headers = new Headers({
    'content-type': 'application/json',
    'cache-control': 'no-store',
  })
  if (sessionId) headers.set('mcp-session-id', sessionId)
  return new Response(JSON.stringify(body), { status, headers })
}

function transportError(status: 401 | 403, message: string): Response {
  return jsonResponse({ error: { code: status === 401 ? 'unauthorized' : 'forbidden', message } }, status)
}

function isInitialize(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw) &&
    'method' in raw && raw.method === 'initialize'
}

async function parseJson(request: Request): Promise<unknown | Response> {
  const text = await request.text()
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed
  } catch (cause) {
    if (cause instanceof SyntaxError) return jsonResponse({ error: { code: 'invalid_json', message: 'MCP messages must be valid JSON.' } }, 400)
    throw cause
  }
}

function evictOldest(sessions: Map<string, HttpSession>): void {
  if (sessions.size < MAX_SESSIONS) return
  const oldest = sessions.keys().next()
  if (!oldest.done) sessions.delete(oldest.value)
}

export function createMcpHttpHandler(options: McpHttpGatewayOptions): (request: Request) => Promise<Response> {
  const sessions = options.sessions ?? new Map<string, HttpSession>()
  return async (request) => {
    const security = validateLocalMcpRequest(request, options.port)
    if (!security.ok) return transportError(security.status, security.message)
    if (request.method !== 'POST' || new URL(request.url).pathname !== MCP_PATH) {
      return jsonResponse({ error: { code: 'not_found', message: 'The local MCP endpoint was not found.' } }, 404)
    }

    const parsed = await parseJson(request)
    if (parsed instanceof Response) return parsed
    const requestedSessionId = request.headers.get('mcp-session-id')
    let sessionId = requestedSessionId
    let holder: HttpSession | undefined

    if (requestedSessionId) {
      holder = sessions.get(requestedSessionId)
      if (!holder) return jsonResponse({ error: { code: 'session_not_found', message: 'The local MCP session is no longer available.' } }, 404)
      if (holder.credential !== security.credential) return transportError(401, 'The local agent credential is invalid.')
    } else {
      if (!isInitialize(parsed)) return jsonResponse({ error: { code: 'session_required', message: 'Initialize the local MCP session before using tools.' } }, 400)
      sessionId = randomUUID()
      holder = {
        credential: security.credential,
        session: createMcpSession({
          credential: security.credential,
          cwd: request.headers.get('x-trekie-working-directory') ?? options.cwd ?? process.cwd(),
          clientVersion: request.headers.get('x-trekie-client-version') ?? options.clientVersion,
        }),
      }
      evictOldest(sessions)
      sessions.set(sessionId, holder)
    }

    if (!sessionId || !holder) return jsonResponse({ error: { code: 'session_required', message: 'Initialize the local MCP session before using tools.' } }, 400)
    const response: JsonRpcResponse | null = await holder.session.handleMessage(parsed)
    if (!response) return new Response(null, { status: 202, headers: { 'mcp-session-id': sessionId } })
    return jsonResponse(response, 200, sessionId)
  }
}

export function startMcpHttpGateway(options: McpHttpGatewayOptions): ReturnType<typeof Bun.serve> {
  return Bun.serve({
    hostname: '127.0.0.1',
    port: options.port,
    fetch: createMcpHttpHandler(options),
  })
}

function configuredPort(): number {
  const value = Number(process.env.TREKIE_MCP_HTTP_PORT ?? 0)
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error('TREKIE_MCP_HTTP_PORT must be an integer between 1 and 65535.')
  }
  return value
}

if (import.meta.main) {
  const server = startMcpHttpGateway({ port: configuredPort() })
  console.error(`Trekie local MCP HTTP gateway listening on http://127.0.0.1:${server.port}${MCP_PATH}`)
}
