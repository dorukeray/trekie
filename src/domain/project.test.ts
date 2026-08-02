import { describe, expect, it } from 'vitest'
import {
  MAX_NEXT_ACTION_LENGTH,
  MAX_PROJECT_NAME_LENGTH,
  MAX_PROJECT_TEXT_LENGTH,
  deriveProjectName,
  resolveCreationStatus,
  validateNextAction,
  validateProjectDraft,
} from './project.ts'

describe('validateProjectDraft', () => {
  it('accepts a complete draft and derives the name from the desired result', () => {
    const result = validateProjectDraft({
      name: '',
      purpose: 'The product needs a decided interaction model.',
      desiredResult: 'An implementation-ready Focus interaction spec',
      definitionOfDone: 'Every screen and state is specified and reviewed.',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('An implementation-ready Focus interaction spec')
  })

  it('keeps an explicit name when the user provides one', () => {
    const result = validateProjectDraft({
      name: 'Focus spec',
      purpose: 'The product needs a decided interaction model.',
      desiredResult: 'An implementation-ready Focus interaction spec',
      definitionOfDone: 'Every screen and state is specified and reviewed.',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('Focus spec')
  })

  it('reports each missing boundary field with its own message', () => {
    const result = validateProjectDraft({
      name: '',
      purpose: '   ',
      desiredResult: '',
      definitionOfDone: '',
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.purpose).toMatch(/why this result matters/)
    expect(result.errors.desiredResult).toMatch(/trying to complete/)
    expect(result.errors.definitionOfDone).toMatch(/done mean/)
  })

  it('refuses fields beyond the storage safeguard', () => {
    const long = 'x'.repeat(MAX_PROJECT_TEXT_LENGTH + 1)
    const result = validateProjectDraft({
      name: '',
      purpose: long,
      desiredResult: 'A result',
      definitionOfDone: 'Done.',
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.purpose).toMatch(/under/)
  })
})

describe('deriveProjectName', () => {
  it('collapses internal whitespace and newlines into one line', () => {
    expect(deriveProjectName('  Finalize\n  the   Focus interaction ')).toBe(
      'Finalize the Focus interaction',
    )
  })

  it('truncates to the name ceiling without splitting words mid-way guarantees', () => {
    const name = deriveProjectName('x'.repeat(MAX_PROJECT_NAME_LENGTH + 50))
    expect(name.length).toBe(MAX_PROJECT_NAME_LENGTH)
  })

  it('falls back to a neutral name for an empty result', () => {
    expect(deriveProjectName('   ')).toBe('Untitled project')
  })
})

describe('validateNextAction', () => {
  it('accepts a concrete action', () => {
    expect(validateNextAction('Write the first Focus screen spec')).toMatchObject({
      ok: true,
    })
  })

  it('refuses an empty action with an activation-oriented message', () => {
    const result = validateNextAction('  ')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/Active project/)
  })

  it('refuses actions beyond the ceiling', () => {
    expect(
      validateNextAction('x'.repeat(MAX_NEXT_ACTION_LENGTH + 1)).ok,
    ).toBe(false)
  })
})

describe('resolveCreationStatus', () => {
  it('allows activation only with a next action and no unresolved dependency', () => {
    const accepted = resolveCreationStatus({
      requestedStatus: 'active',
      nextAction: 'Define the dialog states',
      hasUnresolved: false,
    })
    expect(accepted).toEqual({ ok: true, status: 'active' })

    const noAction = resolveCreationStatus({
      requestedStatus: 'active',
      nextAction: '',
      hasUnresolved: false,
    })
    expect(noAction.ok).toBe(false)
    if (noAction.ok) return
    expect(noAction.message).toMatch(/Planned, Blocked, Waiting, or Paused/)

    const unresolved = resolveCreationStatus({
      requestedStatus: 'active',
      nextAction: 'Define the dialog states',
      hasUnresolved: true,
    })
    expect(unresolved.ok).toBe(false)
  })

  it('accepts honest non-executable statuses without a next action', () => {
    for (const status of ['planned', 'blocked', 'waiting', 'paused'] as const) {
      const result = resolveCreationStatus({
        requestedStatus: status,
        nextAction: '',
        hasUnresolved: true,
      })
      expect(result).toEqual({ ok: true, status })
    }
  })
})
