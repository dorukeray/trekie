/**
 * Focus session rules (M05 §4.3/§4.4/§4.5/§4.6/§4.7, M06 §5.2, M09 §8.3,
 * M16 §15.3/§15.4/§15.5/§15.6).
 *
 * Ticket 04 implements the first complete continuity loop: preparation →
 * Active Focus → Finish → Meaningful progress close → Project resume. Blocked
 * (Ticket 05) and Pause (Ticket 06) are later slices; their states exist in
 * the vocabulary but no transition reaches them here.
 */

/** M06 §5.2 Focus session lifecycle. Ticket 04 only ever creates `active`. */
export const FOCUS_STATES = [
  'preparing',
  'active',
  'paused',
  'blocked',
  'closing',
  'closed',
] as const
export type FocusState = (typeof FOCUS_STATES)[number]

/** M05 §4.4: the four preset durations. Custom is a later ticket. */
export const FOCUS_DURATIONS = [10, 25, 50, 80] as const
export type FocusDuration = (typeof FOCUS_DURATIONS)[number]

/** M05 §4.7: the five result choices. Only meaningful_progress is exercised here. */
export const CLOSE_RESULTS = [
  'completed',
  'meaningful_progress',
  'blocked',
  'interrupted',
  'stopped_intentionally',
] as const
export type CloseResult = (typeof CLOSE_RESULTS)[number]

export const MAX_FOCUS_TEXT_LENGTH = 2_000

export type StartValidation =
  | {
      ok: true
      intendedOutput: string
      firstAction: string
      durationMinutes: FocusDuration
    }
  | { ok: false; message: string }

/**
 * PREP-02: a session cannot begin without an intended output and a first
 * action; the duration must be one of the presets (PREP-04).
 */
export function validateFocusStart(input: {
  intendedOutput: string
  firstAction: string
  durationMinutes: number
}): StartValidation {
  const intendedOutput = input.intendedOutput.trim()
  if (intendedOutput.length === 0) {
    return { ok: false, message: 'Name the intended output of this session.' }
  }
  if (intendedOutput.length > MAX_FOCUS_TEXT_LENGTH) {
    return {
      ok: false,
      message: `Keep the intended output under ${MAX_FOCUS_TEXT_LENGTH.toLocaleString()} characters.`,
    }
  }

  const firstAction = input.firstAction.trim()
  if (firstAction.length === 0) {
    return { ok: false, message: 'Name the first action you will take.' }
  }

  if (!FOCUS_DURATIONS.includes(input.durationMinutes as FocusDuration)) {
    return { ok: false, message: 'Choose a session duration.' }
  }

  return {
    ok: true,
    intendedOutput,
    firstAction,
    durationMinutes: input.durationMinutes as FocusDuration,
  }
}

export type CloseValidation =
  | {
      ok: true
      close: {
        result: CloseResult
        progressSummary: string
        remainingIssue: string
        nextAction: string
        restartSummary: string
      }
    }
  | { ok: false; message: string }

/**
 * M05 §4.7 / CLOSE-01..03: choosing a result never assumes one; a Meaningful
 * progress close records a progress summary and a remaining issue, and an
 * unfinished Active Project cannot close without a next action.
 */
export function validateSessionClose(input: {
  result: string
  progressSummary: string
  remainingIssue: string
  nextAction: string
  restartSummary: string
  projectStatus: string
}): CloseValidation {
  if (!CLOSE_RESULTS.includes(input.result as CloseResult)) {
    return { ok: false, message: 'Choose a result for this session.' }
  }
  const result = input.result as CloseResult

  const progressSummary = input.progressSummary.trim()
  if (
    (result === 'meaningful_progress' || result === 'completed') &&
    progressSummary.length === 0
  ) {
    return { ok: false, message: 'Describe what you accomplished.' }
  }

  const remainingIssue = input.remainingIssue.trim()
  if (result === 'meaningful_progress' && remainingIssue.length === 0) {
    return { ok: false, message: 'Name what still remains unresolved.' }
  }

  const nextAction = input.nextAction.trim()
  if (input.projectStatus === 'active' && nextAction.length === 0) {
    return {
      ok: false,
      message: 'An unfinished Active project needs a next action.',
    }
  }

  return {
    ok: true,
    close: {
      result,
      progressSummary,
      remainingIssue,
      nextAction,
      restartSummary: input.restartSummary.trim(),
    },
  }
}

// ---------------------------------------------------------------------------
// Pause (FOCUS-05, M05 §4.6)
// ---------------------------------------------------------------------------

/** FOCUS-05: Pause is available only from an Active session. */
export type PauseValidation =
  | { ok: true }
  | { ok: false; message: string }

export function validatePause(state: FocusState): PauseValidation {
  if (state !== 'active') {
    return {
      ok: false,
      message: 'Only an active Focus session can be paused.',
    }
  }
  return { ok: true }
}

/** MAX_PAUSE_REASON_LENGTH: optional, bounded (M05 §4.6). */
export const MAX_PAUSE_REASON_LENGTH = 2_000

// ---------------------------------------------------------------------------
// Resume from pause (M05 §4.6, FOCUS-05)
// ---------------------------------------------------------------------------

/** Resume is available only from a Paused session. */
export type ResumeSessionValidation =
  | { ok: true }
  | { ok: false; message: string }

export function validateResume(state: FocusState): ResumeSessionValidation {
  if (state !== 'paused') {
    return {
      ok: false,
      message: 'That Focus session is not paused.',
    }
  }
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Elapsed-time computation (FOCUS-05, M05 §4.6)
// ---------------------------------------------------------------------------

/**
 * Elapsed time computation across pause boundaries.
 *
 * elapsed = now − startedAt − sum(pause durations)
 *
 * While paused, elapsed is frozen at the value when the pause began.
 * This must never double-count paused time — the accumulated pause
 * duration is subtracted from wall-clock time.
 */
export function computeElapsedMs(input: {
  startedAt: Date
  state: FocusState
  pausedAt: Date | null
  accumulatedPauseMs: number
  now: Date
}): number {
  if (input.state === 'paused' && input.pausedAt) {
    // Frozen at pause moment: pausedAt − startedAt − prior accumulated pauses
    return Math.max(
      0,
      input.pausedAt.getTime() -
        input.startedAt.getTime() -
        input.accumulatedPauseMs,
    )
  }
  // Active: wall-clock minus accumulated pause time
  return Math.max(
    0,
    input.now.getTime() -
      input.startedAt.getTime() -
      input.accumulatedPauseMs,
  )
}

// ---------------------------------------------------------------------------
// 24-hour pause rule (M05 §4.6)
// ---------------------------------------------------------------------------

/**
 * A session paused for more than 24 hours becomes a Resume state; its data
 * remains intact. This pure function checks the threshold.
 */
export function pauseAgeExceeds(
  pausedAt: Date | null,
  now: Date,
  hours: number = 24,
): boolean {
  if (!pausedAt) return false
  return now.getTime() - pausedAt.getTime() > hours * 60 * 60 * 1000
}

// ---------------------------------------------------------------------------
// Block starting new session while one exists (M05 §4.6, FOCUS-06)
// ---------------------------------------------------------------------------

/**
 * Starting a different Focus session requires closing or intentionally
 * shelving the paused session (M05 §4.6). Active, blocked, and paused
 * sessions all prevent starting a new one.
 */
export function canStartNewSession(existingStates: FocusState[]): {
  ok: true
} | { ok: false; message: string } {
  if (existingStates.includes('active') || existingStates.includes('blocked')) {
    return { ok: false, message: 'You already have an active Focus session.' }
  }
  if (existingStates.includes('paused')) {
    return {
      ok: false,
      message:
        'You have a paused Focus session. Resume it or close it before starting a new one.',
    }
  }
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Notes validation (M05 §4.4, FOCUS-02)
// ---------------------------------------------------------------------------

export const MAX_NOTES_LENGTH = 10_000

export function validateNotes(input: string): {
  ok: true
  notes: string
} | { ok: false; message: string } {
  const trimmed = input.trim()
  if (trimmed.length > MAX_NOTES_LENGTH) {
    return {
      ok: false,
      message: `Keep the notes under ${MAX_NOTES_LENGTH.toLocaleString()} characters.`,
    }
  }
  return { ok: true, notes: trimmed }
}