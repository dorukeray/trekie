import { useState } from 'react'
import { trpcClient } from '../main.tsx'
import type { AreaView, GoalStatus } from './hierarchy-types.ts'

const fieldClass = 'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)] focus:border-[var(--color-accent)] focus:outline-none'
const textAreaClass = `${fieldClass} min-h-[88px] py-2`
const buttonClass = 'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50'
const secondaryButtonClass = 'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-canvas)]'

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error ? caught.message : fallback
}

function isGoalStatus(value: string): value is GoalStatus {
  return value === 'active' || value === 'paused' || value === 'achieved' || value === 'abandoned'
}

export function AreaForm({
  onSaved,
  onCancel,
}: {
  onSaved: () => Promise<void> | void
  onCancel: () => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await trpcClient.goalsAreas.createArea.mutate({ name, description })
      await onSaved()
    } catch (caught) {
      setError(errorMessage(caught, 'The Area could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      aria-label="Create Area"
    >
      <div className="grid gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Area name
          </span>
          <input
            id="area-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            className={fieldClass}
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Area description (optional)
          </span>
          <textarea
            id="area-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            className={textAreaClass}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={buttonClass}>
          {saving ? 'Saving Area…' : 'Create Area'}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function GoalForm({
  areas,
  onSaved,
  onCancel,
}: {
  areas: readonly AreaView[]
  onSaved: () => Promise<void> | void
  onCancel: () => void
}) {
  const [desiredResult, setDesiredResult] = useState('')
  const [reason, setReason] = useState('')
  const [timeHorizon, setTimeHorizon] = useState('')
  const [successCriteria, setSuccessCriteria] = useState('')
  const [status, setStatus] = useState<GoalStatus>('active')
  const [areaId, setAreaId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await trpcClient.goalsAreas.createGoal.mutate({
        desiredResult,
        reason,
        timeHorizon,
        successCriteria,
        status,
        areaId: areaId || null,
      })
      await onSaved()
    } catch (caught) {
      setError(errorMessage(caught, 'The Goal could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      aria-label="Create Goal"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1 md:col-span-2">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Desired result
          </span>
          <textarea
            id="goal-desired-result"
            value={desiredResult}
            onChange={(event) => setDesiredResult(event.target.value)}
            maxLength={2000}
            className={textAreaClass}
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Why it matters
          </span>
          <textarea
            id="goal-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={2000}
            className={textAreaClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Time horizon
          </span>
          <input
            id="goal-time-horizon"
            value={timeHorizon}
            onChange={(event) => setTimeHorizon(event.target.value)}
            maxLength={2000}
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1 md:col-span-2">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Success criteria
          </span>
          <textarea
            id="goal-success-criteria"
            value={successCriteria}
            onChange={(event) => setSuccessCriteria(event.target.value)}
            maxLength={2000}
            className={textAreaClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Goal status
          </span>
          <select
            id="goal-status"
            value={status}
            onChange={(event) => {
              if (isGoalStatus(event.target.value)) setStatus(event.target.value)
            }}
            className={fieldClass}
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="achieved">Achieved</option>
            <option value="abandoned">Abandoned</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Area
          </span>
          <select
            id="goal-area"
            value={areaId}
            onChange={(event) => setAreaId(event.target.value)}
            className={fieldClass}
          >
            <option value="">No Area</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={buttonClass}>
          {saving ? 'Saving Goal…' : 'Create Goal'}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  )
}
