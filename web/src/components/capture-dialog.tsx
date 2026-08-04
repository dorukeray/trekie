import { useEffect, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { createCapture } from '../server/captures.ts'

/**
 * Capture (M05 §4.19): one autofocus text field and Save to Inbox.
 *
 * No required type, Project, date, or priority. The dialog closes as soon as
 * the Capture is persisted.
 */
export function CaptureDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [content, setContent] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  // Escape closes; Tab is trapped so keyboard users cannot fall behind the
  // dialog while it is open (A11Y-01).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab') return

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea, [href], input, select, [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable || focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)

    try {
      const result = await createCapture({ data: { content } })

      if (!result.ok) {
        setError(result.message)
        textareaRef.current?.focus()
        return
      }

      // Refresh so the Inbox count and list reflect the new Capture.
      await router.invalidate()
      onClose()
    } catch {
      // M09 §7.1: state what failed, what was preserved, and the recovery
      // action. The typed text stays in the field so Retry is real.
      setError('Could not save that capture. Your text is still here — retry.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="capture-title"
        className="w-full max-w-[600px] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-6 shadow-xl"
      >
        <h2
          id="capture-title"
          className="mb-3 text-[length:var(--text-lg)] font-semibold"
        >
          Capture
        </h2>

        <label htmlFor="capture-content" className="sr-only">
          What is on your mind?
        </label>
        <textarea
          id="capture-content"
          ref={textareaRef}
          value={content}
          onChange={(event) => {
            setContent(event.target.value)
            if (error) setError(null)
          }}
          onKeyDown={(event) => {
            // Enter saves; Shift+Enter and the meta chord keep newlines usable.
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void save()
            }
          }}
          rows={5}
          placeholder="What is on your mind?"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'capture-error' : 'capture-hint'}
          className="w-full resize-y rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
        />

        {error ? (
          <p
            id="capture-error"
            role="alert"
            className="mt-2 text-[length:var(--text-sm)] text-[var(--color-critical)]"
          >
            {error}
          </p>
        ) : (
          <p
            id="capture-hint"
            className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]"
          >
            No type, Project, or date needed. Sort it out later in your Inbox.
          </p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save to Inbox'}
          </button>
        </div>
      </div>
    </div>
  )
}
