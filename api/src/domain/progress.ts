export const PROGRESS_EVENT_TYPES = [
  'meaningful_focus',
  'project_advancement',
  'project_completion',
  'return_after_disruption',
  'scope_reduction',
  'decision',
  'artifact',
  'review',
  'recovery_progress',
] as const

export type ProgressEventType = (typeof PROGRESS_EVENT_TYPES)[number]
export type ProgressActivity = ProgressEventType | 'task_created' | 'app_opened'

type ExplainableXp = {
  readonly xp: number
  readonly explanation: string
}

const XP_BY_EVENT: Readonly<Record<ProgressEventType, ExplainableXp>> = {
  meaningful_focus: {
    xp: 10,
    explanation: 'Meaningful Focus moved a Project forward.',
  },
  project_advancement: {
    xp: 8,
    explanation: 'A concrete Project advancement was recorded.',
  },
  project_completion: {
    xp: 25,
    explanation: 'A Project reached an explicit completion record.',
  },
  return_after_disruption: {
    xp: 8,
    explanation: 'You returned to meaningful work after disruption.',
  },
  scope_reduction: {
    xp: 8,
    explanation: 'Scope was reduced to protect a smaller valuable result.',
  },
  decision: {
    xp: 8,
    explanation: 'A durable Decision reduced uncertainty for a Project.',
  },
  artifact: {
    xp: 20,
    explanation: 'An Artifact made the completed work tangible.',
  },
  review: {
    xp: 6,
    explanation: 'A Review turned experience into an explicit next step.',
  },
  recovery_progress: {
    xp: 5,
    explanation: 'Recovery progress protected continuity at reduced capacity.',
  },
}

export function explainableXpFor(activity: ProgressActivity): ExplainableXp | null {
  if (activity === 'task_created' || activity === 'app_opened') return null
  return XP_BY_EVENT[activity]
}

export function isMeaningfulProgressEvent(activity: string): activity is ProgressEventType {
  return PROGRESS_EVENT_TYPES.some((eventType) => eventType === activity)
}

export function decayMomentum(momentum: number, inactiveDays: number): number {
  const safeMomentum = Math.max(0, Math.min(100, momentum))
  const safeInactiveDays = Math.max(0, Math.floor(inactiveDays))
  return Math.max(0, safeMomentum - safeInactiveDays * 2)
}

export function applyMomentumEvent(
  momentum: number,
  eventType: ProgressEventType,
): { readonly momentum: number; readonly change: number } {
  const change = eventType === 'recovery_progress' ? 3 : 5
  const nextMomentum = Math.min(100, Math.max(0, momentum) + change)
  return { momentum: nextMomentum, change: nextMomentum - Math.max(0, momentum) }
}
