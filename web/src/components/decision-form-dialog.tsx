import { useEffect, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { queryClient, trpcClient } from '../main.tsx'

/**
 * Decision form (M05 §4.16, US-28). Records a durable Decision with statement,
 * context, rationale, and — when the user provides them — alternatives,
 * evidence, assumptions, consequences, and reversal conditions.
 *
 * Three modes:
 * - `record` — a brand-new Decision; with questionId it answers that Question
 *   while keeping both records (M06 §5.3).
 * - `correct` / `reverse` — the change is NEVER applied to the prior record:
 *   a new linked Decision is recorded and the prior moves to Superseded or
 *   Reversed (PROJECT-09).
 */

type DecisionFields = {
  statement: string
  context: string
  rationale: string
  alternatives?: string
  evidence?: string
  assumptions?: string
  consequences?: string
  reversalConditions?: string
}

export function DecisionFormDialog({
  projectId,
  questionId,
  priorDecisionId,
  relationship,
  onClose,
}: {
  projectId: string
  questionId?: string
  priorDecisionId?: string
  relationship?: 'supersedes' | 'reverses'
  onClose: () => void
}) {
  const router = useRouter()
  const [fields, setFields] = useState({
    statement: '',
    context: '',
    rationale: '',
    alternatives: '',
    evidence: '',
    assumptions: '',
    consequences: '',
    reversalConditions: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const statementRef = useRef<HTMLTextAreaElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  const title =
    relationship === 'reverses'
      ? 'Reverse decision'
      : relationship === 'supersedes'
        ? 'Correct decision'
        : 'Record Decision'

  useEffect(() => {
    statementRef.current?.focus()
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

  function setField(key: keyof typeof fields, value: string) {
    setFields((current) => ({ ...current, [key]: value }))
    if (error) setError(null)
  }

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)

    const payload: DecisionFields = {
      statement: fields.statement,
      context: fields.context,
      rationale: fields.rationale,
      alternatives: fields.alternatives || undefined,
      evidence: fields.evidence || undefined,
      assumptions: fields.assumptions || undefined,
      consequences: fields.consequences || undefined,
      reversalConditions: fields.reversalConditions || undefined,
    }

    try {
      if (priorDecisionId && relationship) {
        await trpcClient.questions.supersedeDecision.mutate({
          decisionId: priorDecisionId,
          relationship,
          ...payload,
        })
      } else {
        await trpcClient.questions.recordDecision.mutate({
          projectId,
          questionId: questionId || undefined,
          ...payload,
        })
      }

      // The tRPC proxy keys are [pathSegments, input]; the path prefix
      // invalidates every question/decision query for this Project.
      await queryClient.invalidateQueries({ queryKey: [['questions']] })
      await router.invalidate()
      onClose()
    } catch (caught) {
      if (
        caught instanceof TRPCClientError &&
        caught.data?.code === 'BAD_REQUEST'
      ) {
        setError(caught.message)
        statementRef.current?.focus()
        return
      }
      // M09 §7.1: state what failed, what was preserved, and the recovery
      // action. The typed fields stay in place so Retry is real.
      setError('Could not save that Decision. Your text is still here — retry.')
    } finally {
      setSaving(false)
    }
  }

  const inputs: Array<{
    key: keyof typeof fields
    label: string
    required: boolean
    hint: string
  }> = [
    { key: 'statement', label: 'Decision', required: true, hint: 'What did you decide?' },
    { key: 'context', label: 'Context', required: true, hint: 'The situation being decided.' },
    { key: 'rationale', label: 'Rationale', required: true, hint: 'Why this way rather than the alternatives?' },
    { key: 'alternatives', label: 'Alternatives', required: false, hint: 'What else was considered?' },
    { key: 'evidence', label: 'Evidence', required: false, hint: 'What supports this?' },
    { key: 'assumptions', label: 'Assumptions', required: false, hint: 'What must stay true for this to hold?' },
    { key: 'consequences', label: 'Consequences', required: false, hint: 'What changes because of this?' },
    { key: 'reversalConditions', label: 'Reversal conditions', required: false, hint: 'When would you revisit it?' },
  ]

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
        aria-labelledby="decision-title"
        className="h-[100dvh] w-full max-w-none overflow-y-auto rounded-none border-0 bg-[var(--color-elevated)] p-4 shadow-xl sm:h-auto sm:max-h-[86vh] sm:max-w-[640px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-6"
      >
        <h2
          id="decision-title"
          className="mb-1 text-[length:var(--text-lg)] font-semibold"
        >
          {title}
        </h2>
        {priorDecisionId ? (
          <p className="mb-3 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            The prior Decision stays unchanged; this is recorded as a new linked
            record.
          </p>
        ) : (
          <p className="mb-3 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            Decisions are durable: changing one later records a new linked
            Decision instead of rewriting this one.
          </p>
        )}

        <div
          className="flex flex-col gap-3"
          aria-busy={saving}
        >
          {inputs.map((input) => (
            <div key={input.key}>
              <label
                htmlFor={`decision-${input.key}`}
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                {input.label}
                {input.required ? (
                  <span className="text-[var(--color-critical)]"> *</span>
                ) : null}
              </label>
              <textarea
                id={`decision-${input.key}`}
                ref={input.key === 'statement' ? statementRef : null}
                value={fields[input.key]}
                onChange={(event) => setField(input.key, event.target.value)}
                rows={input.key === 'statement' ? 2 : 2}
                placeholder={input.hint}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-sm)] leading-[var(--leading-reading)]"
              />
            </div>
          ))}
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]"
          >
            {error}
          </p>
        ) : null}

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
            {saving ? 'Saving…' : 'Record Decision'}
          </button>
        </div>
      </div>
    </div>
  )
}
