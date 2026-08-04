export type TaskDisposition = 'moved' | 'cancelled' | 'follow_on'

export type CompletionTask = Readonly<{
  id: string
  action: string
  status: string
}>

export type CompletionArtifact = Readonly<{
  title: string
  type: string
  description: string
  version: string
  link: string
  file: string
  lessons: string
}>

export function isTaskDisposition(value: string): value is TaskDisposition {
  return value === 'moved' || value === 'cancelled' || value === 'follow_on'
}

export function ArtifactSection({
  enabled,
  artifact,
  fieldClass,
  onEnabledChange,
  onFieldChange,
}: {
  enabled: boolean
  artifact: CompletionArtifact
  fieldClass: string
  onEnabledChange: (enabled: boolean) => void
  onFieldChange: (key: keyof CompletionArtifact, value: string) => void
}) {
  return (
    <fieldset className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <legend className="px-1 text-[length:var(--text-sm)] font-medium">Artifact</legend>
      <label className="flex min-h-[44px] items-center gap-2 text-[length:var(--text-sm)]">
        <input type="checkbox" checked={enabled} onChange={(event) => onEnabledChange(event.target.checked)} />
        This Project produced an Artifact
      </label>
      {enabled ? (
        <div className="mt-3 flex flex-col gap-3">
          <input aria-label="Artifact title" value={artifact.title} onChange={(event) => onFieldChange('title', event.target.value)} placeholder="Artifact title" className={fieldClass} />
          <input aria-label="Artifact type" value={artifact.type} onChange={(event) => onFieldChange('type', event.target.value)} placeholder="Artifact type" className={fieldClass} />
          <textarea aria-label="Artifact description" value={artifact.description} onChange={(event) => onFieldChange('description', event.target.value)} rows={2} placeholder="Describe the Artifact" className={fieldClass} />
          <div className="grid gap-3 md:grid-cols-2">
            <input aria-label="Artifact version" value={artifact.version} onChange={(event) => onFieldChange('version', event.target.value)} placeholder="Version (optional)" className={fieldClass} />
            <input aria-label="Artifact link" value={artifact.link} onChange={(event) => onFieldChange('link', event.target.value)} placeholder="Link (optional)" className={fieldClass} />
          </div>
          <input aria-label="Artifact file" value={artifact.file} onChange={(event) => onFieldChange('file', event.target.value)} placeholder="File reference (optional)" className={fieldClass} />
        </div>
      ) : null}
    </fieldset>
  )
}

export function RemainingWorkSection({
  tasks,
  dispositions,
  followOnWork,
  fieldClass,
  onDispositionChange,
  onFollowOnWorkChange,
}: {
  tasks: readonly CompletionTask[]
  dispositions: Readonly<Record<string, TaskDisposition | ''>>
  followOnWork: Readonly<Record<string, string>>
  fieldClass: string
  onDispositionChange: (taskId: string, value: TaskDisposition | '') => void
  onFollowOnWorkChange: (taskId: string, value: string) => void
}) {
  if (tasks.length === 0) {
    return <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">There is no unfinished Task work to disposition.</p>
  }

  return (
    <fieldset>
      <legend className="text-[length:var(--text-sm)] font-medium">Remaining work</legend>
      <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Choose one disposition for every unfinished Task.</p>
      <div className="mt-3 flex flex-col gap-3">
        {tasks.map((task) => {
          const disposition = dispositions[task.id] ?? ''
          const needsFollowOn = disposition === 'moved' || disposition === 'follow_on'
          return (
            <div key={task.id} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[length:var(--text-sm)]">{task.action}</p>
              <select
                aria-label={`Disposition for ${task.action}`}
                value={disposition}
                onChange={(event) => onDispositionChange(task.id, isTaskDisposition(event.target.value) ? event.target.value : '')}
                className={`${fieldClass} mt-2`}
              >
                <option value="">Choose what happens next</option>
                <option value="moved">Move to other work</option>
                <option value="cancelled">Cancel Task</option>
                <option value="follow_on">Attach to follow-on work</option>
              </select>
              {needsFollowOn ? (
                <input
                  aria-label={`Follow-on work for ${task.action}`}
                  value={followOnWork[task.id] ?? ''}
                  onChange={(event) => onFollowOnWorkChange(task.id, event.target.value)}
                  placeholder="Describe the follow-on work"
                  className={`${fieldClass} mt-2`}
                />
              ) : null}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
