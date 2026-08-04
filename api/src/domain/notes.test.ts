import { describe, expect, it } from 'vitest'
import {
  changeFileAvailabilityRules,
  FILE_AVAILABILITIES,
  linkFileToProjectRules,
  linkNoteToProjectRules,
  MAX_FILE_NAME_LENGTH,
  MAX_FILE_SOURCE_LENGTH,
  MAX_NOTE_CONTENT_LENGTH,
  MAX_NOTE_BLOCK_LENGTH,
  MAX_NOTE_SOURCE_LENGTH,
  MAX_NOTE_TITLE_LENGTH,
  NOTE_STATUSES,
  SOURCE_INTEGRITY_TYPES,
  validateFileReferenceDraft,
  validateNoteContentBlocks,
  validateNoteDraft,
  validateSourceRecordDraft,
} from './notes.ts'

describe('validateNoteDraft (M06 §5.2 + M13 §12.1)', () => {
  it('accepts a complete Note draft with title, content, and classification', () => {
    const result = validateNoteDraft({
      title: 'Design constraint',
      content: 'Interactions must never depend on AI availability.',
      sourceIntegrity: 'source_summary',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.title).toBe('Design constraint')
    expect(result.draft.content).toBe(
      'Interactions must never depend on AI availability.',
    )
    expect(result.draft.sourceIntegrity).toBe('source_summary')
  })

  it('accepts a capture with no title and no classification (M13 §12.1)', () => {
    const result = validateNoteDraft({ content: 'Just an idea.' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.title).toBeNull()
    expect(result.draft.sourceIntegrity).toBeNull()
  })

  it('trims whitespace from title and content', () => {
    const result = validateNoteDraft({
      title: '  Trimmed title  ',
      content: '  Trimmed content  ',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.title).toBe('Trimmed title')
    expect(result.draft.content).toBe('Trimmed content')
  })

  it('rejects empty content', () => {
    const result = validateNoteDraft({ content: '   ' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.content).toMatch(/write something down/i)
  })

  it('rejects a title exceeding the length cap', () => {
    const result = validateNoteDraft({
      title: 'x'.repeat(MAX_NOTE_TITLE_LENGTH + 1),
      content: 'Fine content.',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.title).toMatch(/under/)
  })

  it('rejects content exceeding the length cap', () => {
    const result = validateNoteDraft({
      content: 'x'.repeat(MAX_NOTE_CONTENT_LENGTH + 1),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.content).toMatch(/under/)
  })

  it('rejects an unknown source-integrity type', () => {
    const result = validateNoteDraft({
      content: 'Evidence.',
      sourceIntegrity: 'made_up_type',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.sourceIntegrity).toMatch(/known source type/i)
  })

  it('accepts every M13 §12.2 source-integrity type', () => {
    for (const type of SOURCE_INTEGRITY_TYPES) {
      const result = validateNoteDraft({ content: 'Note.', sourceIntegrity: type })
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.sourceIntegrity).toBe(type)
    }
  })
})

describe('validateFileReferenceDraft (Ticket 11)', () => {
  it('accepts a complete file reference with a source', () => {
    const result = validateFileReferenceDraft({
      name: 'architecture-decisions.pdf',
      source: 'docs/decisions/',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('architecture-decisions.pdf')
    expect(result.draft.source).toBe('docs/decisions/')
  })

  it('accepts a reference with no source yet', () => {
    const result = validateFileReferenceDraft({ name: 'meeting-notes.txt' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('meeting-notes.txt')
    expect(result.draft.source).toBeNull()
  })

  it('trims whitespace', () => {
    const result = validateFileReferenceDraft({
      name: '  spec.md  ',
      source: '  ./docs  ',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.name).toBe('spec.md')
    expect(result.draft.source).toBe('./docs')
  })

  it('rejects an empty name', () => {
    const result = validateFileReferenceDraft({ name: '   ' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.name).toMatch(/name the file/i)
  })

  it('rejects a name exceeding the length cap', () => {
    const result = validateFileReferenceDraft({
      name: 'x'.repeat(MAX_FILE_NAME_LENGTH + 1),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.name).toMatch(/under/)
  })

  it('rejects a source exceeding the length cap', () => {
    const result = validateFileReferenceDraft({
      name: 'file.md',
      source: 'x'.repeat(MAX_FILE_SOURCE_LENGTH + 1),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.source).toMatch(/under/)
  })
})

describe('Ticket 15 Note content integrity blocks', () => {
  it('keeps mixed integrity labels and source links in order', () => {
    const result = validateNoteContentBlocks([
      { id: 'quote', text: 'The source says this.', integrity: 'direct_quotation', sourceRecordId: 'source-1' },
      { id: 'summary', text: 'The source argues for it.', integrity: 'source_summary', sourceRecordId: 'source-1' },
      { id: 'reading', text: 'I read this as a constraint.', integrity: 'user_interpretation' },
      { id: 'claim', text: 'This should hold in our work.', integrity: 'user_claim' },
      { id: 'ai', text: 'A generated synthesis.', integrity: 'ai_generated', sourceRecordId: 'source-1' },
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.blocks.map((block) => block.integrity)).toEqual([
      'direct_quotation',
      'source_summary',
      'user_interpretation',
      'user_claim',
      'ai_generated',
    ])
    expect(result.content).toContain('The source argues for it.')
    expect(result.sourceIntegrity).toBeNull()
  })

  it('rejects empty and oversized blocks', () => {
    const empty = validateNoteContentBlocks([{ text: '   ' }])
    expect(empty.ok).toBe(false)
    if (!empty.ok) expect(empty.errors.blocks).toMatch(/needs content/i)

    const oversized = validateNoteContentBlocks([
      { text: 'x'.repeat(MAX_NOTE_BLOCK_LENGTH + 1) },
    ])
    expect(oversized.ok).toBe(false)
    if (!oversized.ok) expect(oversized.errors.blocks).toMatch(/each Note block/i)
  })
})

describe('validateSourceRecordDraft (Ticket 15)', () => {
  it('preserves canonical reference and inspectable metadata', () => {
    const result = validateSourceRecordDraft({
      reference: 'https://example.com/research',
      integrityType: 'direct_quotation',
      author: 'A. Researcher',
      publicationDate: '2026-07-01',
      accessDate: '2026-08-04',
      locator: 'p. 14, paragraph 2',
      excerpt: 'The exact passage used in the Note.',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft).toEqual({
      reference: 'https://example.com/research',
      integrityType: 'direct_quotation',
      author: 'A. Researcher',
      publicationDate: '2026-07-01',
      accessDate: '2026-08-04',
      locator: 'p. 14, paragraph 2',
      excerpt: 'The exact passage used in the Note.',
    })
  })

  it('allows a reference without optional metadata but requires the reference', () => {
    const valid = validateSourceRecordDraft({ reference: 'Book, chapter 2' })
    expect(valid.ok).toBe(true)

    const invalid = validateSourceRecordDraft({ reference: ' ' })
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.errors.reference).toMatch(/canonical source/i)
  })
})

describe('linkNoteToProjectRules (M06 §5.3 many-to-many)', () => {
  it('allows linking a live, not-yet-linked Note', () => {
    const result = linkNoteToProjectRules({
      noteDeleted: false,
      alreadyLinked: false,
    })
    expect(result.ok).toBe(true)
  })

  it('rejects linking a soft-deleted Note', () => {
    const result = linkNoteToProjectRules({
      noteDeleted: true,
      alreadyLinked: false,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/could not be found/i)
  })

  it('rejects linking the same Note to the same Project twice', () => {
    const result = linkNoteToProjectRules({
      noteDeleted: false,
      alreadyLinked: true,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already linked/i)
  })
})

describe('linkFileToProjectRules (Ticket 11)', () => {
  it('allows linking a live, not-yet-linked file reference', () => {
    const result = linkFileToProjectRules({
      fileDeleted: false,
      alreadyLinked: false,
    })
    expect(result.ok).toBe(true)
  })

  it('rejects linking a soft-deleted file reference', () => {
    const result = linkFileToProjectRules({
      fileDeleted: true,
      alreadyLinked: false,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/could not be found/i)
  })

  it('rejects linking the same file reference twice to one Project', () => {
    const result = linkFileToProjectRules({
      fileDeleted: false,
      alreadyLinked: true,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/already linked/i)
  })
})

describe('changeFileAvailabilityRules (M06 §5.2 recoverable state)', () => {
  it('accepts marking a reference available', () => {
    const result = changeFileAvailabilityRules({ availability: 'available' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.availability).toBe('available')
  })

  it('accepts marking a reference unavailable', () => {
    const result = changeFileAvailabilityRules({ availability: 'unavailable' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.availability).toBe('unavailable')
  })

  it('allows recovery in both directions (never removes the reference)', () => {
    for (const state of FILE_AVAILABILITIES) {
      const result = changeFileAvailabilityRules({ availability: state })
      expect(result.ok).toBe(true)
    }
  })

  it('rejects an unknown availability state', () => {
    const result = changeFileAvailabilityRules({ availability: 'lost' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/known availability/i)
  })
})

describe('domain constants (M06 §5.2, M13 §12.2, Ticket 11)', () => {
  it('exposes the three Note statuses: Draft, Active, Archived', () => {
    expect(NOTE_STATUSES).toEqual(['draft', 'active', 'archived'])
  })

  it('exposes the five source-integrity types from M13 §12.2', () => {
    expect(SOURCE_INTEGRITY_TYPES).toEqual([
      'direct_quotation',
      'source_summary',
      'user_interpretation',
      'user_claim',
      'ai_generated',
    ])
  })

  it('exposes available and unavailable file states', () => {
    expect(FILE_AVAILABILITIES).toEqual(['available', 'unavailable'])
  })

  it('caps content, title, and source lengths', () => {
    expect(MAX_NOTE_CONTENT_LENGTH).toBe(10_000)
    expect(MAX_NOTE_TITLE_LENGTH).toBe(200)
    expect(MAX_NOTE_SOURCE_LENGTH).toBe(2_000)
    expect(MAX_NOTE_BLOCK_LENGTH).toBe(5_000)
    expect(MAX_FILE_NAME_LENGTH).toBe(500)
  })
})
