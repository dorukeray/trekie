import { AgentSubmissionError } from './intake.ts'
import { submitVersionedWorkReport } from './submission.ts'
import {
  readWorkReportFormat,
} from './security.ts'

export const MCP_SERVER_NAME = 'trekie-mcp-server' as const
export const MCP_SERVER_VERSION = '1.0.0' as const
export const MCP_TOOL_NAME = 'trekie_submit_work_report' as const

const SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
] as const
const DEFAULT_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0]

type JsonRpcId = string | number | null
type JsonRpcRequest = Readonly<{
  jsonrpc: '2.0'
  id?: JsonRpcId
  method: string
  params?: Record<string, unknown>
}>

export type JsonRpcResponse = Readonly<{
  jsonrpc: '2.0'
  id: JsonRpcId
  result?: unknown
  error?: Readonly<{
    code: number
    message: string
    data?: Readonly<Record<string, unknown>>
  }>
}>

const workReportInputSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://trekie.app/schemas/work-report-v1.json',
  title: 'Trekie Work Report v1',
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'work_kinds', 'completion'],
  properties: {
    summary: { type: 'string', minLength: 1, maxLength: 2000 },
    work_kinds: {
      type: 'array',
      minItems: 1,
      maxItems: 5,
      uniqueItems: true,
      items: {
        enum: [
          'implementation',
          'bug_fix',
          'design',
          'decision',
          'research',
          'investigation',
          'review',
          'refactor',
          'documentation',
          'release',
          'maintenance',
        ],
      },
    },
    completion: {
      enum: ['completed', 'meaningful_progress', 'blocked', 'interrupted', 'no_change'],
    },
    changes: {
      type: 'array',
      maxItems: 50,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['summary', 'kind', 'affected_refs'],
        properties: {
          summary: { type: 'string', minLength: 1, maxLength: 2000 },
          kind: {
            enum: ['behavior', 'interface', 'data', 'configuration', 'documentation', 'dependency', 'performance', 'security', 'other'],
          },
          affected_refs: {
            type: 'array',
            maxItems: 30,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 1000 },
          },
          user_visible_effect: { type: 'string', minLength: 1, maxLength: 2000 },
        },
      },
    },
    decisions: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['statement', 'rationale', 'alternatives', 'consequences'],
        properties: {
          statement: { type: 'string', minLength: 1, maxLength: 2000 },
          rationale: { type: 'string', minLength: 1, maxLength: 4000 },
          alternatives: { type: 'array', maxItems: 20, items: { type: 'string', minLength: 1, maxLength: 1000 } },
          consequences: { type: 'string', minLength: 1, maxLength: 4000 },
          reversal_conditions: { type: 'string', minLength: 1, maxLength: 2000 },
        },
      },
    },
    verification: {
      type: 'array',
      maxItems: 50,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['method', 'result', 'summary'],
        properties: {
          method: { enum: ['test', 'build', 'typecheck', 'lint', 'manual', 'review', 'benchmark', 'other'] },
          result: { enum: ['passed', 'failed', 'partial', 'not_run'] },
          command: { type: 'string', minLength: 1, maxLength: 2000 },
          summary: { type: 'string', minLength: 1, maxLength: 2000 },
          evidence_refs: {
            type: 'array',
            maxItems: 30,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 1000 },
          },
        },
      },
    },
    blockers: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['summary', 'kind', 'impact'],
        properties: {
          summary: { type: 'string', minLength: 1, maxLength: 2000 },
          kind: { enum: ['dependency', 'missing_information', 'technical', 'decision', 'access', 'environment', 'other'] },
          impact: { type: 'string', minLength: 1, maxLength: 2000 },
          evidence_refs: {
            type: 'array',
            maxItems: 30,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 1000 },
          },
        },
      },
    },
    open_questions: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'why_it_matters'],
        properties: {
          question: { type: 'string', minLength: 1, maxLength: 2000 },
          why_it_matters: { type: 'string', minLength: 1, maxLength: 2000 },
          evidence_refs: {
            type: 'array',
            maxItems: 30,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 1000 },
          },
        },
      },
    },
    artifacts: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'type', 'reference', 'summary'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 500 },
          type: { type: 'string', minLength: 1, maxLength: 100 },
          reference: { type: 'string', minLength: 1, maxLength: 1000 },
          summary: { type: 'string', minLength: 1, maxLength: 2000 },
          checksum_or_version: { type: 'string', minLength: 1, maxLength: 500 },
        },
      },
    },
    future_items: {
      type: 'array',
      maxItems: 30,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'title', 'description', 'agent_priority', 'priority_rationale', 'expected_value', 'consequence_if_ignored', 'urgency', 'estimated_effort', 'confidence'],
        properties: {
          kind: { enum: ['todo', 'expectation', 'risk', 'opportunity', 'technical_debt', 'investigation'] },
          title: { type: 'string', minLength: 1, maxLength: 500 },
          description: { type: 'string', minLength: 1, maxLength: 4000 },
          agent_priority: { type: 'integer', minimum: 1, maximum: 5 },
          priority_rationale: { type: 'string', minLength: 1, maxLength: 2000 },
          expected_value: { type: 'string', minLength: 1, maxLength: 2000 },
          consequence_if_ignored: { type: 'string', minLength: 1, maxLength: 2000 },
          urgency: { enum: ['now', 'next', 'soon', 'later', 'unspecified'] },
          estimated_effort: { enum: ['minutes', 'hours', 'days', 'weeks', 'unknown'] },
          confidence: { enum: ['low', 'medium', 'high'] },
          dependencies: {
            type: 'array',
            maxItems: 30,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 1000 },
          },
          affected_refs: {
            type: 'array',
            maxItems: 30,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 1000 },
          },
        },
      },
    },
  },
  anyOf: [
    { required: ['changes'], properties: { changes: { minItems: 1 } } },
    { required: ['decisions'], properties: { decisions: { minItems: 1 } } },
    { required: ['verification'], properties: { verification: { minItems: 1 } } },
    { required: ['blockers'], properties: { blockers: { minItems: 1 } } },
    { required: ['open_questions'], properties: { open_questions: { minItems: 1 } } },
    { required: ['artifacts'], properties: { artifacts: { minItems: 1 } } },
    { required: ['future_items'], properties: { future_items: { minItems: 1 } } },
  ],
} as const

export const WORK_REPORT_TOOL = {
  name: MCP_TOOL_NAME,
  description:
    'Submit one structured Work Report after completing a meaningful unit of repository work. Report what happened, what was decided, how it was verified, and what future work or expectations were discovered. Do not infer Trekie Tasks, Projects, priorities, deadlines, owners, or status changes. Do not submit secrets, credentials, hidden reasoning, raw prompt transcripts, or source blobs. Do not submit noise solely to create activity.',
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  inputSchema: workReportInputSchema,
} as const

function isRequest(value: unknown): value is JsonRpcRequest {
  if (!value || typeof value !== 'object') return false
  const request = value as Record<string, unknown>
  return request.jsonrpc === '2.0' && typeof request.method === 'string'
}

function response(id: JsonRpcId, result: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, result }
}

function errorResponse(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: Readonly<Record<string, unknown>>,
): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } }
}

function invalidRequest(id: JsonRpcId, message = 'Invalid JSON-RPC request.') {
  return errorResponse(id, -32600, message)
}

export function createMcpSession(input: Readonly<{
  credential: string
  cwd: string
  clientVersion?: string | null
}>) {
  let initialized = false
  let protocolVersion: string = DEFAULT_PROTOCOL_VERSION

  async function handleMessage(raw: unknown): Promise<JsonRpcResponse | null> {
    if (!isRequest(raw)) return invalidRequest(null)
    const id = raw.id ?? null
    const params = raw.params ?? {}
    if (params && typeof params !== 'object') return invalidRequest(id, 'Request params must be an object.')

    if (raw.method === 'initialize') {
      const requested = typeof params.protocolVersion === 'string' ? params.protocolVersion : null
      protocolVersion = requested && SUPPORTED_PROTOCOL_VERSIONS.includes(requested as typeof DEFAULT_PROTOCOL_VERSION)
        ? requested
        : DEFAULT_PROTOCOL_VERSION
      initialized = true
      return response(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
      })
    }

    if (raw.method === 'notifications/initialized' || raw.method === 'notifications/cancelled') {
      return null
    }
    if (raw.method === 'ping') {
      return response(id, {})
    }
    if (!initialized) return errorResponse(id, -32002, 'Initialize the Trekie MCP session before using tools.')

    if (raw.method === 'tools/list') {
      return response(id, { tools: [WORK_REPORT_TOOL] })
    }

    if (raw.method === 'tools/call') {
      const name = params.name
      if (name !== MCP_TOOL_NAME) {
        return errorResponse(id, -32602, 'That MCP tool is not available.')
      }
      const args = params.arguments
      if (!args || typeof args !== 'object' || Array.isArray(args)) {
        return errorResponse(id, -32602, 'Work Report arguments must be a JSON object.')
      }
      const meta = params._meta
      const idempotencyKey =
        meta && typeof meta === 'object' && !Array.isArray(meta) && typeof (meta as Record<string, unknown>)['trekie/idempotency-key'] === 'string'
          ? (meta as Record<string, string>)['trekie/idempotency-key']
          : null
      try {
        const receipt = await submitVersionedWorkReport({
          credential: input.credential,
          body: args,
          cwd: input.cwd,
          clientVersion: input.clientVersion,
          idempotencyKey,
          format: readWorkReportFormat(meta),
        })
        return response(id, {
          structuredContent: receipt,
          content: [{ type: 'text', text: JSON.stringify(receipt) }],
        })
      } catch (cause) {
        if (cause instanceof AgentSubmissionError) {
          return errorResponse(
            id,
            cause.code === 'unavailable' ? -32002 : -32001,
            cause.message,
            {
              category: cause.category,
              ...(cause.field ? { field: cause.field } : {}),
              ...(cause.supported ? { supported: cause.supported } : {}),
            },
          )
        }
        return errorResponse(id, -32002, 'Trekie could not accept the Work Report. Retry safely with the same bridge operation.')
      }
    }

    return errorResponse(id, -32601, 'That MCP method is not available.')
  }

  return { handleMessage }
}

export async function runMcpStdio(input: Readonly<{
  credential: string
  cwd: string
  clientVersion?: string | null
  stdin?: ReadableStream<Uint8Array>
  write?: (line: string) => void
}>): Promise<void> {
  const session = createMcpSession(input)
  const stream = input.stdin ?? Bun.stdin.stream()
  const write = input.write ?? ((line: string) => process.stdout.write(`${line}\n`))
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const chunk of stream) {
    buffer += decoder.decode(chunk, { stream: true })
    while (true) {
      const newline = buffer.indexOf('\n')
      if (newline < 0) break
      const line = buffer.slice(0, newline).trim()
      buffer = buffer.slice(newline + 1)
      if (!line) continue
      let raw: unknown
      try {
        raw = JSON.parse(line)
      } catch {
        write(JSON.stringify(invalidRequest(null, 'MCP messages must be newline-delimited JSON.')))
        continue
      }
      const result = await session.handleMessage(raw)
      if (result) write(JSON.stringify(result))
    }
  }
}
