import { useEffect, useId, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function MobileSheet({
  open,
  onClose,
  title,
  description,
  closeLabel = 'Close sheet',
  id,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  closeLabel?: string
  id?: string
  children: React.ReactNode
}) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusable = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [],
      )

    window.requestAnimationFrame(() => focusable()[0]?.focus())

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const elements = focusable()
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (!first || !last) return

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
  }, [open])

  if (!open) return null

  return (
    <div id={id} className="fixed inset-0 z-40 md:hidden">
      <button
        type="button"
        aria-label={`Close ${title.toLowerCase()}`}
        onClick={onClose}
        className="absolute inset-0 bg-black/30"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="trekie-mobile-sheet-panel relative z-10 flex h-[100dvh] w-full flex-col overflow-y-auto bg-[var(--color-surface)] px-4 pb-6 pt-4"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div>
            <h2 id={titleId} className="text-[length:var(--text-xl)] font-semibold tracking-tight">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] shrink-0 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
          >
            {closeLabel}
          </button>
        </header>
        <div className="min-h-0 flex-1 pt-4">{children}</div>
      </div>
    </div>
  )
}
