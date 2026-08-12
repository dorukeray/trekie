import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { auth } from './auth.ts'
import { startMcpHttpGateway } from './mcp/http.ts'
import { createTRPCContext } from './trpc/context.ts'

export type { AppRouter } from './trpc/router.ts'
import { appRouter } from './trpc/router.ts'

const PORT = Number(process.env.PORT ?? 3518)

/**
 * The web client runs on its own origin (http://localhost:3517 in dev,
 * app.trekie.com in production), so every response must carry CORS headers
 * and credentialed requests must pass the origin check.
 */
const ALLOWED_ORIGINS = new Set(
  process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(',') ?? ['http://localhost:3517'],
)

function corsHeaders(request: Request): Headers {
  const headers = new Headers()
  const origin = request.headers.get('origin')
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Vary', 'Origin')
  }
  headers.set('Access-Control-Allow-Credentials', 'true')
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type')
  headers.set('Access-Control-Max-Age', '86400')
  return headers
}

function withCors(request: Request, response: Response): Response {
  for (const [name, value] of corsHeaders(request)) {
    response.headers.set(name, value)
  }
  return response
}

const server = Bun.serve({
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) })
    }

    if (url.pathname.startsWith('/api/auth')) {
      return withCors(request, await auth.handler(request))
    }

    if (url.pathname === '/trpc' || url.pathname.startsWith('/trpc/')) {
      return withCors(
        request,
        await fetchRequestHandler({
          endpoint: '/trpc',
          req: request,
          router: appRouter,
          createContext: createTRPCContext,
        }),
      )
    }

    return new Response('Not found', { status: 404 })
  },
})

const configuredMcpHttpPort = process.env.TREKIE_MCP_HTTP_PORT
if (configuredMcpHttpPort) {
  const mcpHttpPort = Number(configuredMcpHttpPort)
  if (!Number.isInteger(mcpHttpPort) || mcpHttpPort < 1 || mcpHttpPort > 65535) {
    throw new Error('TREKIE_MCP_HTTP_PORT must be an integer between 1 and 65535.')
  }
  startMcpHttpGateway({ port: mcpHttpPort })
}

console.log(`Trekie API listening on http://localhost:${server.port}`)
