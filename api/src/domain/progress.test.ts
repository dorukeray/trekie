import { describe, expect, it } from 'vitest'
import {
  PROGRESS_EVENT_TYPES,
  applyMomentumEvent,
  decayMomentum,
  explainableXpFor,
  isMeaningfulProgressEvent,
} from './progress.ts'

describe('Progress rules', () => {
  it('only awards explained XP for evidence-bearing work', () => {
    expect(explainableXpFor('meaningful_focus')).toEqual({
      xp: 10,
      explanation: 'Meaningful Focus moved a Project forward.',
    })
    expect(explainableXpFor('artifact')).toEqual({
      xp: 20,
      explanation: 'An Artifact made the completed work tangible.',
    })
    expect(explainableXpFor('task_created')).toBeNull()
    expect(explainableXpFor('app_opened')).toBeNull()
  })

  it('keeps the allowed event vocabulary explicit and excludes app activity', () => {
    expect(PROGRESS_EVENT_TYPES).toEqual([
      'meaningful_focus',
      'project_advancement',
      'project_completion',
      'return_after_disruption',
      'scope_reduction',
      'decision',
      'artifact',
      'review',
      'recovery_progress',
    ])
    expect(isMeaningfulProgressEvent('task_created')).toBe(false)
    expect(isMeaningfulProgressEvent('app_opened')).toBe(false)
  })

  it('declines Momentum gradually without resetting after one inactive day', () => {
    expect(decayMomentum(60, 1)).toBe(58)
    expect(decayMomentum(60, 10)).toBe(40)
    expect(decayMomentum(60, 100)).toBe(0)
  })

  it('recognizes Recovery progress as a positive, non-punitive change', () => {
    expect(applyMomentumEvent(42, 'recovery_progress')).toEqual({
      momentum: 45,
      change: 3,
    })
    expect(applyMomentumEvent(99, 'meaningful_focus')).toEqual({
      momentum: 100,
      change: 1,
    })
  })
})
