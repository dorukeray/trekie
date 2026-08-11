import { describe, expect, it } from 'vitest'
import {
  applySharedCommitmentChange,
  canApproveSharedCommitment,
  canTransitionSharedCommitmentProposal,
} from './shared-commitments.ts'

const current = {
  assigneeId: null,
  commitment: null,
  deadline: null,
  priority: null,
  isProtected: false,
} as const

describe('shared commitment rules', () => {
  it('builds a proposed assignment without changing the accepted state', () => {
    expect(applySharedCommitmentChange(current, 'assignment', 'member-1')).toEqual({
      ok: true,
      value: { ...current, assigneeId: 'member-1' },
    })
  })

  it('validates bounded shared planning values', () => {
    expect(applySharedCommitmentChange(current, 'priority', 6)).toEqual({
      ok: false,
      message: 'Shared priority must be a whole number from 1 to 5.',
    })
    expect(applySharedCommitmentChange(current, 'deadline', '2026-02-30')).toEqual({
      ok: false,
      message: 'Use a valid calendar date for the shared deadline.',
    })
    expect(applySharedCommitmentChange(current, 'protected', 'yes')).toEqual({
      ok: false,
      message: 'Protected shared work needs an explicit yes or no.',
    })
  })

  it('rejects no-op proposals so history describes a real coordination action', () => {
    expect(applySharedCommitmentChange({ ...current, priority: 3 }, 'priority', 3)).toEqual({
      ok: false,
      message: 'That shared value is already current.',
    })
  })

  it('requires the affected member for approval and resolution', () => {
    expect(canApproveSharedCommitment('member-1', 'member-1')).toBe(true)
    expect(canApproveSharedCommitment('owner-1', 'member-1')).toBe(false)
  })

  it('keeps proposal transitions explicit', () => {
    expect(canTransitionSharedCommitmentProposal('proposed', 'approve')).toBe(true)
    expect(canTransitionSharedCommitmentProposal('rejected', 'approve')).toBe(false)
    expect(canTransitionSharedCommitmentProposal('conflict', 'resolve')).toBe(true)
    expect(canTransitionSharedCommitmentProposal('proposed', 'resolve')).toBe(false)
  })
})
