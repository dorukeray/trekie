import { useEffect, useState } from 'react'
import { trpcClient } from '../main.tsx'
import type { AreaView, GoalView } from './hierarchy-types.ts'

const fieldClass = 'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)] focus:border-[var(--color-accent)] focus:outline-none'
const buttonClass = 'inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50'

export function ProjectHierarchyPanel({
  projectId,
  expectedProjectRevision,
  currentGoalId,
  currentAreaId,
  goals,
  areas,
  onSaved,
}: {
  projectId: string
  expectedProjectRevision: number
  currentGoalId: string | null
  currentAreaId: string | null
  goals: readonly GoalView[]
  areas: readonly AreaView[]
  onSaved: () => Promise<void> | void
}) {
  const [goalId, setGoalId] = useState(currentGoalId ?? '')
  const [areaId, setAreaId] = useState(currentAreaId ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setGoalId(currentGoalId ?? '')
    setAreaId(currentAreaId ?? '')
  }, [currentAreaId, currentGoalId, expectedProjectRevision])

  const selectedGoal = goals.find((goal) => goal.id === goalId)
  const directArea = areas.find((area) => area.id === areaId)
  const inheritedAreaName = selectedGoal?.areaName ?? null

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await trpcClient.goalsAreas.setProjectHierarchy.mutate({
        projectId,
        goalId: goalId || null,
        areaId: areaId || null,
        expectedProjectRevision,
      })
      await onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Project links could not be saved. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-label="Goals and Areas"
      className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div>
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Goals and Areas
        </h2>
        <p className="mt-1 max-w-[720px] text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          These are explicit context links. They help inspect progress without changing this Project’s executable status or Next Action.
        </p>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Goal</span>
          <select
            aria-label="Goal"
            value={goalId}
            onChange={(event) => setGoalId(event.target.value)}
            className={fieldClass}
          >
            <option value="">No Goal</option>
            {goals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.desiredResult}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Direct Area</span>
          <select
            aria-label="Direct Area"
            value={areaId}
            onChange={(event) => setAreaId(event.target.value)}
            className={fieldClass}
          >
            <option value="">No direct Area</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 border-t border-[var(--color-border)] pt-4" role="status">
        {selectedGoal ? <p>Goal: {selectedGoal.desiredResult}</p> : <p>No Goal relation.</p>}
        {directArea ? (
          <p className="mt-1">Area: {directArea.name} (direct Project relation)</p>
        ) : inheritedAreaName ? (
          <p className="mt-1">Area: {inheritedAreaName} (inherited through Goal)</p>
        ) : (
          <p className="mt-1">No Area relation. This Project remains standalone work.</p>
        )}
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
      <button type="button" onClick={() => void save()} disabled={saving} className={`${buttonClass} mt-4`}>
        {saving ? 'Saving links…' : 'Save hierarchy links'}
      </button>
    </section>
  )
}
