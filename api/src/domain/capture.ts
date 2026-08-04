/**
 * Capture validation.
 *
 * M05 §4.19: Capture collects without forcing organization — no required type,
 * Project, date, or priority. The only thing Trekie insists on is that a
 * Capture carries an actual thought.
 */

/**
 * Storage safeguard, not a product rule. The Bible states no length limit for
 * Captures; this bound exists so a single request cannot exhaust storage. It is
 * deliberately far above any realistic typed thought.
 */
export const MAX_CAPTURE_LENGTH = 20_000

export type CaptureValidation =
  | { ok: true; content: string }
  | { ok: false; message: string }

export function validateCaptureContent(raw: string): CaptureValidation {
  // Emptiness is judged on the trimmed value, but the stored content stays
  // verbatim: CAPTURE-02 requires the original content to persist intact.
  if (raw.trim().length === 0) {
    return { ok: false, message: 'Write something to save it to your Inbox.' }
  }

  if (raw.length > MAX_CAPTURE_LENGTH) {
    return {
      ok: false,
      message: `That capture is too long. Keep it under ${MAX_CAPTURE_LENGTH.toLocaleString()} characters.`,
    }
  }

  return { ok: true, content: raw }
}
