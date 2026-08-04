import { describe, expect, it } from 'vitest'
import { validateProjectCompletion } from './completion.ts'

const baseDraft = {
  projectStatus: 'active' as const,
  outcome: 'completed' as const,
  definitionCheck: 'yes' as const,
  result: 'The Focus flow is implemented and reviewed.',
  finalSummary: 'We shipped the agreed Focus flow and verified the key states.',
  lessons: 'Make the definition of done explicit before starting implementation.',
  artifact: {
    title: 'Focus flow implementation',
    type: 'Product implementation',
    description: 'The reviewed Focus flow and its implementation notes.',
  },
  incompleteTasks: [
    { id: 'task-1', status: 'in_progress' },
    { id: 'task-2', status: 'waiting' },
  ],
  taskDispositions: [
    { taskId: 'task-1', disposition: 'moved' as const, followOnWork: 'Polish keyboard navigation' },
    { taskId: 'task-2', disposition: 'cancelled' as const },
  ],
}

describe('validateProjectCompletion', () => {
  it('accepts a complete record with an Artifact and explicit task dispositions', () => {
    const result = validateProjectCompletion(baseDraft)

    expect(result).toEqual({ ok: true, draft: baseDraft })
  })

  it('requires the result, final summary, lessons, and Artifact details', () => {
    const result = validateProjectCompletion({
      ...baseDraft,
      result: ' ',
      finalSummary: '',
      lessons: '   ',
      artifact: { title: '', type: '', description: '' },
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.result).toMatch(/result/i)
    expect(result.errors.finalSummary).toMatch(/summary/i)
    expect(result.errors.lessons).toMatch(/lesson/i)
    expect(result.errors.artifact).toMatch(/Artifact/i)
  })

  it('does not allow unfinished tasks to disappear without a disposition', () => {
    const result = validateProjectCompletion({
      ...baseDraft,
      taskDispositions: [{ taskId: 'task-1', disposition: 'moved', followOnWork: 'Polish keyboard navigation' }],
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.taskDispositions).toMatch(/task-2/)
  })

  it('requires follow-on work when a task is moved or attached', () => {
    const result = validateProjectCompletion({
      ...baseDraft,
      taskDispositions: [
        { taskId: 'task-1', disposition: 'follow_on', followOnWork: ' ' },
        { taskId: 'task-2', disposition: 'cancelled' },
      ],
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.taskDispositions).toMatch(/task-1/)
  })

  it('refuses a not-yet-done check and already terminal Projects', () => {
    const notDone = validateProjectCompletion({ ...baseDraft, definitionCheck: 'no' })
    expect(notDone.ok).toBe(false)
    if (!notDone.ok) expect(notDone.errors.definitionCheck).toMatch(/not ready|done/i)

    for (const projectStatus of ['completed', 'abandoned'] as const) {
      const terminal = validateProjectCompletion({ ...baseDraft, projectStatus })
      expect(terminal.ok).toBe(false)
      if (!terminal.ok) expect(terminal.errors.projectStatus).toMatch(/already/i)
    }
  })

  it('allows a completed Project without an Artifact when none was produced', () => {
    const result = validateProjectCompletion({ ...baseDraft, artifact: null })

    expect(result).toEqual({ ok: true, draft: { ...baseDraft, artifact: null } })
  })
})
