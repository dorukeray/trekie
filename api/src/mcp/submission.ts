import {
  AgentSubmissionError,
  authenticateCredential,
  deny,
  submitWorkReport,
} from './intake.ts'
import { validateWorkReportFormat } from './security.ts'
import type { WorkReportReceipt } from '../domain/agent-work-report.ts'

type VersionedSubmission = Readonly<{
  credential: string
  body: unknown
  cwd: string
  clientVersion?: string | null
  idempotencyKey?: string | null
  format?: unknown
  now?: Date
}>

export async function submitVersionedWorkReport(input: VersionedSubmission): Promise<WorkReportReceipt> {
  const now = input.now ?? new Date()
  const connection = await authenticateCredential(input.credential, now)
  const formatValidation = validateWorkReportFormat(input.format)
  if (!formatValidation.ok) {
    try {
      await deny({
        connection,
        category: formatValidation.category,
        code: 'invalid_argument',
        field: formatValidation.field,
        message: formatValidation.message,
        reason: 'unsupported_format',
        metadata: {
          field: formatValidation.field,
          category: formatValidation.category,
          supported: formatValidation.supported,
        },
      })
    } catch (cause) {
      if (cause instanceof AgentSubmissionError) {
        throw new AgentSubmissionError({
          code: cause.code,
          category: cause.category,
          field: cause.field,
          message: `${cause.message} Supported format: ${formatValidation.supported.join(', ')}.`,
        })
      }
      throw cause
    }
  }
  return submitWorkReport({
    credential: input.credential,
    body: input.body,
    cwd: input.cwd,
    clientVersion: input.clientVersion,
    idempotencyKey: input.idempotencyKey,
    now,
  })
}
