import { describe, expect, it } from 'vitest'
import {
  DEPENDENCY_AFFECTED_STATUSES,
  DEPENDENCY_STATUSES,
  MAX_DEPENDENCY_ALTERNATIVE_LENGTH,
  MAX_DEPENDENCY_FOLLOWUP_LENGTH,
  MAX_DEPENDENCY_OWNER_LENGTH,
  MAX_DEPENDENCY_REQUIRED_LENGTH,
  UNBLOCK_PROPOSAL_STATUSES,
  buildUnblockProposals,
  cancelDependencyRules,
  decideUnblockProposalRules,
  reopenDependencyRules,
  reopenReappliesStatusRules,
  resolveDependencyRules,
  validateDependencyDraft,
} from './dependencies.ts'

describe('validateDependencyDraft (M05 §4.17)', () => {
  it('accepts a complete Dependency draft with optional fields', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'Approval from the design lead',
      ownerOrSource: 'Ana (design lead)',
      followUp: 'Check in Thursday',
      alternativeWork: 'Draft the landing page copy',
      affectedTaskStatus: 'waiting',
      affectedTaskIds: ['task-1', 'task-2'],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.whatIsRequired).toBe('Approval from the design lead')
    expect(result.draft.ownerOrSource).toBe('Ana (design lead)')
    expect(result.draft.followUp).toBe('Check in Thursday')
    expect(result.draft.alternativeWork).toBe('Draft the landing page copy')
    expect(result.draft.affectedTaskStatus).toBe('waiting')
    expect(result.draft.affectedTaskIds).toEqual(['task-1', 'task-2'])
  })

  it('accepts a minimal Dependency draft', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      affectedTaskStatus: 'blocked',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.ownerOrSource).toBeNull()
    expect(result.draft.followUp).toBeNull()
    expect(result.draft.alternativeWork).toBeNull()
  })

  it('trims and normalizes affected Task ids (dedupe, drop blanks)', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      affectedTaskStatus: 'waiting',
      affectedTaskIds: [' task-1 ', 'task-1', '', 'task-2'],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.affectedTaskIds).toEqual(['task-1', 'task-2'])
  })

  it('rejects an empty required item', () => {
    const result = validateDependencyDraft({
      whatIsRequired: '   ',
      affectedTaskStatus: 'blocked',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.whatIsRequired).toMatch(/required to proceed/i)
  })

  it('rejects a required item exceeding the length cap', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'x'.repeat(MAX_DEPENDENCY_REQUIRED_LENGTH + 1),
      affectedTaskStatus: 'blocked',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.whatIsRequired).toMatch(/under/)
  })

  it('rejects an owner or source exceeding its cap', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      ownerOrSource: 'x'.repeat(MAX_DEPENDENCY_OWNER_LENGTH + 1),
      affectedTaskStatus: 'blocked',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.ownerOrSource).toMatch(/under/)
  })

  it('rejects a follow-up exceeding its cap', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      followUp: 'x'.repeat(MAX_DEPENDENCY_FOLLOWUP_LENGTH + 1),
      affectedTaskStatus: 'blocked',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.followUp).toMatch(/under/)
  })

  it('rejects alternative work exceeding its cap', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      alternativeWork: 'x'.repeat(MAX_DEPENDENCY_ALTERNATIVE_LENGTH + 1),
      affectedTaskStatus: 'blocked',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.alternativeWork).toMatch(/under/)
  })

  it('rejects an unknown affected Task status', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      affectedTaskStatus: 'stuck',
      affectedTaskIds: ['task-1'],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.affectedTaskStatus).toMatch(/Blocked or Waiting/)
  })

  it('rejects a Dependency with no affected Tasks', () => {
    const result = validateDependencyDraft({
      whatIsRequired: 'A decision',
      affectedTaskStatus: 'blocked',
      affectedTaskIds: [],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.affectedTaskIds).toMatch(/at least one affected Task/)
  })
})

describe('Dependency lifecycle (M06 §5.2)', () => {
  it('allows resolving an open Dependency', () => {
    expect(resolveDependencyRules({ dependencyStatus: 'open' })).toEqual({ ok: true })
  })

  it('refuses to resolve an already resolved Dependency', () => {
    const result = resolveDependencyRules({ dependencyStatus: 'resolved' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already resolved/)
  })

  it('refuses to resolve a cancelled Dependency', () => {
    const result = resolveDependencyRules({ dependencyStatus: 'cancelled' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/cancelled/)
  })

  it('allows cancelling an open Dependency', () => {
    expect(cancelDependencyRules({ dependencyStatus: 'open' })).toEqual({ ok: true })
  })

  it('refuses to cancel an already cancelled Dependency', () => {
    const result = cancelDependencyRules({ dependencyStatus: 'cancelled' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already cancelled/)
  })

  it('refuses to cancel a resolved Dependency', () => {
    const result = cancelDependencyRules({ dependencyStatus: 'resolved' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/resolved/)
  })

  it('allows reopening only a cancelled Dependency', () => {
    expect(reopenDependencyRules({ dependencyStatus: 'cancelled' })).toEqual({
      ok: true,
    })
    expect(reopenDependencyRules({ dependencyStatus: 'open' }).ok).toBe(false)
    expect(reopenDependencyRules({ dependencyStatus: 'resolved' }).ok).toBe(false)
  })

  it('rejects an unknown status everywhere', () => {
    expect(resolveDependencyRules({ dependencyStatus: 'weird' }).ok).toBe(false)
    expect(cancelDependencyRules({ dependencyStatus: 'weird' }).ok).toBe(false)
    expect(reopenDependencyRules({ dependencyStatus: 'weird' }).ok).toBe(false)
  })
})

describe('buildUnblockProposals (PROJECT-10: propose, never silently change)', () => {
  it('proposes ready for every blocked or waiting affected Task', () => {
    const proposals = buildUnblockProposals({
      whatIsRequired: 'Approval from the design lead',
      affectedTasks: [
        { taskId: 'task-1', status: 'blocked' },
        { taskId: 'task-2', status: 'waiting' },
      ],
    })
    expect(proposals).toHaveLength(2)
    expect(proposals[0]).toMatchObject({
      taskId: 'task-1',
      fromStatus: 'blocked',
      toStatus: 'ready',
    })
    expect(proposals[1]).toMatchObject({
      taskId: 'task-2',
      fromStatus: 'waiting',
      toStatus: 'ready',
    })
  })

  it('carries reason, effect, and reversal on every proposal', () => {
    const proposals = buildUnblockProposals({
      whatIsRequired: 'Approval',
      affectedTasks: [{ taskId: 'task-1', status: 'blocked' }],
    })
    expect(proposals).toHaveLength(1)
    expect(proposals[0].reason).toMatch(/Approval/)
    expect(proposals[0].effect).toMatch(/blocked to ready/)
    expect(proposals[0].reversal).toMatch(/reopened/)
  })

  it('never proposes for Tasks in any other state', () => {
    const proposals = buildUnblockProposals({
      whatIsRequired: 'Approval',
      affectedTasks: [
        { taskId: 'task-1', status: 'ready' },
        { taskId: 'task-2', status: 'in_progress' },
        { taskId: 'task-3', status: 'completed' },
        { taskId: 'task-4', status: 'planned' },
      ],
    })
    expect(proposals).toEqual([])
  })

  it('produces no proposals when there is nothing to unblock', () => {
    const proposals = buildUnblockProposals({
      whatIsRequired: 'Approval',
      affectedTasks: [],
    })
    expect(proposals).toEqual([])
  })
})

describe('decideUnblockProposalRules', () => {
  it('allows deciding a proposed proposal', () => {
    expect(decideUnblockProposalRules({ proposalStatus: 'proposed' })).toEqual({
      ok: true,
    })
  })

  it('refuses to re-decide an accepted or rejected proposal', () => {
    expect(decideUnblockProposalRules({ proposalStatus: 'accepted' }).ok).toBe(false)
    expect(decideUnblockProposalRules({ proposalStatus: 'rejected' }).ok).toBe(false)
  })

  it('rejects an unknown proposal status', () => {
    expect(decideUnblockProposalRules({ proposalStatus: 'weird' }).ok).toBe(false)
  })
})

describe('reopenReappliesStatusRules', () => {
  it('re-marks only executable Tasks not already at the affected status', () => {
    const result = reopenReappliesStatusRules({
      affectedTaskStatus: 'blocked',
      affectedTasks: [
        { taskId: 'task-1', status: 'ready' },
        { taskId: 'task-2', status: 'blocked' },
        { taskId: 'task-3', status: 'completed' },
        { taskId: 'task-4', status: 'cancelled' },
        { taskId: 'task-5', status: 'waiting' },
      ],
    })
    expect(result).toEqual({ ok: true, taskIds: ['task-1', 'task-5'] })
  })

  it('returns an empty list when nothing needs re-marking', () => {
    const result = reopenReappliesStatusRules({
      affectedTaskStatus: 'waiting',
      affectedTasks: [
        { taskId: 'task-1', status: 'waiting' },
        { taskId: 'task-2', status: 'completed' },
      ],
    })
    expect(result).toEqual({ ok: true, taskIds: [] })
  })
})

describe('lifecycle enums match M06 §5.2', () => {
  it('lists the three Dependency statuses', () => {
    expect(DEPENDENCY_STATUSES).toEqual(['open', 'resolved', 'cancelled'])
  })

  it('lists the two affected-Task statuses', () => {
    expect(DEPENDENCY_AFFECTED_STATUSES).toEqual(['blocked', 'waiting'])
  })

  it('lists the three proposal statuses', () => {
    expect(UNBLOCK_PROPOSAL_STATUSES).toEqual([
      'proposed',
      'accepted',
      'rejected',
    ])
  })
})
