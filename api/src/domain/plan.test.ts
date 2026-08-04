import { describe, expect, it } from 'vitest'
import {
  CAPACITIES,
  CAPACITY_DEFAULTS,
  CAPACITY_LABELS,
  PLAN_STATUSES,
  REPLAN_TRIGGERS,
  explainFit,
  explainReplan,
  planDiff,
  protectOutcome,
  reduceScope,
  resolveAcceptTransition,
  validateProposalNextAction,
  validateReplanProposal,
  validateTodayProposal,
} from './plan.ts'

describe('capacity and status vocabulary (M12 §11.2, M06 §5.2)', () => {
  it('exposes exactly the three implemented capacities, without Recovery', () => {
    expect(CAPACITIES).toEqual(['high', 'normal', 'reduced'])
  })

  it('carries the full Plan lifecycle, even where only proposed is actionable', () => {
    expect(PLAN_STATUSES).toEqual(['proposed', 'accepted', 'superseded', 'closed'])
  })

  it('defaults capacity envelopes, buffers, and high-energy session ceilings per M12 §11.2', () => {
    expect(CAPACITY_DEFAULTS.high).toEqual({
      envelopePercent: 70,
      minBufferPercent: 20,
      maxHighEnergySessions: 3,
    })
    expect(CAPACITY_DEFAULTS.normal).toEqual({
      envelopePercent: 65,
      minBufferPercent: 25,
      maxHighEnergySessions: 2,
    })
    expect(CAPACITY_DEFAULTS.reduced).toEqual({
      envelopePercent: 50,
      minBufferPercent: 35,
      maxHighEnergySessions: 1,
    })
  })

  it('labels every capacity in plain language', () => {
    expect(CAPACITY_LABELS).toEqual({
      high: 'High',
      normal: 'Normal',
      reduced: 'Reduced',
    })
  })
})

describe('explainFit (M12 §11.7)', () => {
  const chosen = 'Finalize the Trekie architecture'
  const displaced = ['Define the Focus interaction', 'Scope the mobile companion']

  it('returns at most three high-value reasons', () => {
    const reasons = explainFit('normal', chosen, displaced)
    expect(reasons.length).toBeLessThanOrEqual(3)
    expect(reasons.length).toBeGreaterThan(0)
  })

  it('explains why the outcome fits the declared capacity with its envelope and buffer', () => {
    const reasons = explainFit('normal', chosen, displaced)
    expect(reasons[0]).toContain('fits a Normal day')
    expect(reasons[0]).toContain('65% of available time')
    expect(reasons[0]).toContain('25% as buffer')
  })

  it('names the displaced outcomes that were not chosen', () => {
    const reasons = explainFit('normal', chosen, displaced)
    expect(reasons[1]).toContain('Not planned today:')
    expect(reasons[1]).toContain('Define the Focus interaction')
    expect(reasons[1]).toContain('Scope the mobile companion')
  })

  it('never lists the chosen outcome among the displaced ones', () => {
    const reasons = explainFit('normal', chosen, displaced)
    const tradeoff = reasons[1]
    expect(tradeoff).not.toContain(chosen)
  })

  it('states calmly that nothing else was left out when no other outcome was eligible', () => {
    const reasons = explainFit('reduced', chosen, [])
    expect(reasons[1]).toContain('Nothing else was left out')
    expect(reasons[1]).toContain(chosen)
  })

  it('adds continuity framing in plain language without a numeric score', () => {
    const reasons = explainFit('high', chosen, displaced)
    const continuity = reasons[2]
    expect(continuity).toMatch(/preserves momentum/i)
    expect(continuity).not.toMatch(/\d+(\.\d+)?\s*points?/i)
    expect(continuity).not.toMatch(/productivity/i)
  })

  it('uses each capacity label and its own envelope and buffer in the fit reason', () => {
    for (const capacity of CAPACITIES) {
      const defaults = CAPACITY_DEFAULTS[capacity]
      const [fit] = explainFit(capacity, chosen, displaced)
      expect(fit).toContain(CAPACITY_LABELS[capacity])
      expect(fit).toContain(`${defaults.envelopePercent}% of available time`)
      expect(fit).toContain(`${defaults.minBufferPercent}% as buffer`)
    }
  })
})

describe('validateTodayProposal', () => {
  it('accepts a known capacity and a chosen Project', () => {
    expect(
      validateTodayProposal({ capacity: 'normal', mainProjectId: 'p-1' }),
    ).toEqual({ ok: true, capacity: 'normal' })
  })

  it('refuses an unknown capacity', () => {
    const result = validateTodayProposal({
      capacity: 'recovery',
      mainProjectId: 'p-1',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/capacity/)
  })

  it('refuses a missing outcome', () => {
    const result = validateTodayProposal({ capacity: 'high', mainProjectId: '  ' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/outcome/)
  })
})

describe('validateProposalNextAction (M06 §5.4)', () => {
  it('accepts a concrete next action and trims it for the snapshot', () => {
    expect(validateProposalNextAction('  Write the first Focus screen spec ')).toEqual(
      { ok: true, action: 'Write the first Focus screen spec' },
    )
  })

  it('refuses a missing next action', () => {
    expect(validateProposalNextAction(null).ok).toBe(false)
  })

  it('refuses an empty or whitespace-only next action', () => {
    for (const raw of ['', '   ', '\n\t']) {
      const result = validateProposalNextAction(raw)
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.message).toMatch(/no executable next action/)
    }
  })
})

describe('resolveAcceptTransition (M06 §5.2, PLAN-03)', () => {
  it('accepts a proposed plan and supersedes any prior accepted one', () => {
    expect(
      resolveAcceptTransition({ planStatus: 'proposed', hasPriorAccepted: true }),
    ).toEqual({ ok: true, supersedePrior: true })
    expect(
      resolveAcceptTransition({ planStatus: 'proposed', hasPriorAccepted: false }),
    ).toEqual({ ok: true, supersedePrior: false })
  })

  it('refuses plans that are not proposed', () => {
    for (const status of ['accepted', 'superseded', 'closed', 'draft']) {
      const result = resolveAcceptTransition({
        planStatus: status,
        hasPriorAccepted: false,
      })
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.message).toMatch(/cannot be accepted/)
    }
  })
})

describe('REPLAN_TRIGGERS (M12 §11.6)', () => {
  it('lists the eight replanning triggers', () => {
    expect(REPLAN_TRIGGERS).toEqual([
      'capacity_changed',
      'work_took_longer',
      'work_could_not_begin',
      'interruption_occurred',
      'new_obligation',
      'priority_changed',
      'dependency_changed',
      'schedule_no_longer_fits',
    ])
  })
})

describe('validateReplanProposal', () => {
  it('accepts a valid trigger with at least one override', () => {
    expect(
      validateReplanProposal({
        trigger: 'capacity_changed',
        acceptedPlanId: 'plan-1',
        overrides: { keepMainOutcome: true },
      }),
    ).toEqual({ ok: true })
  })

  it('accepts newCapacity override', () => {
    expect(
      validateReplanProposal({
        trigger: 'work_took_longer',
        acceptedPlanId: 'plan-1',
        overrides: { newCapacity: 'reduced' },
      }),
    ).toEqual({ ok: true })
  })

  it('accepts newMainProjectId override', () => {
    expect(
      validateReplanProposal({
        trigger: 'new_obligation',
        acceptedPlanId: 'plan-1',
        overrides: { newMainProjectId: 'proj-2' },
      }),
    ).toEqual({ ok: true })
  })

  it('accepts reducedTaskText override', () => {
    expect(
      validateReplanProposal({
        trigger: 'schedule_no_longer_fits',
        acceptedPlanId: 'plan-1',
        overrides: { reducedTaskText: 'Narrow scope' },
      }),
    ).toEqual({ ok: true })
  })

  it('refuses an unknown trigger', () => {
    const result = validateReplanProposal({
      trigger: 'unknown_reason',
      acceptedPlanId: 'plan-1',
      overrides: { keepMainOutcome: true },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/reason/)
  })

  it('refuses a missing accepted plan', () => {
    const result = validateReplanProposal({
      trigger: 'capacity_changed',
      acceptedPlanId: '  ',
      overrides: { keepMainOutcome: true },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/No accepted plan/)
  })

  it('refuses when no override is present', () => {
    const result = validateReplanProposal({
      trigger: 'capacity_changed',
      acceptedPlanId: 'plan-1',
      overrides: {},
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/Make at least one change/)
  })

  it('refuses when overrides are all empty strings', () => {
    const result = validateReplanProposal({
      trigger: 'capacity_changed',
      acceptedPlanId: 'plan-1',
      overrides: { newCapacity: '  ', newMainProjectId: '  ' },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/Make at least one change/)
  })
})

describe('protectOutcome (M12 §11.5)', () => {
  it('returns the same project id to keep it fixed', () => {
    expect(protectOutcome('proj-abc')).toEqual({ mainProjectId: 'proj-abc' })
  })
})

describe('reduceScope (M12 §11.5)', () => {
  it('trims and returns the narrowed task text', () => {
    expect(reduceScope('  Narrow the scope  ')).toEqual({
      currentTaskText: 'Narrow the scope',
    })
  })
})

describe('planDiff (M12 §11.7, §4.9)', () => {
  const prior = { capacity: 'normal', mainProjectName: 'Project A', currentTaskText: 'Do everything' }
  const proposed = { capacity: 'reduced', mainProjectName: 'Project A', currentTaskText: 'Do less' }

  it('detects capacity change', () => {
    const diff = planDiff(prior, proposed, 'capacity_changed', 'I have less time')
    expect(diff.capacityChanged).toBe(true)
    expect(diff.capacityFrom).toBe('normal')
    expect(diff.capacityTo).toBe('reduced')
    expect(diff.taskChanged).toBe(true)
    expect(diff.mainOutcomeChanged).toBe(false)
  })

  it('detects main outcome change', () => {
    const changed = { ...proposed, mainProjectName: 'Project B' }
    const diff = planDiff(prior, changed, 'priority_changed', 'Shift focus')
    expect(diff.mainOutcomeChanged).toBe(true)
    expect(diff.mainOutcomeFrom).toBe('Project A')
    expect(diff.mainOutcomeTo).toBe('Project B')
  })

  it('detects no change when plans are identical', () => {
    const same = { capacity: 'normal', mainProjectName: 'Project A', currentTaskText: 'Do everything' }
    const diff = planDiff(prior, same, 'capacity_changed', 'No actual change')
    expect(diff.mainOutcomeChanged).toBe(false)
    expect(diff.capacityChanged).toBe(false)
    expect(diff.taskChanged).toBe(false)
    expect(diff.changes).toHaveLength(0)
  })

  it('includes reason, effect, and reversal for each change', () => {
    const diff = planDiff(prior, proposed, 'capacity_changed', 'Less time today')
    for (const change of diff.changes) {
      expect(change.reason).toBeTruthy()
      expect(change.effect).toBeTruthy()
      expect(change.reversal).toBeTruthy()
    }
  })

  it('propagates trigger and triggerReason', () => {
    const diff = planDiff(prior, proposed, 'work_took_longer', 'Task expanded')
    expect(diff.trigger).toBe('work_took_longer')
    expect(diff.triggerReason).toBe('Task expanded')
  })
})

describe('explainReplan (M12 §11.7, M07 §6.2)', () => {
  const prior = { capacity: 'normal', mainProjectName: 'Project A', currentTaskText: 'Do everything' }

  it('returns reason, effect for each change, and no numeric score', () => {
    const proposed = { capacity: 'reduced', mainProjectName: 'Project A', currentTaskText: 'Do less' }
    const diff = planDiff(prior, proposed, 'capacity_changed', 'Less time')
    const reasons = explainReplan(diff)
    expect(reasons.length).toBeGreaterThanOrEqual(1)
    const allText = reasons.join(' ')
    expect(allText).not.toMatch(/\d+(\.\d+)?\s*points?/i)
    expect(allText).not.toMatch(/productivity/i)
    expect(allText).toContain('Less time')
  })

  it('includes a risk statement when capacity is reduced', () => {
    const proposed = { capacity: 'reduced', mainProjectName: 'Project A', currentTaskText: 'Do less' }
    const diff = planDiff(prior, proposed, 'capacity_changed', 'Less time')
    const reasons = explainReplan(diff)
    const risk = reasons.find((r) => r.includes('reduced capacity'))
    expect(risk).toBeTruthy()
  })

  it('states when no changes were made', () => {
    const same = { capacity: 'normal', mainProjectName: 'Project A', currentTaskText: 'Do everything' }
    const diff = planDiff(prior, same, 'capacity_changed', 'No change')
    const reasons = explainReplan(diff)
    expect(reasons.some((r) => r.includes('identical'))).toBe(true)
  })

  it('includes trigger labels for all trigger types', () => {
    const proposed = { capacity: 'reduced', mainProjectName: 'Project B', currentTaskText: 'Narrowed' }
    for (const trigger of REPLAN_TRIGGERS) {
      const diff = planDiff(prior, proposed, trigger, 'Because')
      const reasons = explainReplan(diff)
      expect(reasons[0].length).toBeGreaterThan(0)
    }
  })
})
