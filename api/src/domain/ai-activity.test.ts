import { describe, expect, it } from 'vitest'
import {
  AI_SCOPES,
  canTransitionProposal,
  defaultScopeEnabled,
  isAiScope,
  proposalStatusLabel,
} from './ai-activity.ts'

describe('AI activity governance', () => {
  it('keeps all scopes plain-language and enabled by default', () => {
    expect(AI_SCOPES).toEqual(['planning', 'inbox', 'knowledge', 'focus', 'reviews'])
    expect(defaultScopeEnabled(undefined)).toBe(true)
    expect(defaultScopeEnabled({ enabled: false })).toBe(false)
    expect(isAiScope('planning')).toBe(true)
    expect(isAiScope('hidden_reasoning')).toBe(false)
  })

  it('allows governed outcomes but never rewrites an accepted proposal', () => {
    expect(canTransitionProposal('draft', 'presented')).toBe(true)
    expect(canTransitionProposal('presented', 'accepted')).toBe(true)
    expect(canTransitionProposal('presented', 'rejected')).toBe(true)
    expect(canTransitionProposal('presented', 'expired')).toBe(true)
    expect(canTransitionProposal('accepted', 'reversed')).toBe(true)
    expect(canTransitionProposal('rejected', 'accepted')).toBe(false)
    expect(canTransitionProposal('reversed', 'accepted')).toBe(false)
    expect(proposalStatusLabel('reversed')).toBe('Reversed')
  })
})
