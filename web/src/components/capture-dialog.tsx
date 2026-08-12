import { useEffect, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { trpcClient } from '../main.tsx'
import {
  CaptureInputFields,
  type CaptureType,
} from './capture-input-fields.tsx'
import {
  queueContinuityChange,
  useOnlineStatus,
} from '../lib/offline-continuity.ts'

type AttachmentPayload = {
  kind: 'voice' | 'link' | 'image' | 'file' | 'shared'
  name: string
  mediaType: string
  size: number
  reference: string
  dataUrl?: string
}

type ExtractionStatus = 'not_attempted' | 'available' | 'failed' | 'unavailable'

const MAX_ATTACHMENT_BYTES = 5_000_000

async function fileToDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`
}

/**
 * Capture (M05 §4.19): one autofocus text field and Save to Inbox.
 *
 * No required type, Project, date, or priority. The dialog closes as soon as
 * the Capture is persisted.
 */
export function CaptureDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [content, setContent] = useState('')
  const [captureType, setCaptureType] = useState<CaptureType>('text')
  const [source, setSource] = useState('web_capture_dialog')
  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null)
  const [extractionStatus, setExtractionStatus] =
    useState<ExtractionStatus>('not_attempted')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const online = useOnlineStatus()
  const captureIdRef = useRef(crypto.randomUUID())
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  // Escape closes; Tab is trapped so keyboard users cannot fall behind the
  // dialog while it is open (A11Y-01).
  useEffect(() => {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.querySelector<HTMLElement>('#capture-type')?.focus()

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
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      const returnFocus = returnFocusRef.current
      if (returnFocus?.isConnected) {
        window.requestAnimationFrame(() => returnFocus.focus())
      }
    }
  }, [onClose])

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)

    const captureAttachment =
      captureType === 'link'
        ? {
            kind: 'link' as const,
            name: content.trim(),
            mediaType: 'text/uri-list',
            size: 0,
            reference: content.trim(),
          }
        : captureType === 'shared'
          ? {
              kind: 'shared' as const,
              name: 'Shared content',
              mediaType: 'text/plain',
              size: new TextEncoder().encode(content).byteLength,
              reference: source.trim() || 'shared_content',
            }
          : attachment

    try {
      const payload = {
        content,
        captureType,
        source: captureType === 'shared' ? source.trim() || 'shared_content' : source,
        extractionStatus,
        attachment: captureAttachment ?? undefined,
      }
      if (!online) {
        await queueContinuityChange({
          type: 'capture_create',
          idempotencyKey: `capture:${captureIdRef.current}`,
          entityId: captureIdRef.current,
          payload,
        })
        onClose()
        return
      }
      await trpcClient.captures.createCapture.mutate({
        captureId: captureIdRef.current,
        ...payload,
      })

      // Refresh so the Inbox count and list reflect the new Capture.
      await router.invalidate()
      onClose()
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setError(error.message)
        return
      }
      // M09 §7.1: state what failed, what was preserved, and the recovery
      // action. The typed text stays in the field so Retry is real.
      setError('Could not save that capture. Your text is still here — retry.')
    } finally {
      setSaving(false)
    }
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) {
      setAttachment(null)
      setContent('')
      return
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachment(null)
      setError('That attachment is too large to keep safely.')
      return
    }
    const kind =
      captureType === 'voice'
        ? 'voice'
        : captureType === 'image'
          ? 'image'
          : captureType === 'file'
            ? 'file'
            : null
    if (!kind) return

    const extraction =
      kind === 'file' &&
      (file.type === 'application/octet-stream' || file.name.toLowerCase().endsWith('.bin'))
        ? 'failed'
        : 'unavailable'
    setAttachment({
      kind,
      name: file.name,
      mediaType: file.type || 'application/octet-stream',
      size: file.size,
      reference: file.name,
      dataUrl: await fileToDataUrl(file),
    })
    setContent(file.name)
    setExtractionStatus(extraction)
    setError(null)
  }

  function changeType(nextType: CaptureType) {
    setCaptureType(nextType)
    setContent('')
    setAttachment(null)
    setExtractionStatus('not_attempted')
    setSource(nextType === 'shared' ? 'shared_content' : 'web_capture_dialog')
    setError(null)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/30 px-0 pt-0 sm:items-start sm:px-4 sm:pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="capture-title"
        className="h-[100dvh] w-full max-w-none overflow-y-auto rounded-none border-0 bg-[var(--color-elevated)] p-4 shadow-xl sm:h-auto sm:max-h-[90vh] sm:max-w-[600px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-6"
      >
        <h2
          id="capture-title"
          className="mb-3 text-[length:var(--text-lg)] font-semibold"
        >
          Capture
        </h2>

        <CaptureInputFields
          captureType={captureType}
          content={content}
          source={source}
          attachmentName={attachment?.name ?? null}
          onTypeChange={changeType}
          onContentChange={(nextContent) => {
            setContent(nextContent)
            if (error) setError(null)
          }}
          onSourceChange={setSource}
          onFileChange={(file) => void handleFileChange(file)}
          onSubmitShortcut={() => void save()}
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
