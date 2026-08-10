import { describe, expect, it } from 'vitest'
import { validateImportBatch, validateImportedItem } from './import.ts'

describe('existing-work import rules', () => {
  it('keeps original content, timestamp, and sourced Note integrity metadata', () => {
    const content = 'Quoted launch evidence\n\nMy interpretation'
    const result = validateImportedItem({
      kind: 'note',
      title: 'Launch evidence',
      content,
      receivedAt: '2026-08-01T09:30:00.000Z',
      blocks: [
        {
          text: 'Quoted launch evidence',
          integrity: 'direct_quotation',
          source: {
            reference: 'https://example.com/launch',
            locator: 'p. 4',
          },
        },
        { text: 'My interpretation', 'integrity': 'user_interpretation' },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.item.content).toBe(content)
    expect(result.item.receivedAt?.toISOString()).toBe('2026-08-01T09:30:00.000Z')
    expect(result.item.note?.blocks[0]).toMatchObject({
      text: 'Quoted launch evidence',
      integrity: 'direct_quotation',
      sourceRecordId: 'import-source-1',
    })
    expect(result.item.note?.sourceRecords[0]).toMatchObject({
      reference: 'https://example.com/launch',
      locator: 'p. 4',
    })
  })

  it('preserves invalid rows as retryable data instead of inventing content', () => {
    const result = validateImportedItem({ kind: 'task', content: '' })

    expect(result).toEqual({
      ok: false,
      message: 'Each imported row needs original content.',
    })
  })

  it('rejects a direct quotation without an inspectable locator', () => {
    const result = validateImportedItem({
      kind: 'note',
      content: 'A quote',
      blocks: [
        {
          text: 'A quote',
          integrity: 'direct_quotation',
          source: { reference: 'https://example.com' },
        },
      ],
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/locator/i)
  })

  it('requires a non-empty bounded import batch', () => {
    expect(validateImportBatch([]).ok).toBe(false)
    expect(validateImportBatch([{ kind: 'capture', content: 'x' }]).ok).toBe(true)
  })
})
