import { describe, expect, it } from 'vitest'
import {
  MAX_CAPTURE_ATTACHMENT_BYTES,
  MAX_CAPTURE_LENGTH,
  validateCaptureContent,
  validateCaptureInput,
} from './capture.ts'

describe('validateCaptureContent', () => {
  it('accepts an ordinary thought without requiring any metadata', () => {
    // CAPTURE-01: text entry is ready without required type, Project, or priority.
    const result = validateCaptureContent('define the Focus interaction')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.content).toBe('define the Focus interaction')
  })

  it('preserves the original content verbatim, including surrounding whitespace', () => {
    // CAPTURE-02: original content persists. Trekie must not quietly rewrite it.
    const raw = '  scope is unclear\n\n  ask Afsin  '
    const result = validateCaptureContent(raw)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.content).toBe(raw)
  })

  it('preserves interior newlines and unicode', () => {
    const raw = 'line one\nline two — with an em dash 🚀'
    const result = validateCaptureContent(raw)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.content).toBe(raw)
  })

  it('rejects empty content', () => {
    const result = validateCaptureContent('')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/write something/i)
  })

  it('rejects whitespace-only content', () => {
    // A whitespace-only Capture is not a thought; it must not create an Inbox item.
    const result = validateCaptureContent('   \n\t  ')

    expect(result.ok).toBe(false)
  })

  it('rejects content beyond the storage safeguard', () => {
    const result = validateCaptureContent('x'.repeat(MAX_CAPTURE_LENGTH + 1))

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/too long/i)
  })

  it('accepts content exactly at the safeguard boundary', () => {
    const result = validateCaptureContent('x'.repeat(MAX_CAPTURE_LENGTH))

    expect(result.ok).toBe(true)
  })
})

describe('validateCaptureInput', () => {
  it('accepts a link with its original reference and capture type', () => {
    const result = validateCaptureInput({
      content: 'https://example.com/release-notes',
      captureType: 'link',
      source: 'web_capture_dialog',
      attachment: {
        kind: 'link',
        name: 'release-notes',
        mediaType: 'text/uri-list',
        size: 0,
        reference: 'https://example.com/release-notes',
      },
    })

    expect(result).toEqual({
      ok: true,
      capture: {
        content: 'https://example.com/release-notes',
        captureType: 'link',
        source: 'web_capture_dialog',
        attachment: {
          kind: 'link',
          name: 'release-notes',
          mediaType: 'text/uri-list',
          size: 0,
          reference: 'https://example.com/release-notes',
        },
        extractionStatus: 'not_attempted',
      },
    })
  })

  it('accepts original media metadata when extraction is unavailable', () => {
    const result = validateCaptureInput({
      content: 'voice-note.webm',
      captureType: 'voice',
      source: 'web_capture_dialog',
      extractionStatus: 'unavailable',
      attachment: {
        kind: 'voice',
        name: 'voice-note.webm',
        mediaType: 'audio/webm',
        size: 12,
        reference: 'voice-note.webm',
        dataUrl: 'data:audio/webm;base64,dm9pY2U=',
      },
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.capture.extractionStatus).toBe('unavailable')
    expect(result.capture.attachment?.dataUrl).toContain('data:audio/webm')
  })

  it('preserves an extraction failure without inventing extracted content', () => {
    const result = validateCaptureInput({
      content: 'broken.bin',
      captureType: 'file',
      source: 'web_capture_dialog',
      extractionStatus: 'failed',
      attachment: {
        kind: 'file',
        name: 'broken.bin',
        mediaType: 'application/octet-stream',
        size: 4,
        reference: 'broken.bin',
        dataUrl: 'data:application/octet-stream;base64,AAAA',
      },
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.capture.content).toBe('broken.bin')
    expect(result.capture.extractionStatus).toBe('failed')
  })

  it('rejects a media capture without the original attachment metadata', () => {
    const result = validateCaptureInput({
      content: 'voice-note.webm',
      captureType: 'voice',
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/original attachment/i)
  })

  it('rejects an attachment above the persistence safeguard', () => {
    const result = validateCaptureInput({
      content: 'large.pdf',
      captureType: 'file',
      attachment: {
        kind: 'file',
        name: 'large.pdf',
        mediaType: 'application/pdf',
        size: MAX_CAPTURE_ATTACHMENT_BYTES + 1,
        reference: 'large.pdf',
      },
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/too large/i)
  })
})
