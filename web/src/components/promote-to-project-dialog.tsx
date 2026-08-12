import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { trpcClient } from '../main.tsx'

/**
 * Creation statuses are part of the API's project domain; the client keeps
 * its own copy of the constant list so it never imports API internals (the
 * API package exports only its AppRouter type).
 */
const CREATION_STATUSES = ['planned', 'active', 'waiting', 'blocked', 'paused'] as const
type CreationStatus = (typeof CREATION_STATUSES)[number]

const STATUS_LABELS: Record<CreationStatus, string> = {
  planned: 'Planned — will start later',
  active: 'Active — working on it now',
  blocked: 'Blocked — stuck on something',
  waiting: 'Waiting — depends on something',
  paused: 'Paused — deliberately stopped',
}

/**
 * Capture → Project promotion (M04 §3.2, M05 §4.13).
 *
 * Only the missing boundary information is requested: purpose, desired
 * result, definition of done, and — before activation — a first next action.
 * The original Capture is shown verbatim and never edited.
 */
export function PromoteToProjectDialog({
  capture,
  onClose,
}: {
  capture: { id: string; content: string }
  onClose: () => void
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [purpose, setPurpose] = useState('')
  const [desiredResult, setDesiredResult] = useState(capture.content)
  const [definitionOfDone, setDefinitionOfDone] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [status, setStatus] = useState<CreationStatus>('planned')
  const [statusReason, setStatusReason] = useState('')
  const [hasUnresolved, setHasUnresolved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const resultRef = useRef<HTMLTextAreaElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    resultRef.current?.focus()
  }, [])

  // Escape closes; Tab is trapped (A11Y-01), matching the Capture dialog.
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

  // Derive the name as the user types the result; still editable (M05 §4.13).
  const derivedName = useMemo(
    () =>
      desiredResult.trim().replace(/\s+/g, ' ').slice(0, 120) ||
      'Untitled project',
    [desiredResult],
  )
  const effectiveName = name.trim() || derivedName

  const activeBlocked = status === 'active' && (nextAction.trim().length === 0 || hasUnresolved)
  const createDisabled = saving || activeBlocked

  async function create() {
    if (createDisabled) return
    setSaving(true)
    setError(null)

    try {
      const result = await trpcClient.projects.createProjectFromCapture.mutate({
        captureId: capture.id,
        name: effectiveName,
        purpose,
        desiredResult,
        definitionOfDone,
        nextAction,
        requestedStatus: status,
        hasUnresolved,
        statusReason,
      })

      await router.invalidate()
      onClose()
      await navigate({ to: '/projects/$projectId', params: { projectId: result.projectId } })
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setError(error.message)
        return
      }
      setError(
        'Could not create the project. Nothing was changed — try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  const fieldClass =
    'w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-[length:var(--text-base)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]'

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/30 px-0 pt-0 sm:items-start sm:px-4 sm:pt-[8vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="promote-title"
        className="h-[100dvh] w-full max-w-none overflow-y-auto rounded-none border-0 bg-[var(--color-elevated)] p-4 shadow-xl sm:h-auto sm:max-h-[84vh] sm:max-w-[640px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-6"
      >
        <h2
          id="promote-title"
          className="mb-1 text-[length:var(--text-lg)] font-semibold"
        >
          Turn into Project
        </h2>
        <p className="mb-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Only the missing boundary information is needed. Your original
          capture is kept exactly as written.
        </p>

        <div className="mb-5 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Original capture
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
            {capture.content}
          </p>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void create()
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="project-name" className="text-[length:var(--text-sm)] font-medium">
              Name
            </label>
            <input
              id="project-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={derivedName}
              className={fieldClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="project-result" className="text-[length:var(--text-sm)] font-medium">
              Desired result
            </label>
            <textarea
              id="project-result"
              ref={resultRef}
              value={desiredResult}
              onChange={(event) => setDesiredResult(event.target.value)}
              rows={2}
              className={fieldClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="project-purpose" className="text-[length:var(--text-sm)] font-medium">
              Why it matters
            </label>
            <textarea
              id="project-purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              rows={2}
              placeholder="The reason this result is worth finishing."
              className={fieldClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="project-done" className="text-[length:var(--text-sm)] font-medium">
              Definition of done
            </label>
            <textarea
              id="project-done"
              value={definitionOfDone}
              onChange={(event) => setDefinitionOfDone(event.target.value)}
              rows={2}
              placeholder="What does done mean for this project?"
              className={fieldClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="project-next-action" className="text-[length:var(--text-sm)] font-medium">
              First next action
            </label>
            <input
              id="project-next-action"
              value={nextAction}
              onChange={(event) => setNextAction(event.target.value)}
              placeholder="The concrete thing you would do first."
              className={fieldClass}
            />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-[length:var(--text-sm)] font-medium">
              Status
            </legend>
            {CREATION_STATUSES.map((value) => (
              <label
                key={value}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]"
              >
                <input
                  type="radio"
                  name="project-status"
                  value={value}
                  checked={status === value}
                  onChange={() => setStatus(value)}
                  className="accent-[var(--color-accent)]"
                />
                {STATUS_LABELS[value]}
              </label>
            ))}
          </fieldset>

          {status === 'blocked' ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="project-status-reason" className="text-[length:var(--text-sm)] font-medium">
                What is blocking it?
              </label>
              <input
                id="project-status-reason"
                value={statusReason}
                onChange={(event) => setStatusReason(event.target.value)}
                placeholder="e.g. Needs clarification — the next step is undefined."
                className={fieldClass}
              />
            </div>
          ) : null}

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]">
            <input
              type="checkbox"
              checked={hasUnresolved}
              onChange={(event) => setHasUnresolved(event.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            Something is unresolved — missing information, a dependency, or an
            uncertainty I cannot clear right now.
          </label>

          {activeBlocked ? (
            <p
              id="promote-status-guard"
              role="alert"
              className="text-[length:var(--text-sm)] text-[var(--color-critical)]"
            >
              An Active project needs a valid, unblocked next action. Choose
              Planned, Blocked, Waiting, or Paused instead.
            </p>
          ) : error ? (
            <p id="promote-error" role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createDisabled}
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
            >
              {saving ? 'Creating…' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
