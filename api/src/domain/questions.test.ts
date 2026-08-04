import { describe, expect, it } from 'vitest'
import {
  DECISION_RELATIONSHIPS,
  DECISION_STATUSES,
  MAX_DECISION_TEXT_LENGTH,
  MAX_QUESTION_TEXT_LENGTH,
  MAX_QUESTION_WHY_LENGTH,
  QUESTION_STATUSES,
  resolveQuestionRules,
  resolvedPriorStatus,
  supersedeRules,
  validateDecisionDraft,
  validateQuestionDraft,
} from './questions.ts'

describe('validateQuestionDraft (M05 §4.15)', () => {
  it('accepts a complete Question draft', () => {
    const result = validateQuestionDraft({
      text: 'Should the Focus screen hide unrelated projects?',
      whyItMatters: 'Focus must protect attention.',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.text).toBe('Should the Focus screen hide unrelated projects?')
    expect(result.draft.whyItMatters).toBe('Focus must protect attention.')
  })

  it('trims whitespace from both fields', () => {
    const result = validateQuestionDraft({
      text: '  A real question?  ',
      whyItMatters: '  Because it matters  ',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.text).toBe('A real question?')
    expect(result.draft.whyItMatters).toBe('Because it matters')
  })

  it('rejects an empty question', () => {
    const result = validateQuestionDraft({ text: '   ', whyItMatters: 'Why.' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.text).toMatch(/what is the question/i)
  })

  it('rejects an empty why-it-matters', () => {
    const result = validateQuestionDraft({ text: 'A question?', whyItMatters: '' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.whyItMatters).toMatch(/why the answer matters/i)
  })

  it('rejects a question exceeding the length cap', () => {
    const result = validateQuestionDraft({
      text: 'x'.repeat(MAX_QUESTION_TEXT_LENGTH + 1),
      whyItMatters: 'Why.',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.text).toMatch(/under/)
  })

  it('rejects a why-it-matters exceeding the length cap', () => {
    const result = validateQuestionDraft({
      text: 'A question?',
      whyItMatters: 'x'.repeat(MAX_QUESTION_WHY_LENGTH + 1),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.whyItMatters).toMatch(/under/)
  })
})

describe('validateDecisionDraft (M06 §5.2, M05 §4.16)', () => {
  it('accepts a complete Decision draft with all eight fields', () => {
    const result = validateDecisionDraft({
      statement: 'Focus hides unrelated system content.',
      context: 'The Focus screen was showing the whole system.',
      rationale: 'Attention is the scarce resource.',
      alternatives: 'A side panel; a separate focus mode.',
      evidence: 'Two test sessions with the prototype.',
      assumptions: 'Users review the rest later.',
      consequences: 'Today no longer lists other projects during Focus.',
      reversalConditions: 'If the user needs cross-project context mid-session.',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.statement).toBe('Focus hides unrelated system content.')
    expect(result.draft.alternatives).toBe('A side panel; a separate focus mode.')
    expect(result.draft.reversalConditions).toMatch(/cross-project context/)
  })

  it('requires statement, context, and rationale', () => {
    const result = validateDecisionDraft({
      statement: '',
      context: '',
      rationale: '',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.statement).toMatch(/did you decide/i)
    expect(result.errors.context).toMatch(/situation/i)
    expect(result.errors.rationale).toMatch(/why did you decide/i)
  })

  it('turns empty optional fields into null', () => {
    const result = validateDecisionDraft({
      statement: 'A decision.',
      context: 'The context.',
      rationale: 'The rationale.',
      alternatives: '   ',
      evidence: '',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.alternatives).toBeNull()
    expect(result.draft.evidence).toBeNull()
    expect(result.draft.assumptions).toBeNull()
    expect(result.draft.consequences).toBeNull()
    expect(result.draft.reversalConditions).toBeNull()
  })

  it('rejects a statement exceeding the length cap', () => {
    const result = validateDecisionDraft({
      statement: 'x'.repeat(MAX_DECISION_TEXT_LENGTH + 1),
      context: 'C',
      rationale: 'R',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.statement).toMatch(/under/)
  })
})

describe('resolveQuestionRules (M05 §4.15 primary action)', () => {
  it('allows resolving an open Question', () => {
    expect(resolveQuestionRules({ questionStatus: 'open' })).toEqual({ ok: true })
  })

  it('allows resolving a Question under research', () => {
    expect(resolveQuestionRules({ questionStatus: 'researching' })).toEqual({
      ok: true,
    })
  })

  it('refuses to re-answer an already answered Question', () => {
    const result = resolveQuestionRules({ questionStatus: 'answered' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already answered/)
  })

  it('refuses to answer a dropped Question', () => {
    const result = resolveQuestionRules({ questionStatus: 'dropped' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/dropped/)
  })

  it('rejects an unknown status', () => {
    const result = resolveQuestionRules({ questionStatus: 'weird' })
    expect(result.ok).toBe(false)
  })
})

describe('supersedeRules (M06 §5.3 immutable Decisions)', () => {
  it('allows superseding a recorded Decision', () => {
    expect(
      supersedeRules({ priorStatus: 'recorded', relationship: 'supersedes' }),
    ).toEqual({ ok: true })
  })

  it('allows reversing a recorded Decision', () => {
    expect(
      supersedeRules({ priorStatus: 'recorded', relationship: 'reverses' }),
    ).toEqual({ ok: true })
  })

  it('refuses to rewrite a superseded Decision', () => {
    const result = supersedeRules({
      priorStatus: 'superseded',
      relationship: 'supersedes',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/new linked Decision/)
  })

  it('refuses to rewrite a reversed Decision', () => {
    const result = supersedeRules({
      priorStatus: 'reversed',
      relationship: 'reverses',
    })
    expect(result.ok).toBe(false)
  })

  it('rejects an unknown relationship', () => {
    const result = supersedeRules({ priorStatus: 'recorded', relationship: 'edits' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/not available/)
  })
})

describe('resolvedPriorStatus', () => {
  it('maps reversal to Reversed and everything else to Superseded', () => {
    expect(resolvedPriorStatus('reverses')).toBe('reversed')
    expect(resolvedPriorStatus('supersedes')).toBe('superseded')
  })
})

describe('lifecycle enums match M06 §5.2', () => {
  it('lists the four Question statuses', () => {
    expect(QUESTION_STATUSES).toEqual([
      'open',
      'researching',
      'answered',
      'dropped',
    ])
  })

  it('lists the four Decision statuses', () => {
    expect(DECISION_STATUSES).toEqual([
      'proposed',
      'recorded',
      'superseded',
      'reversed',
    ])
  })

  it('lists the two linkage relationships', () => {
    expect(DECISION_RELATIONSHIPS).toEqual(['supersedes', 'reverses'])
  })
})
