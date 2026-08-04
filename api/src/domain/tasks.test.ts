import { describe, expect, it } from 'vitest'
import {
  MAX_TASK_ACTION_LENGTH,
  MAX_TASK_DEFINITION_LENGTH,
  MAX_WORKSTREAM_NAME_LENGTH,
  completeTaskRules,
  validateNextActionReplacement,
  validateTaskDraft,
  validateWorkstreamDraft,
} from './tasks.ts'

describe('validateTaskDraft', () => {
  it('accepts a complete draft', () => {
    const result = validateTaskDraft({
      action: 'Write the first Focus screen spec',
      definitionOfDone: 'Screen is specified and reviewed.',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.action).toBe('Write the first Focus screen spec')
    expect(result.draft.definitionOfDone).toBe('Screen is specified and reviewed.')
  })

  it('trims whitespace', () => {
    const result = validateTaskDraft({
      action: '  Write the spec  ',
      definitionOfDone: '  Done when reviewed  ',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.action).toBe('Write the spec')
    expect(result.draft.definitionOfDone).toBe('Done when reviewed')
  })

  it('rejects empty action', () => {
    const result = validateTaskDraft({
      action: '',
      definitionOfDone: 'Done.',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.action).toMatch(/concrete action/)
  })

  it('rejects whitespace-only action', () => {
    const result = validateTaskDraft({
      action: '   ',
      definitionOfDone: 'Done.',
    })
    expect(result.ok).toBe(false)
  })

  it('rejects empty definition of done', () => {
    const result = validateTaskDraft({
      action: 'Do something',
      definitionOfDone: '',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.definitionOfDone).toMatch(/done mean/)
  })

  it('rejects action exceeding length cap', () => {
    const result = validateTaskDraft({
      action: 'x'.repeat(MAX_TASK_ACTION_LENGTH + 1),
      definitionOfDone: 'Done.',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.action).toMatch(/under/)
  })

  it('rejects definition of done exceeding length cap', () => {
    const result = validateTaskDraft({
      action: 'Do something',
      definitionOfDone: 'x'.repeat(MAX_TASK_DEFINITION_LENGTH + 1),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.definitionOfDone).toMatch(/under/)
  })

  it('reports both missing fields simultaneously', () => {
    const result = validateTaskDraft({ action: '', definitionOfDone: '' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.action).toBeDefined()
    expect(result.errors.definitionOfDone).toBeDefined()
  })
})

describe('validateWorkstreamDraft', () => {
  it('accepts a valid name', () => {
    const result = validateWorkstreamDraft({ name: 'Frontend work' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('Frontend work')
  })

  it('trims whitespace', () => {
    const result = validateWorkstreamDraft({ name: '  Backend  ' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('Backend')
  })

  it('rejects empty name', () => {
    const result = validateWorkstreamDraft({ name: '' })
    expect(result.ok).toBe(false)
  })

  it('rejects whitespace-only name', () => {
    const result = validateWorkstreamDraft({ name: '   ' })
    expect(result.ok).toBe(false)
  })

  it('rejects name exceeding length cap', () => {
    const result = validateWorkstreamDraft({
      name: 'x'.repeat(MAX_WORKSTREAM_NAME_LENGTH + 1),
    })
    expect(result.ok).toBe(false)
  })
})

describe('completeTaskRules', () => {
  it('invalidates next action when completing the current next action task', () => {
    const result = completeTaskRules({
      taskStatus: 'in_progress',
      currentNextAction: 'Write the spec',
      taskAction: 'Write the spec',
    })
    expect(result).toEqual({
      ok: true,
      invalidatesNextAction: true,
      completedAction: 'Write the spec',
    })
  })

  it('does not invalidate next action when completing a non-current task', () => {
    const result = completeTaskRules({
      taskStatus: 'ready',
      currentNextAction: 'Write the spec',
      taskAction: 'Review the design',
    })
    expect(result).toEqual({ ok: true, invalidatesNextAction: false })
  })

  it('does not invalidate when there is no current next action', () => {
    const result = completeTaskRules({
      taskStatus: 'in_progress',
      currentNextAction: null,
      taskAction: 'Write the spec',
    })
    expect(result).toEqual({ ok: true, invalidatesNextAction: false })
  })

  it('refuses completing an already-completed task', () => {
    const result = completeTaskRules({
      taskStatus: 'completed',
      currentNextAction: 'Write the spec',
      taskAction: 'Write the spec',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already completed/)
  })

  it('refuses completing a cancelled task', () => {
    const result = completeTaskRules({
      taskStatus: 'cancelled',
      currentNextAction: 'Write the spec',
      taskAction: 'Write the spec',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already cancelled/)
  })

  it('rejects unknown task status', () => {
    const result = completeTaskRules({
      taskStatus: 'unknown',
      currentNextAction: 'Write the spec',
      taskAction: 'Write the spec',
    })
    expect(result.ok).toBe(false)
  })

  it('handles whitespace-different action comparison', () => {
    const result = completeTaskRules({
      taskStatus: 'ready',
      currentNextAction: '  Write the spec  ',
      taskAction: 'Write the spec',
    })
    expect(result).toEqual({
      ok: true,
      invalidatesNextAction: true,
      completedAction: 'Write the spec',
    })
  })
})

describe('validateNextActionReplacement', () => {
  it('allows non-active projects without a next action', () => {
    const result = validateNextActionReplacement({
      projectStatus: 'planned',
      hasValidNextAction: false,
    })
    expect(result.ok).toBe(true)
  })

  it('allows active projects that still have a valid next action', () => {
    const result = validateNextActionReplacement({
      projectStatus: 'active',
      hasValidNextAction: true,
    })
    expect(result.ok).toBe(true)
  })

  it('allows active projects when a replacement is proposed', () => {
    const result = validateNextActionReplacement({
      projectStatus: 'active',
      hasValidNextAction: false,
      proposedAction: 'New next action',
    })
    expect(result.ok).toBe(true)
  })

  it('refuses active projects with no valid next action and no replacement', () => {
    const result = validateNextActionReplacement({
      projectStatus: 'active',
      hasValidNextAction: false,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/Active project needs/)
  })

  it('refuses active projects with empty proposed action', () => {
    const result = validateNextActionReplacement({
      projectStatus: 'active',
      hasValidNextAction: false,
      proposedAction: '  ',
    })
    expect(result.ok).toBe(false)
  })
})
