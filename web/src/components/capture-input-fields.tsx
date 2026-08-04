export const CAPTURE_TYPES = [
  'text',
  'voice',
  'link',
  'image',
  'file',
  'shared',
] as const
export type CaptureType = (typeof CAPTURE_TYPES)[number]

export const CAPTURE_TYPE_LABELS: Record<CaptureType, string> = {
  text: 'Text',
  voice: 'Voice',
  link: 'Link',
  image: 'Image',
  file: 'File',
  shared: 'Shared content',
}

function isCaptureType(value: string): value is CaptureType {
  return CAPTURE_TYPES.some((type) => type === value)
}

type CaptureInputFieldsProps = {
  captureType: CaptureType
  content: string
  source: string
  attachmentName: string | null
  onTypeChange: (captureType: CaptureType) => void
  onContentChange: (content: string) => void
  onSourceChange: (source: string) => void
  onFileChange: (file: File | undefined) => void
  onSubmitShortcut: () => void
}

function assertNever(value: never): never {
  throw new Error(`Unsupported capture input: ${String(value)}`)
}

export function CaptureInputFields({
  captureType,
  content,
  source,
  attachmentName,
  onTypeChange,
  onContentChange,
  onSourceChange,
  onFileChange,
  onSubmitShortcut,
}: CaptureInputFieldsProps) {
  const fieldClass =
    'w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-[length:var(--text-base)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]'

  function contentField() {
    switch (captureType) {
      case 'text':
        return (
          <textarea
            id="capture-content"
            value={content}
            onChange={(event) => onContentChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                onSubmitShortcut()
              }
            }}
            rows={5}
            placeholder="What is on your mind?"
            className={`${fieldClass} resize-y leading-[var(--leading-reading)]`}
          />
        )
      case 'link':
        return (
          <input
            id="capture-link-reference"
            type="url"
            value={content}
            onChange={(event) => onContentChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onSubmitShortcut()
              }
            }}
            placeholder="https://example.com/article"
            className={fieldClass}
          />
        )
      case 'shared':
        return (
          <textarea
            id="capture-shared-content"
            value={content}
            onChange={(event) => onContentChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                onSubmitShortcut()
              }
            }}
            rows={5}
            placeholder="Paste the shared content as received."
            className={`${fieldClass} resize-y leading-[var(--leading-reading)]`}
          />
        )
      case 'voice':
      case 'image':
      case 'file':
        return (
          <div className="flex flex-col gap-2">
            <input
              id="capture-attachment"
              type="file"
              accept={
                captureType === 'voice'
                  ? 'audio/*'
                  : captureType === 'image'
                    ? 'image/*'
                    : undefined
              }
              onChange={(event) => onFileChange(event.target.files?.[0])}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-2 text-[length:var(--text-sm)]"
            />
            <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              {attachmentName
                ? `Original attachment: ${attachmentName}`
                : 'The original file is kept; Trekie will not invent a transcript.'}
            </p>
          </div>
        )
      default:
        return assertNever(captureType)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="capture-type" className="text-[length:var(--text-sm)] font-medium">
          Capture type
        </label>
        <select
          id="capture-type"
          value={captureType}
          onChange={(event) => {
            if (isCaptureType(event.target.value)) onTypeChange(event.target.value)
          }}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)]"
        >
          {CAPTURE_TYPES.map((type) => (
            <option key={type} value={type}>
              {CAPTURE_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </div>

      {captureType === 'link' ? (
        <label htmlFor="capture-link-reference" className="text-[length:var(--text-sm)] font-medium">
          Link reference
        </label>
      ) : captureType === 'shared' ? (
        <label htmlFor="capture-shared-content" className="text-[length:var(--text-sm)] font-medium">
          Shared content
        </label>
      ) : captureType === 'voice' || captureType === 'image' || captureType === 'file' ? (
        <label htmlFor="capture-attachment" className="text-[length:var(--text-sm)] font-medium">
          Attachment
        </label>
      ) : (
        <label htmlFor="capture-content" className="sr-only">
          What is on your mind?
        </label>
      )}

      {contentField()}

      {captureType === 'shared' ? (
        <div className="flex flex-col gap-1">
          <label htmlFor="capture-source" className="text-[length:var(--text-sm)] font-medium">
            Shared from (optional)
          </label>
          <input
            id="capture-source"
            value={source}
            onChange={(event) => onSourceChange(event.target.value)}
            placeholder="e.g. team channel"
            className={fieldClass}
          />
        </div>
      ) : null}
    </div>
  )
}
