export const QUEUED_WORK_REPORT_STATUSES = ['pending', 'delivering', 'cancelled'] as const
export type QueuedWorkReportStatus = (typeof QUEUED_WORK_REPORT_STATUSES)[number]

export type QueuedWorkReportState = Readonly<{
  status: QueuedWorkReportStatus
  revision: number
}>

export type QueuedWorkReportTransition =
  | Readonly<{ ok: true; status: QueuedWorkReportStatus; revision: number }>
  | Readonly<{
      ok: false
      reason: 'delivery_started' | 'already_cancelled' | 'not_deliverable'
      status: QueuedWorkReportStatus
      revision: number
    }>

function assertNever(value: never): never {
  throw new Error(`Unexpected queued Work Report value: ${String(value)}`)
}

export function transitionQueuedReport(
  state: QueuedWorkReportState,
  action: 'cancel' | 'claim' | 'retry',
): QueuedWorkReportTransition {
  switch (action) {
    case 'cancel':
      switch (state.status) {
        case 'pending':
          return { ok: true, status: 'cancelled', revision: state.revision + 1 }
        case 'delivering':
          return { ok: false, reason: 'delivery_started', status: state.status, revision: state.revision }
        case 'cancelled':
          return { ok: false, reason: 'already_cancelled', status: state.status, revision: state.revision }
        default:
          return assertNever(state.status)
      }
    case 'claim':
      if (state.status === 'pending') return { ok: true, status: 'delivering', revision: state.revision + 1 }
      return { ok: false, reason: 'not_deliverable', status: state.status, revision: state.revision }
    case 'retry':
      if (state.status === 'delivering') return { ok: true, status: 'pending', revision: state.revision + 1 }
      return { ok: false, reason: 'not_deliverable', status: state.status, revision: state.revision }
    default:
      return assertNever(action)
  }
}
