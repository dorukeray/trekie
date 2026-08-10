import {
  SOURCE_INTEGRITY_TYPES,
  type SourceIntegrityType,
} from './notes.ts'

export const IMPORT_FORMAT = 'trekie-json-v1' as const
export const IMPORT_KINDS = ['note', 'task', 'capture'] as const
export type ImportKind = (typeof IMPORT_KINDS)[number]

export type ImportedSource = {
  reference: string
  integrityType: SourceIntegrityType | null
  author: string | null
  publicationDate: string | null
  locator: string | null
  excerpt: string | null
}

export type ImportedNoteBlock = {
  id: string
  text: string
  integrity: SourceIntegrityType | null
  sourceRecordId: string | null
}

export type ImportedNote = {
  title: string | null
  blocks: Array<ImportedNoteBlock>
  sourceRecords: Array<ImportedSource>
}

export type ImportProvenance = {
  runId: string
  itemIndex: number
  format: typeof IMPORT_FORMAT
  source: string
  importedAt: string
  originalContent: string
  originalReceivedAt: string | null
  kind: ImportKind
  note: ImportedNote | null
}

export type ImportedItem = {
  kind: ImportKind
  content: string
  title: string | null
  receivedAt: Date | null
  note: ImportedNote | null
}

export type ImportItemValidation =
  | { ok: true; item: ImportedItem }
  | { ok: false; message: string }

export type ImportInput = {
  kind?: unknown
  content?: unknown
  title?: unknown
  receivedAt?: unknown
  blocks?: unknown
  sourceIntegrity?: unknown
}

const MAX_IMPORT_ITEMS = 100
const MAX_IMPORT_CONTENT_LENGTH = 20_000

export { MAX_IMPORT_ITEMS }

function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null
}

function sourceIntegrity(value: unknown): SourceIntegrityType | null {
  const text = nullableText(value)
  return text && SOURCE_INTEGRITY_TYPES.includes(text as SourceIntegrityType)
    ? (text as SourceIntegrityType)
    : null
}

function validIntegrityValue(value: unknown): boolean {
  const text = nullableText(value)
  return text === null || SOURCE_INTEGRITY_TYPES.includes(text as SourceIntegrityType)
}

function recordValue(record: Record<string, unknown>, key: string): unknown {
  return record[key]
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim().length === 0) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function validateSourceRecord(
  raw: Record<string, unknown>,
  blockIntegrity: SourceIntegrityType,
): { ok: true; source: ImportedSource } | { ok: false; message: string } {
  const reference = nullableText(recordValue(raw, 'reference'))
  if (!reference) return { ok: false, message: 'A sourced Note block needs a reference.' }

  const author = nullableText(recordValue(raw, 'author'))
  const locator = nullableText(recordValue(raw, 'locator'))
  if (blockIntegrity === 'direct_quotation' && !locator) {
    return {
      ok: false,
      message: 'A direct quotation needs a source locator so it stays inspectable.',
    }
  }
  if (blockIntegrity === 'source_summary' && !author) {
    return {
      ok: false,
      message: 'A source summary needs the source author so its boundary stays visible.',
    }
  }

  return {
    ok: true,
    source: {
      reference,
      integrityType: blockIntegrity,
      author,
      publicationDate: nullableText(recordValue(raw, 'publicationDate')),
      locator,
      excerpt: nullableText(recordValue(raw, 'excerpt')),
    },
  }
}

function validateNote(
  raw: Record<string, unknown>,
  content: string,
): { ok: true; note: ImportedNote } | { ok: false; message: string } {
  const blocksValue = recordValue(raw, 'blocks')
  const sourceRecords: Array<ImportedSource> = []
  const blocks: Array<ImportedNoteBlock> = []

  if (blocksValue === undefined) {
    if (!validIntegrityValue(recordValue(raw, 'sourceIntegrity'))) {
      return { ok: false, message: 'Choose a supported Note integrity label.' }
    }
    const integrity = sourceIntegrity(recordValue(raw, 'sourceIntegrity'))
    blocks.push({ id: 'import-block-1', text: content, integrity, sourceRecordId: null })
  } else if (Array.isArray(blocksValue)) {
    for (const [index, value] of blocksValue.entries()) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return { ok: false, message: `Note block ${index + 1} is not an object.` }
      }
      const blockRecord = value as Record<string, unknown>
      const text = nullableText(recordValue(blockRecord, 'text'))
      if (!text) return { ok: false, message: `Note block ${index + 1} needs content.` }
      if (!validIntegrityValue(recordValue(blockRecord, 'integrity'))) {
        return { ok: false, message: `Note block ${index + 1} has an unsupported integrity label.` }
      }
      const integrity = sourceIntegrity(recordValue(blockRecord, 'integrity'))
      const sourceValue = recordValue(blockRecord, 'source')
      let sourceRecordId: string | null = null
      if (integrity === 'direct_quotation' || integrity === 'source_summary') {
        if (!sourceValue || typeof sourceValue !== 'object' || Array.isArray(sourceValue)) {
          return {
            ok: false,
            message: `Note block ${index + 1} needs its source metadata.`,
          }
        }
        const source = validateSourceRecord(
          sourceValue as Record<string, unknown>,
          integrity,
        )
        if (!source.ok) return source
        sourceRecordId = `import-source-${sourceRecords.length + 1}`
        sourceRecords.push(source.source)
      }
      blocks.push({
        id: nullableText(recordValue(blockRecord, 'id')) ?? `import-block-${index + 1}`,
        text,
        integrity,
        sourceRecordId,
      })
    }
  } else {
    return { ok: false, message: 'Note blocks must be an array when provided.' }
  }

  if (blocks.length === 0) return { ok: false, message: 'An imported Note needs content.' }
  const projectedContent = blocks.map((block) => block.text).join('\n\n')
  if (projectedContent !== content) {
    return {
      ok: false,
      message: 'The Note content must match the ordered block text so provenance stays intact.',
    }
  }

  return {
    ok: true,
    note: {
      title: nullableText(recordValue(raw, 'title')),
      blocks,
      sourceRecords,
    },
  }
}

export function validateImportedItem(raw: unknown): ImportItemValidation {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, message: 'Each imported row must be an object.' }
  }
  const record = raw as Record<string, unknown>
  const kindValue = nullableText(recordValue(record, 'kind'))
  if (!kindValue || !IMPORT_KINDS.includes(kindValue as ImportKind)) {
    return { ok: false, message: 'Choose note, task, or capture for each imported row.' }
  }
  const content = recordValue(record, 'content')
  if (typeof content !== 'string' || content.trim().length === 0) {
    return { ok: false, message: 'Each imported row needs original content.' }
  }
  if (content.length > MAX_IMPORT_CONTENT_LENGTH) {
    return { ok: false, message: `Keep imported content under ${MAX_IMPORT_CONTENT_LENGTH.toLocaleString()} characters.` }
  }
  const receivedAt = parseDate(recordValue(record, 'receivedAt'))
  const receivedAtValue = recordValue(record, 'receivedAt')
  if (receivedAtValue !== undefined && receivedAt === null) {
    return { ok: false, message: 'The available timestamp is not a valid date.' }
  }

  const kind = kindValue as ImportKind
  if (kind !== 'note') {
    return {
      ok: true,
      item: { kind, content, title: null, receivedAt, note: null },
    }
  }

  const note = validateNote(record, content)
  if (!note.ok) return note
  return {
    ok: true,
    item: {
      kind,
      content,
      title: nullableText(recordValue(record, 'title')),
      receivedAt,
      note: note.note,
    },
  }
}

export function validateImportBatch(items: readonly unknown[]):
  | { ok: true }
  | { ok: false; message: string } {
  if (items.length === 0) return { ok: false, message: 'Choose an import file with at least one row.' }
  if (items.length > MAX_IMPORT_ITEMS) {
    return { ok: false, message: `Import up to ${MAX_IMPORT_ITEMS} rows at a time.` }
  }
  return { ok: true }
}
