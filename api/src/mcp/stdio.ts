import { runMcpStdio } from './protocol.ts'

if (import.meta.main) {
  await runMcpStdio({
    credential: process.env.TREKIE_MCP_CREDENTIAL ?? '',
    cwd: process.cwd(),
    clientVersion: process.env.TREKIE_MCP_CLIENT_VERSION ?? null,
  })
}
