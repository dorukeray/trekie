import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { TRPCClientError } from '@trpc/client'
import type { ProjectReviewContext } from '@trekie/api/src/trpc/project-review-data.ts'
import { queryClient, trpc, trpcClient } from '../main.tsx'

const TRIGGERS = [
  ['scope', 'Scope changed'],
  ['assumptions', 'Assumptions changed'],
  ['deadline', 'Deadline changed'],
  ['health', 'Health changed'],
  ['decision', 'A Decision changed'],
  ['next_action', 'Next action is unreliable'],
] as const

type Trigger = (typeof TRIGGERS)[number][0]
type Decision = 'continue' | 'pause' | 'end'

function isTrigger(value: string): value is Trigger {
  return TRIGGERS.some(([candidate]) => candidate === value)
}

function isDecision(value: string | null): value is Decision {
  return value === 'continue' || value === 'pause' || value === 'end'
}

type EndPending = {
  readonly reviewId: string
  readonly reviewRevision: number
  readonly projectRevision: number
}

type ProjectReviewDialogProps = {
  readonly projectId: string
  readonly projectRevision: number
  readonly onClose: () => void
  readonly onCompleted: () => Promise<void>
  readonly onEndPending: (pending: EndPending) => void
}

const fieldClass = 'w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-[length:var(--text-base)] text-[var(--color-text-primary)]'

export function ProjectReviewDialog({ projectId, projectRevision, onClose, onCompleted, onEndPending }: ProjectReviewDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const firstFieldRef = useRef<HTMLInputElement>(null)
  const [trigger, setTrigger] = useState<Trigger>('next_action')
  const [decision, setDecision] = useState<Decision>('continue')
  const [revisedResult, setRevisedResult] = useState('')
  const [centralBlocker, setCentralBlocker] = useState('')
  const [removedScope, setRemovedScope] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [restartCondition, setRestartCondition] = useState('')
  const [reviewDate, setReviewDate] = useState('')
  const [endOutcome, setEndOutcome] = useState<'completed' | 'abandoned'>('completed')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const contextQuery = useQuery(trpc.projectReview.getProjectReview.queryOptions(projectId))
  const review = contextQuery.data?.review ?? null

  useEffect(() => {
    if (!review) return
    setTrigger(isTrigger(review.trigger) ? review.trigger : 'next_action')
    setDecision(isDecision(review.decision) ? review.decision : 'continue')
    setRevisedResult(review.revisedResult)
    setCentralBlocker(review.centralBlocker)
    setRemovedScope(review.removedScope)
    setNextAction(review.nextAction || contextQuery.data?.project.nextAction || '')
    setRestartCondition(review.restartCondition)
    setReviewDate(review.reviewDate)
    if (review.endOutcome === 'completed' || review.endOutcome === 'abandoned') setEndOutcome(review.endOutcome)
  }, [review?.id, review?.revision, contextQuery.data?.project.nextAction])

  useEffect(() => {
    firstFieldRef.current?.focus()
  }, [review?.id])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), textarea, input, [tabindex]:not([tabindex="-1"])')
      if (!focusable || focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function start() {
    setSaving(true); setError(null)
    try {
      await trpcClient.projectReview.startProjectReview.mutate({ projectId, expectedProjectRevision: projectRevision, trigger })
      await queryClient.invalidateQueries({ queryKey: [['projectReview', 'getProjectReview']] })
    } catch (caught) {
      setError(caught instanceof TRPCClientError ? caught.message : 'Could not start the Project Review. Nothing was changed — retry.')
    } finally { setSaving(false) }
  }

  async function finalize() {
    if (!review || saving) return
    setSaving(true); setError(null)
    try {
      const result = await trpcClient.projectReview.finalizeProjectReview.mutate({
        reviewId: review.id,
        expectedReviewRevision: review.revision,
        expectedProjectRevision: review.projectRevision,
        decision,
        revisedResult,
        centralBlocker,
        removedScope,
        nextAction,
        restartCondition,
        reviewDate,
        endOutcome: decision === 'end' ? endOutcome : '',
      })
      if (result.kind === 'end_pending') {
        onEndPending(result)
      } else {
        await onCompleted()
      }
    } catch (caught) {
      setError(caught instanceof TRPCClientError ? caught.message : 'Could not finalize the Project Review. Nothing was changed — retry.')
    } finally { setSaving(false) }
  }

  const project = contextQuery.data?.project
  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/30 px-0 pt-0 sm:items-start sm:px-4 sm:pt-[5vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="project-review-title" className="h-[100dvh] w-full max-w-none overflow-y-auto rounded-none border-0 bg-[var(--color-elevated)] p-4 shadow-xl sm:h-auto sm:max-h-[90vh] sm:max-w-[760px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-6">
        <h2 id="project-review-title" className="text-[length:var(--text-lg)] font-semibold">Project Review</h2>
        <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Reassess the smallest valuable result before changing this Project’s course.</p>
        {project ? <ReviewContext project={project} questions={contextQuery.data?.questions ?? []} decisions={contextQuery.data?.decisions ?? []} dependencies={contextQuery.data?.dependencies ?? []} /> : null}
        {!review ? (
          <section className="mt-5" aria-label="Start Project Review">
            <fieldset>
              <legend className="text-[length:var(--text-sm)] font-medium">What became unreliable?</legend>
              <div className="mt-2 flex flex-col gap-1">
                {TRIGGERS.map(([value, label]) => <label key={value} className="flex min-h-[44px] items-center gap-2 text-[length:var(--text-sm)]"><input ref={value === trigger ? firstFieldRef : undefined} type="radio" name="project-review-trigger" checked={trigger === value} onChange={() => setTrigger(value)} />{label}</label>)}
              </div>
            </fieldset>
            <button type="button" onClick={() => void start()} disabled={saving || contextQuery.isPending} className="mt-4 min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]">{saving ? 'Starting…' : 'Start Review'}</button>
          </section>
        ) : (
          <form className="mt-5 flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void finalize() }} aria-busy={saving}>
            <fieldset><legend className="text-[length:var(--text-sm)] font-medium">Project decision</legend><div className="mt-2 flex flex-wrap gap-3 text-[length:var(--text-sm)]">{(['continue', 'pause', 'end'] as const).map((value) => <label key={value} className="flex min-h-[44px] items-center gap-2"><input type="radio" name="project-review-decision" checked={decision === value} onChange={() => setDecision(value)} />{value === 'continue' ? 'Continue Project' : value === 'pause' ? 'Pause Project' : 'End Project'}</label>)}</div></fieldset>
            <label className="flex flex-col gap-1 text-[length:var(--text-sm)]">Revised smallest valuable result<textarea value={revisedResult} onChange={(event) => setRevisedResult(event.target.value)} rows={2} className={fieldClass} /></label>
            <label className="flex flex-col gap-1 text-[length:var(--text-sm)]">Central blocker or changed assumption<textarea value={centralBlocker} onChange={(event) => setCentralBlocker(event.target.value)} rows={2} className={fieldClass} /></label>
            <label className="flex flex-col gap-1 text-[length:var(--text-sm)]">Removed scope<textarea value={removedScope} onChange={(event) => setRemovedScope(event.target.value)} rows={2} className={fieldClass} /></label>
            {decision === 'continue' ? <label className="flex flex-col gap-1 text-[length:var(--text-sm)]">Next action<input ref={firstFieldRef} value={nextAction} onChange={(event) => setNextAction(event.target.value)} className={fieldClass} /></label> : null}
            {decision === 'pause' ? <><label className="flex flex-col gap-1 text-[length:var(--text-sm)]">Restart condition<textarea value={restartCondition} onChange={(event) => setRestartCondition(event.target.value)} rows={2} className={fieldClass} /></label><label className="flex flex-col gap-1 text-[length:var(--text-sm)]">Review date<input type="date" value={reviewDate} onChange={(event) => setReviewDate(event.target.value)} className={fieldClass} /></label></> : null}
            {decision === 'end' ? <fieldset><legend className="text-[length:var(--text-sm)] font-medium">End outcome</legend><div className="mt-2 flex flex-wrap gap-3 text-[length:var(--text-sm)]">{(['completed', 'abandoned'] as const).map((value) => <label key={value} className="flex min-h-[44px] items-center gap-2"><input type="radio" name="project-review-end-outcome" checked={endOutcome === value} onChange={() => setEndOutcome(value)} />{value === 'completed' ? 'Completed' : 'Abandoned'}</label>)}</div><p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">The final record will ask for the result, lessons, and unfinished-work disposition.</p></fieldset> : null}
            {error ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{error}</p> : null}
            <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4"><button type="button" onClick={onClose} className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Cancel</button><button type="submit" disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]">{saving ? 'Saving…' : decision === 'end' ? 'Continue to End record' : decision === 'pause' ? 'Pause Project' : 'Continue Project'}</button></div>
          </form>
        )}
        {contextQuery.isError ? <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">Could not load the Project Review. Close and retry.</p> : null}
      </div>
    </div>
  )
}

function ReviewContext({ project, questions, decisions, dependencies }: { readonly project: ProjectReviewContext['project']; readonly questions: ProjectReviewContext['questions']; readonly decisions: ProjectReviewContext['decisions']; readonly dependencies: ProjectReviewContext['dependencies'] }) {
  return <section aria-label="Project Review context" className="mt-5 grid gap-3 md:grid-cols-2"><article className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4 md:col-span-2"><h3 className="text-[length:var(--text-sm)] font-semibold">Current definition of done</h3><p className="mt-1 text-[length:var(--text-sm)]">{project.definitionOfDone}</p><p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Progress: {project.progress.completedTaskCount} of {project.progress.taskCount} Tasks complete · {project.progress.lastProgress ?? 'No progress record yet.'}</p></article><ContextList title="Questions" empty="No Questions recorded." items={questions.map((item) => `${item.text} — ${item.status}`)} /><ContextList title="Decisions" empty="No Decisions recorded." items={decisions.map((item) => item.statement)} /><ContextList title="Dependencies" empty="No Dependencies recorded." items={dependencies.map((item) => `${item.whatIsRequired} — ${item.status}`)} /></section>
}

function ContextList({ title, empty, items }: { readonly title: string; readonly empty: string; readonly items: readonly string[] }) {
  return <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><h3 className="text-[length:var(--text-sm)] font-semibold">{title}</h3>{items.length > 0 ? <ul className="mt-2 flex flex-col gap-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{empty}</p>}</article>
}
