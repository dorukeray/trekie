import { WORK_REPORT_FORMAT } from '../domain/agent-work-report.ts'

export const SUPPORTED_WORK_REPORT_FORMATS = [WORK_REPORT_FORMAT] as const
export type SupportedWorkReportFormat = (typeof SUPPORTED_WORK_REPORT_FORMATS)[number]

export type WorkReportFormatValidation =
  | Readonly<{ ok: true; format: SupportedWorkReportFormat }>
  | Readonly<{
      ok: false
      category: 'version'
      field: 'format'
      message: string
      supported: readonly SupportedWorkReportFormat[]
    }>

function unsupportedFormat(): WorkReportFormatValidation {
  return {
    ok: false,
    category: 'version',
    field: 'format',
    message: 'Unsupported Work Report format. Upgrade the bridge to a supported version.',
    supported: SUPPORTED_WORK_REPORT_FORMATS,
  }
}

export function validateWorkReportFormat(value: unknown): WorkReportFormatValidation {
  if (value === undefined || value === null) return { ok: true, format: WORK_REPORT_FORMAT }
  if (typeof value !== 'string') return unsupportedFormat()
  const supportedFormat = SUPPORTED_WORK_REPORT_FORMATS.find((format) => format === value)
  if (!supportedFormat) return unsupportedFormat()
  return { ok: true, format: supportedFormat }
}

export type LocalMcpRequestValidation =
  | Readonly<{ ok: true; credential: string }>
  | Readonly<{
      ok: false
      status: 401 | 403
      reason: 'credential' | 'host' | 'origin'
      message: string
    }>

const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'] as const
type LocalMcpDenialStatus = 401 | 403
type LocalMcpDenialReason = 'credential' | 'host' | 'origin'

function denied(
  status: LocalMcpDenialStatus,
  reason: LocalMcpDenialReason,
): LocalMcpRequestValidation {
  return {
    ok: false,
    status,
    reason,
    message: reason === 'credential'
      ? 'A valid local agent credential is required.'
      : 'The local MCP gateway accepts only authenticated localhost requests.',
  }
}

function localOrigin(origin: string): boolean {
  try {
    const url = new URL(origin)
    return url.protocol === 'http:' &&
      LOCAL_HOSTNAMES.some((hostname) => hostname === url.hostname) &&
      (url.port === '' || /^\d+$/.test(url.port))
  } catch {
    return false
  }
}

export function validateLocalMcpRequest(request: Request, port: number): LocalMcpRequestValidation {
  const host = request.headers.get('host')?.toLowerCase()
  const allowedHosts = LOCAL_HOSTNAMES.map((hostname) => `${hostname}:${port}`)
  if (!host || !allowedHosts.includes(host)) return denied(403, 'host')

  const origin = request.headers.get('origin')
  if (origin !== null && !localOrigin(origin)) return denied(403, 'origin')

  const authorization = request.headers.get('authorization')
  const credential = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!credential || credential.length > 300) return denied(401, 'credential')
  return { ok: true, credential }
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readWorkReportFormat(metadata: unknown): unknown {
  return isRecord(metadata) ? metadata['trekie/work-report-format'] : undefined
}
