import { describe, expect, it } from 'vitest'
import {
  deriveHierarchyProgress,
  resolveAreaRelation,
  validateAreaDraft,
  validateGoalDraft,
} from './goals-areas.ts'

describe('Goals and Areas domain rules', () => {
  it('rejects a Goal without its desired result, reason, horizon, or success criteria', () => {
    const result = validateGoalDraft({
      desiredResult: '',
      reason: '',
      timeHorizon: '',
      successCriteria: '',
      status: 'active',
    })

    expect(result).toEqual({
      ok: false,
      errors: {
        desiredResult: 'Describe the result this Goal should produce.',
        reason: 'Say why this Goal matters.',
        timeHorizon: 'Set a time horizon for this Goal.',
        successCriteria: 'Describe how you will know this Goal is succeeding.',
      },
    })
  })

  it('accepts an Area with a name and keeps optional description bounded', () => {
    const result = validateAreaDraft({
      name: '  Trekie  ',
      description: '  Product work and decisions.  ',
    })

    expect(result).toEqual({
      ok: true,
      draft: {
        name: 'Trekie',
        description: 'Product work and decisions.',
      },
    })
  })

  it('derives hierarchy progress from linked Project and Artifact evidence', () => {
    const progress = deriveHierarchyProgress([
      {
        id: 'active-project',
        name: 'Active Project',
        status: 'active',
        hasValidNextAction: true,
        hasArtifact: false,
      },
      {
        id: 'completed-project',
        name: 'Completed Project',
        status: 'completed',
        hasValidNextAction: false,
        hasArtifact: true,
      },
      {
        id: 'paused-project',
        name: 'Paused Project',
        status: 'paused',
        hasValidNextAction: false,
        hasArtifact: false,
      },
    ])

    expect(progress).toEqual({
      linkedProjectCount: 3,
      completedProjectCount: 1,
      activeProjectCount: 1,
      plannedProjectCount: 0,
      waitingProjectCount: 0,
      blockedProjectCount: 0,
      pausedProjectCount: 1,
      abandonedProjectCount: 0,
      artifactCount: 1,
      summary: '1 of 3 linked Projects completed · 1 Artifact recorded',
    })
  })

  it('labels direct and inherited Area relations without inventing hierarchy', () => {
    expect(resolveAreaRelation('area-1', 'area-2', 'area-1')).toBe('direct')
    expect(resolveAreaRelation(null, 'area-1', 'area-1')).toBe('inherited')
    expect(resolveAreaRelation(null, 'area-2', 'area-1')).toBe('none')
  })
})
