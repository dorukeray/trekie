/**
 * Shared status vocabulary (Constitution §8.3). Status meaning always carries
 * text, never color alone (M10 §9.2).
 */
export const STATUS_LABELS: Record<string, string> = {
  planned: 'Planned',
  active: 'Active',
  waiting: 'Waiting',
  blocked: 'Blocked',
  paused: 'Paused',
  completed: 'Completed',
  abandoned: 'Abandoned',
}
