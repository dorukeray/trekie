/**
 * Project-linked Notes and Files — framework-free rules (Ticket 11).
 *
 * Design authority: M06 §5.2 (Note entity: title, note type, Projects,
 * Topics, source, status, embeddings — status Draft/Active/Archived),
 * M13 §12.1–§12.4 (capture before classification; source-integrity types
 * and their required display), M05 §4.12 ("Notes & files" tab of the
 * Project current-state view), M05 §4.2 (Resume context: up to three Notes,
 * required files or links).
 *
 * A File in this slice is a *reference* (name + where it lives), not an
 * upload. Availability is a recoverable state: an unavailable reference is
 * still a historical record and can be marked available again — unlinking
 * never deletes the underlying Note or File reference.
 */

// --- Length limits (M06 §5.1 storage safeguard) ---

export const MAX_NOTE_TITLE_LENGTH = 200
export const MAX_NOTE_CONTENT_LENGTH = 10_000
export const MAX_NOTE_SOURCE_LENGTH = 2_000
export const MAX_NOTE_BLOCK_LENGTH = 5_000
export const MAX_SOURCE_AUTHOR_LENGTH = 500
export const MAX_SOURCE_DATE_LENGTH = 100
export const MAX_SOURCE_LOCATOR_LENGTH = 500
export const MAX_SOURCE_EXCERPT_LENGTH = 5_000
export const MAX_FILE_NAME_LENGTH = 500
export const MAX_FILE_SOURCE_LENGTH = 2_000

// --- Note lifecycle (M06 §5.2) ---

export type NoteStatus = 'draft' | 'active' | 'archived'

export const NOTE_STATUSES: readonly NoteStatus[] = [
  'draft',
  'active',
  'archived',
]

// --- Source integrity (M13 §12.2) ---

/**
 * The five source-integrity classifications from M13 §12.2. A Note may carry
 * no classification yet (M13 §12.1: writing is never blocked on classifying),
 * but once material is used as evidence it must be classified.
 */
export type SourceIntegrityType =
  | 'direct_quotation'
  | 'source_summary'
  | 'user_interpretation'
  | 'user_claim'
  | 'ai_generated'

export const SOURCE_INTEGRITY_TYPES: readonly SourceIntegrityType[] = [
  'direct_quotation',
  'source_summary',
  'user_interpretation',
  'user_claim',
  'ai_generated',
]

// --- File reference availability (Ticket 11) ---

/**
 * Whether the referenced file can currently be reached. `unavailable` is a
 * recoverable state that never removes the historical reference (M05 §4.2
 * "required files or links" must survive in context).
 */
export type FileAvailability = 'available' | 'unavailable'

export const FILE_AVAILABILITIES: readonly FileAvailability[] = [
  'available',
  'unavailable',
]

// --- Note draft validation ---

export type NoteDraft = {
  title: string | null
  content: string
  sourceIntegrity: SourceIntegrityType | null
}

export type NoteContentBlock = {
  id: string
  text: string
  integrity: SourceIntegrityType | null
  sourceRecordId: string | null
}

export type NoteContentBlockDraft = {
  id?: string
  text: string
  integrity?: string
  sourceRecordId?: string | null
}

export type SourceRecordDraft = {
  reference: string
  integrityType: SourceIntegrityType | null
  author: string | null
  publicationDate: string | null
  accessDate: string | null
  locator: string | null
  excerpt: string | null
}

export type NoteDraftValidation =
  | { ok: true; draft: NoteDraft }
  | { ok: false; errors: Partial<Record<keyof NoteDraft, string>> }

/**
 * M06 §5.2 + M13 §12.1: a Note needs content; title and source-integrity
 * classification may remain absent forever (capture before classification).
 * When a source-integrity type is given it must be one of the five M13 §12.2
 * classifications.
 */
export function validateNoteDraft(raw: {
  title?: string
  content: string
  sourceIntegrity?: string
}): NoteDraftValidation {
  const errors: Partial<Record<keyof NoteDraft, string>> = {}

  const title = raw.title?.trim() || null
  if (title !== null && title.length > MAX_NOTE_TITLE_LENGTH) {
    errors.title = `Keep the title under ${MAX_NOTE_TITLE_LENGTH.toLocaleString()} characters.`
  }

  if (raw.content.trim().length === 0) {
    errors.content = 'Write something down first.'
  } else if (raw.content.length > MAX_NOTE_CONTENT_LENGTH) {
    errors.content = `Keep the note under ${MAX_NOTE_CONTENT_LENGTH.toLocaleString()} characters.`
  }

  const sourceIntegrity = raw.sourceIntegrity?.trim() || null
  if (
    sourceIntegrity !== null &&
    !SOURCE_INTEGRITY_TYPES.includes(sourceIntegrity as SourceIntegrityType)
  ) {
    errors.sourceIntegrity = 'Choose a known source type or leave it unclassified.'
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: {
      title,
      content: raw.content.trim(),
      sourceIntegrity: sourceIntegrity as SourceIntegrityType | null,
    },
  }
}

export type NoteContentBlockValidation =
  | { ok: true; blocks: Array<NoteContentBlock>; content: string; sourceIntegrity: SourceIntegrityType | null }
  | { ok: false; errors: { blocks: string } }

/**
 * Validates the editable Note sections used by Ticket 15. The legacy single
 * `content` field remains the durable plain-text projection, while each block
 * keeps its own integrity label and optional source-record link.
 */
export function validateNoteContentBlocks(
  raw: Array<NoteContentBlockDraft>,
): NoteContentBlockValidation {
  if (raw.length === 0) {
    return { ok: false, errors: { blocks: 'Write something down first.' } }
  }

  const errors: string[] = []
  const ids = new Set<string>()
  const blocks = raw.map((block, index) => {
    const text = block.text.trim()
    const id = block.id?.trim() || `block-${index + 1}`
    const integrity = block.integrity?.trim() || null
    const sourceRecordId = block.sourceRecordId?.trim() || null

    if (text.length === 0) errors.push(`Block ${index + 1} needs content.`)
    if (text.length > MAX_NOTE_BLOCK_LENGTH) {
      errors.push(
        `Keep each Note block under ${MAX_NOTE_BLOCK_LENGTH.toLocaleString()} characters.`,
      )
    }
    if (ids.has(id)) errors.push('Each Note block needs a unique identifier.')
    ids.add(id)
    if (
      integrity !== null &&
      !SOURCE_INTEGRITY_TYPES.includes(integrity as SourceIntegrityType)
    ) {
      errors.push('Choose a known integrity label or leave the block unclassified.')
    }

    return {
      id,
      text,
      integrity: integrity as SourceIntegrityType | null,
      sourceRecordId,
    }
  })

  const content = blocks.map((block) => block.text).join('\n\n')
  if (content.length > MAX_NOTE_CONTENT_LENGTH) {
    errors.push(
      `Keep the Note under ${MAX_NOTE_CONTENT_LENGTH.toLocaleString()} characters.`,
    )
  }
  if (errors.length > 0) return { ok: false, errors: { blocks: errors[0] } }

  const labels = new Set(
    blocks
      .map((block) => block.integrity)
      .filter((value): value is SourceIntegrityType => value !== null),
  )
  const sourceIntegrity = labels.size === 1 && blocks.every((block) => block.integrity !== null)
    ? [...labels][0]
    : null

  return { ok: true, blocks, content, sourceIntegrity }
}

export type SourceRecordValidation =
  | { ok: true; draft: SourceRecordDraft }
  | { ok: false; errors: Partial<Record<keyof SourceRecordDraft, string>> }

/** Validates the canonical reference and inspectable source metadata. */
export function validateSourceRecordDraft(raw: {
  reference: string
  integrityType?: string
  author?: string
  publicationDate?: string
  accessDate?: string
  locator?: string
  excerpt?: string
}): SourceRecordValidation {
  const errors: Partial<Record<keyof SourceRecordDraft, string>> = {}
  const reference = raw.reference.trim()
  const integrityType = raw.integrityType?.trim() || null
  const author = raw.author?.trim() || null
  const publicationDate = raw.publicationDate?.trim() || null
  const accessDate = raw.accessDate?.trim() || null
  const locator = raw.locator?.trim() || null
  const excerpt = raw.excerpt?.trim() || null

  if (reference.length === 0) errors.reference = 'Add the canonical source reference.'
  else if (reference.length > MAX_NOTE_SOURCE_LENGTH) {
    errors.reference = `Keep the source reference under ${MAX_NOTE_SOURCE_LENGTH.toLocaleString()} characters.`
  }
  if (
    integrityType !== null &&
    !SOURCE_INTEGRITY_TYPES.includes(integrityType as SourceIntegrityType)
  ) {
    errors.integrityType = 'Choose a known integrity label.'
  }
  if (author !== null && author.length > MAX_SOURCE_AUTHOR_LENGTH) {
    errors.author = `Keep the author under ${MAX_SOURCE_AUTHOR_LENGTH.toLocaleString()} characters.`
  }
  if (publicationDate !== null && publicationDate.length > MAX_SOURCE_DATE_LENGTH) {
    errors.publicationDate = `Keep the publication date under ${MAX_SOURCE_DATE_LENGTH} characters.`
  }
  if (accessDate !== null && accessDate.length > MAX_SOURCE_DATE_LENGTH) {
    errors.accessDate = `Keep the access date under ${MAX_SOURCE_DATE_LENGTH} characters.`
  }
  if (locator !== null && locator.length > MAX_SOURCE_LOCATOR_LENGTH) {
    errors.locator = `Keep the locator under ${MAX_SOURCE_LOCATOR_LENGTH} characters.`
  }
  if (excerpt !== null && excerpt.length > MAX_SOURCE_EXCERPT_LENGTH) {
    errors.excerpt = `Keep the excerpt under ${MAX_SOURCE_EXCERPT_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: {
      reference,
      integrityType: integrityType as SourceIntegrityType | null,
      author,
      publicationDate,
      accessDate,
      locator,
      excerpt,
    },
  }
}

// --- File reference draft validation ---

export type FileReferenceDraft = {
  name: string
  source: string | null
}

export type FileReferenceDraftValidation =
  | { ok: true; draft: FileReferenceDraft }
  | { ok: false; errors: Partial<Record<keyof FileReferenceDraft, string>> }

/**
 * Ticket 11: a File reference needs a name; the source (where it lives) is
 * optional so a reference can be recorded even before its location is known.
 */
export function validateFileReferenceDraft(raw: {
  name: string
  source?: string
}): FileReferenceDraftValidation {
  const errors: Partial<Record<keyof FileReferenceDraft, string>> = {}

  if (raw.name.trim().length === 0) {
    errors.name = 'Name the file reference.'
  } else if (raw.name.length > MAX_FILE_NAME_LENGTH) {
    errors.name = `Keep the file name under ${MAX_FILE_NAME_LENGTH.toLocaleString()} characters.`
  }

  const source = raw.source?.trim() || null
  if (source !== null && source.length > MAX_FILE_SOURCE_LENGTH) {
    errors.source = `Keep the source under ${MAX_FILE_SOURCE_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    draft: { name: raw.name.trim(), source },
  }
}

// --- Project link rules (M06 §5.3: Notes and Projects are many-to-many) ---

export type LinkCheck = { ok: true } | { ok: false; message: string }

/**
 * Ticket 11: linking a Note to a Project is a many-to-many relationship, not
 * an ownership transfer. The same Note may be linked to several Projects, but
 * only once per Project; a soft-deleted Note cannot be linked.
 */
export function linkNoteToProjectRules(input: {
  noteDeleted: boolean
  alreadyLinked: boolean
}): LinkCheck {
  if (input.noteDeleted) {
    return { ok: false, message: 'That Note could not be found.' }
  }
  if (input.alreadyLinked) {
    return {
      ok: false,
      message: 'That Note is already linked to this Project.',
    }
  }
  return { ok: true }
}

/** Ticket 11: the same many-to-many link rule applies to File references. */
export function linkFileToProjectRules(input: {
  fileDeleted: boolean
  alreadyLinked: boolean
}): LinkCheck {
  if (input.fileDeleted) {
    return { ok: false, message: 'That file reference could not be found.' }
  }
  if (input.alreadyLinked) {
    return {
      ok: false,
      message: 'That file reference is already linked to this Project.',
    }
  }
  return { ok: true }
}

// --- File availability rules (M06 §5.2 Source record lifecycle) ---

export type AvailabilityCheck =
  | { ok: true; availability: FileAvailability }
  | { ok: false; message: string }

/**
 * Ticket 11: availability is a recoverable state. Marking a reference
 * unavailable never removes the record or its Project links (the historical
 * reference survives); marking it available again is always allowed once the
 * file can be reached. Only the two known states are valid.
 */
export function changeFileAvailabilityRules(input: {
  availability: string
}): AvailabilityCheck {
  if (!FILE_AVAILABILITIES.includes(input.availability as FileAvailability)) {
    return { ok: false, message: 'Choose a known availability state.' }
  }
  return { ok: true, availability: input.availability as FileAvailability }
}
