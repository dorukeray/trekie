import { describe, expect, it } from 'vitest'
import {
  acceptClassificationRules,
  attentionTradeOff,
  archiveCaptureRules,
  buildSuggestionContract,
  defaultPayload,
  deleteCaptureRules,
  editSuggestionRules,
  INBOX_DESTINATIONS,
  promotionApprovalCheck,
  recoverCaptureRules,
  requiresAttentionTradeOff,
  suggestDestination,
  validateBatchItems,
  validateSuggestionPayload,
} from './inbox.ts'

const CAPTURE = 'Should the Focus screen hide unrelated projects?'

describe('suggestDestination (Ticket 13 heuristics, M05 §4.20)', () => {
  it('suggests Question for a capture that ends with a question mark', () => {
    const suggestion = suggestDestination(CAPTURE)
    expect(suggestion.destination).toBe('question')
    expect(suggestion.reason).toMatch(/open question/i)
    expect(suggestion.evidence).toMatch(/question/i)
  })

  it('suggests Question for a capture that starts with a question word', () => {
    expect(suggestDestination('why does the plan need buffer?').destination).toBe(
      'question',
    )
  })

  it('suggests Task for a capture that starts with an action verb', () => {
    const suggestion = suggestDestination('Write the Focus interaction spec')
    expect(suggestion.destination).toBe('task')
    expect(suggestion.evidence).toMatch(/action verb/i)
  })

  it('suggests Decision when the word decision appears', () => {
    expect(suggestDestination('We decided to split the API').destination).toBe(
      'decision',
    )
  })

  it('suggests Idea for a what-if capture', () => {
    expect(suggestDestination('what if the resume screen started in Focus').destination).toBe(
      'idea',
    )
  })

  it('suggests Source for a link-like capture', () => {
    expect(
      suggestDestination('https://example.com/interaction-spec').destination,
    ).toBe('source')
  })

  it('suggests Project when the word project appears', () => {
    expect(suggestDestination('plan the Trekie launch project').destination).toBe(
      'project',
    )
  })

  it('defaults to Note for a neutral thought', () => {
    const suggestion = suggestDestination('Notes on the Trekie architecture')
    expect(suggestion.destination).toBe('note')
    expect(suggestion.reason).toMatch(/no commitment signal/i)
  })

  it('question signals beat project keywords (question checked first)', () => {
    expect(suggestDestination('Should we start the launch project?').destination).toBe(
      'question',
    )
  })
})

describe('requiresAttentionTradeOff (M04 §3.2 step 8, US-36)', () => {
  it('requires the trade-off for Task and Project destinations', () => {
    expect(requiresAttentionTradeOff('task')).toBe(true)
    expect(requiresAttentionTradeOff('project')).toBe(true)
  })

  it('does not require the trade-off for reference or knowledge destinations', () => {
    for (const destination of ['note', 'idea', 'question', 'source', 'decision']) {
      expect(requiresAttentionTradeOff(destination)).toBe(false)
    }
  })
})

describe('buildSuggestionContract (M07 §6.2 proposal contract)', () => {
  it('surfaces recommendation, reason, evidence, effect, and reversal', () => {
    const contract = buildSuggestionContract(
      'question',
      suggestDestination(CAPTURE),
    )
    expect(contract.recommendation).toMatch(/Question/i)
    expect(contract.reason.length).toBeGreaterThan(0)
    expect(contract.evidence.length).toBeGreaterThan(0)
    expect(contract.effect).toMatch(/Inbox, unchanged/i)
    expect(contract.reversal).toMatch(/capture is always preserved/i)
  })
})

describe('validateSuggestionPayload (editable, per-destination required fields)', () => {
  it('accepts a complete Task payload with project', () => {
    const result = validateSuggestionPayload(
      'task',
      {
        action: 'Write the spec',
        definitionOfDone: 'Every screen is specified',
        projectId: 'proj-1',
      },
    )
    expect(result.ok).toBe(true)
  })

  it('rejects a Task payload missing its definition of done', () => {
    const result = validateSuggestionPayload(
      'task',
      { action: 'Write the spec', definitionOfDone: '', projectId: 'proj-1' },
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/done mean for this task/i)
  })

  it('rejects a Question payload missing why it matters', () => {
    const result = validateSuggestionPayload(
      'question',
      { text: 'What is the plan?', whyItMatters: '', projectId: 'proj-1' },
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/why the answer matters/i)
  })

  it('accepts a Note payload with content only (title optional)', () => {
    const result = validateSuggestionPayload(
      'note',
      { title: '', content: 'A passing thought.' },
    )
    expect(result.ok).toBe(true)
  })

  it('rejects an empty Source reference', () => {
    const result = validateSuggestionPayload('source', { reference: '  ' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/source reference/i)
  })

  it('rejects a Decision payload without a rationale', () => {
    const result = validateSuggestionPayload(
      'decision',
      { statement: 'Split the API', context: 'The monolith grew', rationale: '', projectId: 'proj-1' },
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/rather than the alternatives/i)
  })

  it('rejects a Project payload without a definition of done', () => {
    const result = validateSuggestionPayload(
      'project',
      { name: '', purpose: 'It matters', desiredResult: 'A result', definitionOfDone: '' },
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/what does done mean/i)
  })

  it('rejects an unknown destination', () => {
    const result = validateSuggestionPayload('archive', {})
    expect(result.ok).toBe(false)
  })

  it('trims payload fields so accepted objects match the regular validators', () => {
    const result = validateSuggestionPayload(
      'question',
      { text: '  What is the plan?  ', whyItMatters: '  It guides the day  ', projectId: 'proj-1' },
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.text).toBe('What is the plan?')
    expect(result.payload.whyItMatters).toBe('It guides the day')
  })
})

describe('defaultPayload (M05 §4.20: edit rather than retype)', () => {
  it('pre-fills the capture content into the content-bearing field', () => {
    expect(defaultPayload('note', CAPTURE).content).toBe(CAPTURE)
    expect(defaultPayload('task', CAPTURE).action).toBe(CAPTURE)
    expect(defaultPayload('question', CAPTURE).text).toBe(CAPTURE)
    expect(defaultPayload('project', CAPTURE).desiredResult).toBe(CAPTURE)
  })

  it('covers every destination with a payload shape', () => {
    for (const destination of INBOX_DESTINATIONS) {
      const payload = defaultPayload(destination, CAPTURE)
      expect(Object.keys(payload).length).toBeGreaterThan(0)
    }
  })
})

describe('acceptClassificationRules (US-34: only confirmed destinations apply)', () => {
  it('allows routing an unprocessed live capture', () => {
    expect(
      acceptClassificationRules({ captureStatus: 'inbox', captureDeleted: false })
        .ok,
    ).toBe(true)
  })

  it('refuses to route an already routed capture twice', () => {
    const result = acceptClassificationRules({
      captureStatus: 'routed',
      captureDeleted: false,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already been routed/i)
  })

  it('refuses a soft-deleted capture', () => {
    const result = acceptClassificationRules({
      captureStatus: 'inbox',
      captureDeleted: true,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/could not be found/i)
  })

  it('refuses archived and deleted captures', () => {
    for (const status of ['archived', 'deleted']) {
      expect(
        acceptClassificationRules({ captureStatus: status, captureDeleted: false })
          .ok,
      ).toBe(false)
    }
  })
})

describe('editSuggestionRules (proposals stay editable until accepted)', () => {
  it('allows editing a pending suggestion', () => {
    expect(editSuggestionRules({ suggestionStatus: 'pending' }).ok).toBe(true)
  })

  it('allows creating a suggestion where none exists', () => {
    expect(editSuggestionRules({ suggestionStatus: null }).ok).toBe(true)
  })

  it('refuses to edit a decided suggestion', () => {
    for (const status of ['accepted', 'rejected']) {
      const result = editSuggestionRules({ suggestionStatus: status })
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.message).toMatch(/already been decided/i)
    }
  })
})

describe('promotionApprovalCheck (US-36, INBOX-03: reject = no activation)', () => {
  it('refuses activation of a commitment without trade-off approval', () => {
    const result = promotionApprovalCheck({
      destination: 'task',
      tradeOffApproved: false,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/attention trade-off/i)
  })

  it('allows activation of a commitment with approval', () => {
    expect(
      promotionApprovalCheck({ destination: 'project', tradeOffApproved: true })
        .ok,
    ).toBe(true)
  })

  it('does not gate non-commitment destinations', () => {
    expect(
      promotionApprovalCheck({ destination: 'note', tradeOffApproved: false }).ok,
    ).toBe(true)
  })
})

describe('attentionTradeOff (M04 §3.2 step 8, M12 §11.5)', () => {
  it('names the accepted plan and the cost when a plan exists', () => {
    const tradeOff = attentionTradeOff('task', {
      capacity: 'normal',
      mainProjectName: 'Trekie',
      currentTaskText: 'Define the Focus interaction',
    })
    expect(tradeOff.planSummary).toMatch(/Trekie/)
    expect(tradeOff.planSummary).toMatch(/Define the Focus interaction/)
    expect(tradeOff.attentionCost).toMatch(/displacing or delaying/i)
    expect(tradeOff.effect).toMatch(/Nothing is added to Today's accepted plan automatically/)
    expect(tradeOff.reversal).toMatch(/preserved/i)
  })

  it('stays honest when no plan is accepted yet', () => {
    const tradeOff = attentionTradeOff('project', null)
    expect(tradeOff.planSummary).toMatch(/No accepted plan for today/)
    expect(tradeOff.attentionCost).toMatch(/still a commitment/i)
  })
})

describe('archiveCaptureRules / deleteCaptureRules (INBOX-04, INBOX-05)', () => {
  it('archives only an unprocessed live capture', () => {
    expect(
      archiveCaptureRules({ captureStatus: 'inbox', captureDeleted: false }).ok,
    ).toBe(true)
    expect(
      archiveCaptureRules({ captureStatus: 'routed', captureDeleted: false }).ok,
    ).toBe(false)
  })

  it('soft-deletes only an unprocessed live capture', () => {
    expect(
      deleteCaptureRules({ captureStatus: 'inbox', captureDeleted: false }).ok,
    ).toBe(true)
    expect(
      deleteCaptureRules({ captureStatus: 'deleted', captureDeleted: false }).ok,
    ).toBe(false)
  })
})

describe('recoverCaptureRules (M09 §7.3 recoverable deletion)', () => {
  it('restores archived and deleted captures to the Inbox', () => {
    for (const status of ['archived', 'deleted']) {
      expect(
        recoverCaptureRules({ captureStatus: status, captureDeleted: false }).ok,
      ).toBe(true)
    }
  })

  it('refuses to restore an in-flight capture', () => {
    expect(
      recoverCaptureRules({ captureStatus: 'inbox', captureDeleted: false }).ok,
    ).toBe(false)
  })
})

describe('validateBatchItems (US-37)', () => {
  it('accepts a non-empty batch of distinct captures', () => {
    expect(
      validateBatchItems([
        { captureId: 'a', destination: 'note' },
        { captureId: 'b', destination: 'question' },
      ]).ok,
    ).toBe(true)
  })

  it('rejects an empty batch', () => {
    const result = validateBatchItems([])
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/at least one capture/i)
  })

  it('rejects a capture appearing twice in one batch', () => {
    const result = validateBatchItems([
      { captureId: 'a', destination: 'note' },
      { captureId: 'a', destination: 'task' },
    ])
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/once per batch/i)
  })

  it('rejects an unknown destination in a batch item', () => {
    const result = validateBatchItems([{ captureId: 'a', destination: 'archive' }])
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/valid destination/i)
  })
})
