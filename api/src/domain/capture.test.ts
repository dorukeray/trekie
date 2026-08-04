import { describe, expect, it } from 'vitest'
import { MAX_CAPTURE_LENGTH, validateCaptureContent } from './capture.ts'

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
