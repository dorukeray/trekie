import { describe, expect, it } from 'vitest'
import {
  CLOSE_RESULTS,
  FOCUS_DURATIONS,
  FOCUS_STATES,
  validateFocusStart,
  validateSessionClose,
  validatePause,
  validateResume,
  computeElapsedMs,
  pauseAgeExceeds,
  canStartNewSession,
} from './focus.ts'

describe('Focus session vocabulary (M06 §5.2, M05 §4.4/§4.7)', () => {
  it('carries the full session lifecycle, even where only active is actionable', () => {
    expect(FOCUS_STATES).toEqual([
      'preparing',
      'active',
      'paused',
      'blocked',
      'closing',
      'closed',
    ])
  })

  it('offers the four preset durations, including the ten-minute start option', () => {
    expect(FOCUS_DURATIONS).toEqual([10, 25, 50, 80])
  })

  it('offers all five result choices without assuming one (CLOSE-01)', () => {
    expect(CLOSE_RESULTS).toEqual([
      'completed',
      'meaningful_progress',
      'blocked',
      'interrupted',
      'stopped_intentionally',
    ])
  })
})

describe('validateFocusStart (PREP-02, PREP-04)', () => {
  it('accepts a complete preparation with a preset duration', () => {
    const result = validateFocusStart({
      intendedOutput: '  A decision on the Focus interaction  ',
      firstAction: 'define the Focus interaction',
      durationMinutes: 10,
    })
    expect(result).toEqual({
      ok: true,
      intendedOutput: 'A decision on the Focus interaction',
      firstAction: 'define the Focus interaction',
      durationMinutes: 10,
    })
  })

  it('refuses to begin without an intended output', () => {
    const result = validateFocusStart({
      intendedOutput: '   ',
      firstAction: 'define the Focus interaction',
      durationMinutes: 50,
    })
    expect(result).toEqual({
      ok: false,
      message: 'Name the intended output of this session.',
    })
  })

  it('refuses to begin without a first action', () => {
    const result = validateFocusStart({
      intendedOutput: 'A decision',
      firstAction: '',
      durationMinutes: 50,
    })
    expect(result).toEqual({
      ok: false,
      message: 'Name the first action you will take.',
    })
  })

  it('refuses an unknown duration', () => {
    const result = validateFocusStart({
      intendedOutput: 'A decision',
      firstAction: 'define the Focus interaction',
      durationMinutes: 33,
    })
    expect(result).toEqual({
      ok: false,
      message: 'Choose a session duration.',
    })
  })

  it('caps the intended output length', () => {
    const result = validateFocusStart({
      intendedOutput: 'x'.repeat(2_001),
      firstAction: 'define the Focus interaction',
      durationMinutes: 50,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toMatch(/under 2,000 characters/)
    }
  })
})

describe('validateSessionClose (CLOSE-01..03, M05 §4.7)', () => {
  const base = {
    result: 'meaningful_progress',
    progressSummary: 'meaningful progress',
    remainingIssue: 'scope is unclear',
    nextAction: 'specify blocked-session interventions',
    restartSummary: 'reopen the Focus interaction decision',
    projectStatus: 'active',
  }

  it('accepts a complete Meaningful progress close for an Active project', () => {
    const result = validateSessionClose(base)
    expect(result).toEqual({
      ok: true,
      close: {
        result: 'meaningful_progress',
        progressSummary: 'meaningful progress',
        remainingIssue: 'scope is unclear',
        nextAction: 'specify blocked-session interventions',
        restartSummary: 'reopen the Focus interaction decision',
      },
    })
  })

  it('refuses an unknown result', () => {
    const result = validateSessionClose({ ...base, result: 'vague' })
    expect(result).toEqual({
      ok: false,
      message: 'Choose a result for this session.',
    })
  })

  it('requires a progress summary for Meaningful progress', () => {
    const result = validateSessionClose({ ...base, progressSummary: '  ' })
    expect(result).toEqual({
      ok: false,
      message: 'Describe what you accomplished.',
    })
  })

  it('requires a remaining issue for Meaningful progress', () => {
    const result = validateSessionClose({ ...base, remainingIssue: '' })
    expect(result).toEqual({
      ok: false,
      message: 'Name what still remains unresolved.',
    })
  })

  it('requires a next action for an unfinished Active project (CLOSE-03)', () => {
    const result = validateSessionClose({ ...base, nextAction: '   ' })
    expect(result).toEqual({
      ok: false,
      message: 'An unfinished Active project needs a next action.',
    })
  })

  it('does not demand a next action when the project is not Active', () => {
    const result = validateSessionClose({
      ...base,
      nextAction: '',
      projectStatus: 'paused',
    })
    expect(result.ok).toBe(true)
  })

  it('requires a progress summary for Completed too', () => {
    const result = validateSessionClose({
      ...base,
      result: 'completed',
      progressSummary: '',
    })
    expect(result).toEqual({
      ok: false,
      message: 'Describe what you accomplished.',
    })
  })

  it('trims optional fields and keeps them empty when omitted', () => {
    const result = validateSessionClose({
      ...base,
      restartSummary: '  ',
      projectStatus: 'paused',
      nextAction: '',
    })
    expect(result).toEqual({
      ok: true,
      close: {
        result: 'meaningful_progress',
        progressSummary: 'meaningful progress',
        remainingIssue: 'scope is unclear',
        nextAction: '',
        restartSummary: '',
      },
    })
  })
})

describe('validatePause (FOCUS-05, M05 §4.6)', () => {
  it('allows pausing an active session', () => {
    expect(validatePause('active')).toEqual({ ok: true })
  })

  it('refuses to pause a paused session', () => {
    const result = validatePause('paused')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toMatch(/active/)
  })

  it('refuses to pause a blocked session', () => {
    const result = validatePause('blocked')
    expect(result.ok).toBe(false)
  })

  it('refuses to pause a closed session', () => {
    const result = validatePause('closed')
    expect(result.ok).toBe(false)
  })
})

describe('validateResume (M05 §4.6)', () => {
  it('allows resuming a paused session', () => {
    expect(validateResume('paused')).toEqual({ ok: true })
  })

  it('refuses to resume an active session', () => {
    const result = validateResume('active')
    expect(result.ok).toBe(false)
  })

  it('refuses to resume a closed session', () => {
    const result = validateResume('closed')
    expect(result.ok).toBe(false)
  })
})

describe('computeElapsedMs (FOCUS-05, pause boundaries)', () => {
  const base = {
    startedAt: new Date('2026-01-01T10:00:00Z'),
    pausedAt: null as Date | null,
    accumulatedPauseMs: 0,
  }

  it('computes wall-clock elapsed for an active session with no pauses', () => {
    const elapsed = computeElapsedMs({
      ...base,
      state: 'active',
      now: new Date('2026-01-01T10:05:00Z'),
    })
    expect(elapsed).toBe(5 * 60 * 1000)
  })

  it('freezes elapsed at the pause moment', () => {
    const elapsed = computeElapsedMs({
      ...base,
      state: 'paused',
      pausedAt: new Date('2026-01-01T10:05:00Z'),
      now: new Date('2026-01-01T11:00:00Z'),
    })
    expect(elapsed).toBe(5 * 60 * 1000)
  })

  it('subtracts accumulated pause duration from active elapsed', () => {
    const elapsed = computeElapsedMs({
      ...base,
      state: 'active',
      accumulatedPauseMs: 2 * 60 * 1000,
      now: new Date('2026-01-01T10:07:00Z'),
    })
    expect(elapsed).toBe(5 * 60 * 1000)
  })

  it('handles multiple pause/resume cycles without double-counting', () => {
    const now = new Date('2026-01-01T10:20:00Z')
    const elapsed = computeElapsedMs({
      startedAt: new Date('2026-01-01T10:00:00Z'),
      state: 'active',
      pausedAt: null,
      accumulatedPauseMs: 5 * 60 * 1000,
      now,
    })
    expect(elapsed).toBe(15 * 60 * 1000)
  })

  it('returns zero when paused time exceeds wall-clock time', () => {
    const elapsed = computeElapsedMs({
      startedAt: new Date('2026-01-01T10:00:00Z'),
      state: 'active',
      pausedAt: null,
      accumulatedPauseMs: 60 * 60 * 1000,
      now: new Date('2026-01-01T10:05:00Z'),
    })
    expect(elapsed).toBe(0)
  })
})

describe('pauseAgeExceeds (M05 §4.6 24-hour rule)', () => {
  it('returns false when pausedAt is null', () => {
    expect(pauseAgeExceeds(null, new Date())).toBe(false)
  })

  it('returns false when pause is less than 24 hours', () => {
    const pausedAt = new Date('2026-01-01T10:00:00Z')
    const now = new Date('2026-01-01T20:00:00Z')
    expect(pauseAgeExceeds(pausedAt, now)).toBe(false)
  })

  it('returns true when pause exceeds 24 hours', () => {
    const pausedAt = new Date('2026-01-01T10:00:00Z')
    const now = new Date('2026-01-02T11:00:00Z')
    expect(pauseAgeExceeds(pausedAt, now)).toBe(true)
  })

  it('respects custom hour threshold', () => {
    const pausedAt = new Date('2026-01-01T10:00:00Z')
    const now = new Date('2026-01-01T12:01:00Z')
    expect(pauseAgeExceeds(pausedAt, now, 2)).toBe(true)
  })
})

describe('canStartNewSession (M05 §4.6, FOCUS-06)', () => {
  it('allows starting when no sessions exist', () => {
    expect(canStartNewSession([])).toEqual({ ok: true })
  })

  it('blocks when an active session exists', () => {
    const result = canStartNewSession(['active'])
    expect(result.ok).toBe(false)
  })

  it('blocks when a blocked session exists', () => {
    const result = canStartNewSession(['blocked'])
    expect(result.ok).toBe(false)
  })

  it('blocks with a specific message when a paused session exists', () => {
    const result = canStartNewSession(['paused'])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toMatch(/paused/)
  })

  it('allows when only closed sessions exist', () => {
    expect(canStartNewSession(['closed'])).toEqual({ ok: true })
  })
})