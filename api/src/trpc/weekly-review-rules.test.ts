import { describe, expect, it } from 'vitest'
import type { WeeklyReviewSnapshot } from './weekly-review-data.ts'
import {
  ensureExpectedStage,
  validateCommitmentInputs,
  validateProcessInputs,
} from './weekly-review-rules.ts'

const snapshot: WeeklyReviewSnapshot = {
  review: { id: 'review-1', status: 'in_progress', step: 'decide', revision: 2, plan: null, experiment: null },
  processItems: [{ id: 'item-1', sourceId: 'capture:1', sourceType: 'inbox', projectId: null, title: 'Inbox', detail: 'A thought', decision: null, note: null }],
  commitments: [{ id: 'commitment-1', projectId: 'project-1', projectRevision: 4, projectName: 'Project', currentStatus: 'active', nextAction: 'Do the next thing', disposition: null, reason: null }],
  understand: { plannedDays: 1, focusSessions: 1, projectMovements: 1, decisions: 0, artifacts: 0 },
}

describe('Weekly Review API guards', () => {
  it('rejects an unknown Process source instead of accepting a foreign owner item', () => {
    expect(() => validateProcessInputs(snapshot, [{ sourceId: 'capture:other', decision: 'defer', note: '' }])).toThrow('no longer available')
  })

  it('rejects a commitment decision based on an old Project revision', () => {
    expect(() => validateCommitmentInputs(snapshot, [{ projectId: 'project-1', projectRevision: 3, disposition: 'active', reason: '' }])).toThrow('changed')
  })

  it('only permits the next stage, preserving interruption order', () => {
    expect(() => ensureExpectedStage(snapshot, 'plan', false)).not.toThrow()
    expect(() => ensureExpectedStage(snapshot, 'improve', false)).toThrow('in order')
  })
})
