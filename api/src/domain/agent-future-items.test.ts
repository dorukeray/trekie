import { describe, expect, it } from 'vitest'
import {
  buildFutureItemProposal,
  futureItemEvidence,
  parseFutureItemProposalDiff,
  type FutureItemForGovernance,
} from './agent-future-items.ts'

const futureItem: FutureItemForGovernance = {
  kind: 'risk',
  title: 'Protect the receipt-only boundary',
  description: 'Keep the agent integration unable to read private Trekie state.',
  agentPriority: 5,
  priorityRationale: 'A read capability would cross the product boundary.',
  expectedValue: 'The integration remains useful without exposing private state.',
  consequenceIfIgnored: 'A later change could accidentally expose personal data.',
  urgency: 'now',
  estimatedEffort: 'hours',
  confidence: 'high',
}

describe('governed agent future items', () => {
  it('keeps agent priority as labeled evidence and makes a consequential proposal approval-bound', () => {
    const evidence = futureItemEvidence(futureItem)
    const proposal = buildFutureItemProposal({
      item: futureItem,
      project: {
        id: 'project-1',
        name: 'Finalize Trekie product architecture',
        status: 'active',
        revision: 3,
      },
      desiredStatus: 'paused',
    })

    expect(evidence).toContain('Agent-reported priority: 5/5')
    expect(evidence).toContain('evidence only; not Trekie priority')
    expect(proposal.recommendation).toContain('editable proposal')
    expect(proposal.effect).toContain('human approval')
    expect(proposal.reversal).toContain('reverse')
    expect(proposal.diff).toEqual({
      action: 'change_project_status',
      futureItemId: null,
      projectId: 'project-1',
      projectRevision: 3,
      priorStatus: 'active',
      desiredStatus: 'paused',
    })
    expect(proposal.agentPriority).toBe(5)
  })

  it('rejects malformed or no-op proposal state instead of interpreting untrusted stored JSON', () => {
    expect(parseFutureItemProposalDiff({
      action: 'change_project_status',
      futureItemId: 'item-1',
      projectId: 'project-1',
      projectRevision: 3,
      priorStatus: 'active',
      desiredStatus: 'completed',
    })).toBeNull()
    expect(() => buildFutureItemProposal({
      item: futureItem,
      project: { id: 'project-1', name: 'Architecture', status: 'active', revision: 3 },
      desiredStatus: 'active',
    })).toThrow(/already current/)
  })
})
