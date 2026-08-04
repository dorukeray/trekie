import { describe, expect, it } from 'vitest'
import {
  BLOCKER_TYPES,
  INTERVENTION_DEFAULTS,
  validateBlockerClassification,
  interventionFor,
  validateInterventionApplication,
  validateBlockedClose,
  validateBlockerDescription,
  MAX_BLOCKER_DESCRIPTION_LENGTH,
} from './blocked.ts'

describe('Blocker type vocabulary (ticket 05 binding list)', () => {
  it('carries the seven blocker types for this slice', () => {
    expect(BLOCKER_TYPES).toEqual([
      'dependency',
      'missing-information',
      'technical',
      'decision',
      'access',
      'environment',
      'unclear-scope',
    ])
  })

  it('has an intervention default for every blocker type', () => {
    for (const type of BLOCKER_TYPES) {
      expect(INTERVENTION_DEFAULTS[type]).toBeDefined()
      expect(INTERVENTION_DEFAULTS[type].intervention.length).toBeGreaterThan(0)
      expect(INTERVENTION_DEFAULTS[type].expectedEffect.length).toBeGreaterThan(
        0,
      )
    }
  })
})

describe('validateBlockerClassification (BLOCK-01)', () => {
  it('accepts each of the seven blocker types', () => {
    for (const type of BLOCKER_TYPES) {
      const result = validateBlockerClassification(type)
      expect(result).toEqual({ ok: true, type })
    }
  })

  it('trims whitespace before classification', () => {
    const result = validateBlockerClassification('  dependency  ')
    expect(result).toEqual({ ok: true, type: 'dependency' })
  })

  it('rejects an empty string', () => {
    const result = validateBlockerClassification('')
    expect(result).toEqual({
      ok: false,
      message: 'Choose what is preventing progress.',
    })
  })

  it('rejects whitespace-only input', () => {
    const result = validateBlockerClassification('   ')
    expect(result).toEqual({
      ok: false,
      message: 'Choose what is preventing progress.',
    })
  })

  it('rejects an unknown blocker type', () => {
    const result = validateBlockerClassification('boredom')
    expect(result).toEqual({
      ok: false,
      message: 'Choose a blocker type from the list.',
    })
  })
})

describe('interventionFor (BLOCK-03)', () => {
  it('returns exactly one intervention with a bounded result for each type', () => {
    for (const type of BLOCKER_TYPES) {
      const intervention = interventionFor(type)
      expect(intervention.intervention.length).toBeGreaterThan(0)
      expect(intervention.expectedEffect.length).toBeGreaterThan(0)
    }
  })

  it('maps unclear-scope to the decision-focused intervention (M05 §4.5)', () => {
    const intervention = interventionFor('unclear-scope')
    expect(intervention.intervention).toContain('unresolved decision')
    expect(intervention.expectedEffect).toContain('decision question')
  })

  it('maps missing-information to the time-boxed research intervention', () => {
    const intervention = interventionFor('missing-information')
    expect(intervention.intervention).toContain('Time-box research')
    expect(intervention.expectedEffect).toContain('credible sources')
  })

  it('maps dependency to the record-and-select intervention', () => {
    const intervention = interventionFor('dependency')
    expect(intervention.intervention).toContain('Record the waiting item')
    expect(intervention.expectedEffect).toContain('Dependency record')
  })

  it('maps technical to the obstacle-verification intervention', () => {
    const intervention = interventionFor('technical')
    expect(intervention.intervention).toContain('technical obstacle')
    expect(intervention.expectedEffect).toContain('verifiable')
  })

  it('maps decision to the same decision-focused intervention as unclear-scope', () => {
    const intervention = interventionFor('decision')
    expect(intervention.intervention).toContain('unresolved decision')
  })

  it('maps access to the access-request intervention', () => {
    const intervention = interventionFor('access')
    expect(intervention.intervention).toContain('access needed')
    expect(intervention.expectedEffect).toContain('access request')
  })

  it('maps environment to the environment-constraint intervention', () => {
    const intervention = interventionFor('environment')
    expect(intervention.intervention).toContain('environment constraint')
    expect(intervention.expectedEffect).toContain('environment fix')
  })
})

describe('validateInterventionApplication (BLOCK-04/07)', () => {
  it('accepts a valid intervention with the edited form applied', () => {
    const result = validateInterventionApplication({
      blockerType: 'unclear-scope',
      appliedIntervention: 'State which scope decision is unresolved',
      priorAction: 'define the Focus interaction',
    })
    expect(result).toEqual({
      ok: true,
      intervention: {
        type: 'unclear-scope',
        appliedIntervention: 'State which scope decision is unresolved',
        expectedEffect: 'One decision question plus evaluation criteria',
        priorAction: 'define the Focus interaction',
      },
    })
  })

  it('rejects an empty applied intervention', () => {
    const result = validateInterventionApplication({
      blockerType: 'dependency',
      appliedIntervention: '   ',
      priorAction: 'define the Focus interaction',
    })
    expect(result).toEqual({
      ok: false,
      message: 'Describe the intervention before applying it.',
    })
  })

  it('rejects an empty prior action', () => {
    const result = validateInterventionApplication({
      blockerType: 'dependency',
      appliedIntervention: 'Record the dependency',
      priorAction: '  ',
    })
    expect(result).toEqual({
      ok: false,
      message: 'There is no prior action to replace.',
    })
  })

  it('rejects an invalid blocker type', () => {
    const result = validateInterventionApplication({
      blockerType: 'boredom',
      appliedIntervention: 'Do something',
      priorAction: 'define the Focus interaction',
    })
    expect(result.ok).toBe(false)
  })
})

describe('validateBlockedClose (BLOCK-06, CLOSE-03)', () => {
  it('accepts a blocked close with remaining issue and next action for an Active project', () => {
    const result = validateBlockedClose({
      remainingIssue: 'Scope is unclear',
      nextAction: 'Specify blocked-session interventions',
      projectStatus: 'active',
    })
    expect(result).toEqual({
      ok: true,
      close: {
        remainingIssue: 'Scope is unclear',
        nextAction: 'Specify blocked-session interventions',
        projectStatus: 'active',
      },
    })
  })

  it('rejects an empty remaining issue', () => {
    const result = validateBlockedClose({
      remainingIssue: '  ',
      nextAction: 'Specify blocked-session interventions',
      projectStatus: 'active',
    })
    expect(result).toEqual({
      ok: false,
      message: 'Describe what remains unresolved.',
    })
  })

  it('requires a next action for an unfinished Active project', () => {
    const result = validateBlockedClose({
      remainingIssue: 'Scope is unclear',
      nextAction: '  ',
      projectStatus: 'active',
    })
    expect(result).toEqual({
      ok: false,
      message: 'An unfinished Active project needs a next action.',
    })
  })

  it('does not require a next action when the project is not Active', () => {
    const result = validateBlockedClose({
      remainingIssue: 'Scope is unclear',
      nextAction: '',
      projectStatus: 'paused',
    })
    expect(result).toEqual({
      ok: true,
      close: {
        remainingIssue: 'Scope is unclear',
        nextAction: '',
        projectStatus: 'paused',
      },
    })
  })
})

describe('validateBlockerDescription', () => {
  it('accepts a valid description', () => {
    const result = validateBlockerDescription('The API is down')
    expect(result).toEqual({ ok: true, description: 'The API is down' })
  })

  it('trims whitespace', () => {
    const result = validateBlockerDescription('  The API is down  ')
    expect(result).toEqual({ ok: true, description: 'The API is down' })
  })

  it('accepts an empty description', () => {
    const result = validateBlockerDescription('')
    expect(result).toEqual({ ok: true, description: '' })
  })

  it('caps the description length', () => {
    const result = validateBlockerDescription('x'.repeat(MAX_BLOCKER_DESCRIPTION_LENGTH + 1))
    expect(result.ok).toBe(false)
  })
})
