import { useEffect, useRef, useState } from 'react'
import { TRPCClientError } from '@trpc/client'
import { queryClient, trpcClient } from '../main.tsx'
import {
  ArtifactSection,
  RemainingWorkSection,
  isTaskDisposition,
} from './project-completion-sections.tsx'
import type {
  CompletionArtifact,
  CompletionTask,
  TaskDisposition,
} from './project-completion-sections.tsx'

export function ProjectCompletionDialog({
  projectId,
  tasks,
  projectReview,
  onClose,
  onCompleted,
}: {
  projectId: string
  tasks: readonly CompletionTask[]
  projectReview?: {
    reviewId: string
    reviewRevision: number
    projectRevision: number
  }
  onClose: () => void
  onCompleted: () => Promise<void>
}) {
  const [outcome, setOutcome] = useState<'completed' | 'abandoned'>('completed')
  const [definitionCheck, setDefinitionCheck] = useState<'yes' | 'partially'>('yes')
  const [result, setResult] = useState('')
  const [finalSummary, setFinalSummary] = useState('')
  const [lessons, setLessons] = useState('')
  const [artifactEnabled, setArtifactEnabled] = useState(false)
  const [artifact, setArtifact] = useState<CompletionArtifact>({
    title: '',
    type: '',
    description: '',
    version: '',
    link: '',
    file: '',
    lessons: '',
  })
  const [dispositions, setDispositions] = useState<Record<string, TaskDisposition | ''>>({})
  const [followOnWork, setFollowOnWork] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const resultRef = useRef<HTMLTextAreaElement>(null)
  const incompleteTasks = tasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'cancelled',
  )
  const fieldClass =
    'w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-[length:var(--text-base)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]'

  useEffect(() => {
    resultRef.current?.focus()
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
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

  function setArtifactField(key: keyof CompletionArtifact, value: string) {
    setArtifact((current) => ({ ...current, [key]: value }))
    setError(null)
  }

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)

    const taskDispositions = incompleteTasks.flatMap((task) => {
      const disposition = dispositions[task.id]
      if (!disposition || !isTaskDisposition(disposition)) return []
      return [
        {
          taskId: task.id,
          disposition,
          ...(followOnWork[task.id]
            ? { followOnWork: followOnWork[task.id] }
            : {}),
        },
      ]
    })
    const artifactPayload = artifactEnabled
      ? {
          title: artifact.title,
          type: artifact.type,
          ...(artifact.description ? { description: artifact.description } : {}),
          ...(artifact.version ? { version: artifact.version } : {}),
          ...(artifact.link ? { link: artifact.link } : {}),
          ...(artifact.file ? { file: artifact.file } : {}),
          ...(artifact.lessons ? { lessons: artifact.lessons } : {}),
        }
      : null

    try {
      await trpcClient.projects.completeProject.mutate({
        projectId,
        outcome,
        definitionCheck,
        result,
        finalSummary,
        lessons,
        artifact: artifactPayload,
        taskDispositions,
        ...(projectReview
          ? {
              projectReviewId: projectReview.reviewId,
              projectReviewRevision: projectReview.reviewRevision,
              expectedProjectRevision: projectReview.projectRevision,
            }
          : {}),
      })
      await queryClient.invalidateQueries({ queryKey: [['projects']] })
      await onCompleted()
    } catch (caught) {
      if (caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST') {
        setError(caught.message)
        resultRef.current?.focus()
      } else {
        setError('Could not save the completion record. Nothing was changed — retry.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/30 px-0 pt-0 sm:items-start sm:px-4 sm:pt-[6vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-completion-title"
        className="h-[100dvh] w-full max-w-none overflow-y-auto rounded-none border-0 bg-[var(--color-elevated)] p-4 shadow-xl sm:h-auto sm:max-h-[88vh] sm:max-w-[720px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-6"
      >
        <h2 id="project-completion-title" className="text-[length:var(--text-lg)] font-semibold">
          Complete Project
        </h2>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Leave a clear final record. Nothing unfinished disappears without a decision.
        </p>

        <form
          className="mt-5 flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          aria-busy={saving}
        >
          <fieldset>
            <legend className="text-[length:var(--text-sm)] font-medium">Definition of done</legend>
            <div className="mt-2 flex flex-wrap gap-3 text-[length:var(--text-sm)]">
              <label className="flex min-h-[44px] items-center gap-2">
                <input
                  type="radio"
                  name="definition-check"
                  value="yes"
                  checked={definitionCheck === 'yes'}
                  onChange={() => setDefinitionCheck('yes')}
                />
                Yes, done
              </label>
              <label className="flex min-h-[44px] items-center gap-2">
                <input
                  type="radio"
                  name="definition-check"
                  value="partially"
                  checked={definitionCheck === 'partially'}
                  onChange={() => setDefinitionCheck('partially')}
                />
                Partially, with the record below
              </label>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] text-[length:var(--text-sm)] text-[var(--color-text-secondary)] underline"
              >
                Not yet
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-[length:var(--text-sm)] font-medium">Project outcome</legend>
            <div className="mt-2 flex flex-wrap gap-3 text-[length:var(--text-sm)]">
              {(['completed', 'abandoned'] as const).map((value) => (
                <label key={value} className="flex min-h-[44px] items-center gap-2">
                  <input
                    type="radio"
                    name="project-outcome"
                    value={value}
                    checked={outcome === value}
                    onChange={() => setOutcome(value)}
                  />
                  {value === 'completed' ? 'Complete Project' : 'Abandon Project'}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1">
            <label htmlFor="completion-result" className="text-[length:var(--text-sm)] font-medium">Result</label>
            <textarea id="completion-result" ref={resultRef} value={result} onChange={(event) => setResult(event.target.value)} rows={2} className={fieldClass} placeholder="What did this Project produce?" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="completion-summary" className="text-[length:var(--text-sm)] font-medium">Final summary</label>
            <textarea id="completion-summary" value={finalSummary} onChange={(event) => setFinalSummary(event.target.value)} rows={3} className={fieldClass} placeholder="What should be clear when you return later?" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="completion-lessons" className="text-[length:var(--text-sm)] font-medium">Lessons</label>
            <textarea id="completion-lessons" value={lessons} onChange={(event) => setLessons(event.target.value)} rows={2} className={fieldClass} placeholder="What would you repeat or change next time?" />
          </div>

          <ArtifactSection
            enabled={artifactEnabled}
            artifact={artifact}
            fieldClass={fieldClass}
            onEnabledChange={setArtifactEnabled}
            onFieldChange={setArtifactField}
          />

          <RemainingWorkSection
            tasks={incompleteTasks}
            dispositions={dispositions}
            followOnWork={followOnWork}
            fieldClass={fieldClass}
            onDispositionChange={(taskId, value) => setDispositions((current) => ({ ...current, [taskId]: value }))}
            onFollowOnWorkChange={(taskId, value) => setFollowOnWork((current) => ({ ...current, [taskId]: value }))}
          />

          {error ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{error}</p> : null}
          <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <button type="button" onClick={onClose} className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60">
              {saving ? 'Saving…' : outcome === 'completed' ? 'Complete Project' : 'Abandon Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
