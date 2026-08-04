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

/** The supported Capture entry modes; classification remains a later action. */
export const CAPTURE_TYPES = [
  'text',
  'voice',
  'link',
  'image',
  'file',
  'shared',
] as const
export type CaptureType = (typeof CAPTURE_TYPES)[number]

/** Extraction is deliberately explicit: unavailable content is never guessed. */
export const CAPTURE_EXTRACTION_STATUSES = [
  'not_attempted',
  'available',
  'failed',
  'unavailable',
] as const
export type CaptureExtractionStatus =
  (typeof CAPTURE_EXTRACTION_STATUSES)[number]

/** A small persistence safeguard for inline attachment data. */
export const MAX_CAPTURE_ATTACHMENT_BYTES = 5_000_000

export type CaptureAttachment = {
  kind: Exclude<CaptureType, 'text'>
  name: string
  mediaType: string
  size: number
  reference: string
  dataUrl?: string
}

export type CaptureInput = {
  content: string
  captureType?: CaptureType
  source?: string
  extractionStatus?: CaptureExtractionStatus
  attachment?: CaptureAttachment
}

export type ValidatedCaptureInput = {
  content: string
  captureType: CaptureType
  source: string
  extractionStatus: CaptureExtractionStatus
  attachment: CaptureAttachment | null
}

export type CaptureValidation =
  | { ok: true; content: string }
  | { ok: false; message: string }

export type CaptureInputValidation =
  | { ok: true; capture: ValidatedCaptureInput }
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

function validateAttachment(
  captureType: CaptureType,
  attachment: CaptureAttachment | undefined,
): CaptureInputValidation | null {
  if (captureType === 'text') {
    return attachment
      ? { ok: false, message: 'Text captures cannot carry an attachment.' }
      : null
  }

  if (!attachment) {
    return { ok: false, message: 'Keep the original attachment with this capture.' }
  }
  if (attachment.kind !== captureType) {
    return { ok: false, message: 'The attachment type does not match the capture.' }
  }
  if (
    attachment.name.trim().length === 0 ||
    attachment.mediaType.trim().length === 0 ||
    attachment.reference.trim().length === 0
  ) {
    return { ok: false, message: 'Original attachment metadata is incomplete.' }
  }
  if (
    !Number.isSafeInteger(attachment.size) ||
    attachment.size < 0 ||
    attachment.size > MAX_CAPTURE_ATTACHMENT_BYTES
  ) {
    return { ok: false, message: 'That attachment is too large to keep safely.' }
  }

  return null
}

export function validateCaptureInput(input: CaptureInput): CaptureInputValidation {
  const content = validateCaptureContent(input.content)
  if (!content.ok) return content

  const captureType = input.captureType ?? 'text'
  const source = input.source?.trim() || 'web_capture_dialog'
  const extractionStatus = input.extractionStatus ?? 'not_attempted'
  const attachmentError = validateAttachment(captureType, input.attachment)
  if (attachmentError) return attachmentError

  if (captureType === 'link') {
    const isWebReference =
      URL.canParse(content.content) &&
      (content.content.startsWith('http://') ||
        content.content.startsWith('https://'))
    if (!isWebReference) {
      return { ok: false, message: 'Use an http or https link as the original reference.' }
    }
  }

  return {
    ok: true,
    capture: {
      content: content.content,
      captureType,
      source,
      extractionStatus,
      attachment: input.attachment ?? null,
    },
  }
}
