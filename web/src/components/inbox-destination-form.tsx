/**
 * The editable payload form for one Inbox destination (Ticket 13).
 *
 * Every destination's fields are filled from the capture content or the
 * suggestion payload and stay editable until the user confirms (M07 §6.3).
 * The client keeps its own copy of the destination vocabulary and defaults —
 * it never imports API internals, only the AppRouter type.
 */

export const INBOX_DESTINATIONS = [
  'task',
  'note',
  'idea',
  'question',
  'source',
  'decision',
  'project',
] as const
export type InboxDestination = (typeof INBOX_DESTINATIONS)[number]

export const DESTINATION_LABELS: Record<InboxDestination, string> = {
  task: 'Task',
  note: 'Note',
  idea: 'Idea',
  question: 'Question',
  source: 'Source',
  decision: 'Decision',
  project: 'Project',
}

export function defaultPayload(
  destination: InboxDestination,
  content: string,
): Record<string, string> {
  switch (destination) {
    case 'task':
      return { action: content, definitionOfDone: '', projectId: '' }
    case 'note':
    case 'idea':
      return { title: '', content }
    case 'question':
      return { text: content, whyItMatters: '', projectId: '' }
    case 'source':
      return { reference: content }
    case 'decision':
      return { statement: content, context: '', rationale: '', projectId: '' }
    case 'project':
      return { name: '', purpose: '', desiredResult: content, definitionOfDone: '' }
  }
}

const fieldClass =
  'w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-[length:var(--text-base)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]'

function Field({
  id,
  label,
  value,
  placeholder,
  textarea = false,
  onChange,
}: {
  id: string
  label: string
  value: string
  placeholder?: string
  textarea?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[length:var(--text-sm)] font-medium">
        {label}
      </label>
      {textarea ? (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={2}
          placeholder={placeholder}
          className={fieldClass}
        />
      ) : (
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={fieldClass}
        />
      )}
    </div>
  )
}

export type ProjectOption = { id: string; name: string }

function ProjectField({
  id,
  value,
  projects,
  onChange,
}: {
  id: string
  value: string
  projects: Array<ProjectOption>
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[length:var(--text-sm)] font-medium">
        Project
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
      >
        <option value="">Choose a Project…</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </div>
  )
}

export function DestinationForm({
  destination,
  payload,
  projects,
  idPrefix,
  onChange,
}: {
  destination: InboxDestination
  payload: Record<string, string>
  projects: Array<ProjectOption>
  idPrefix: string
  onChange: (payload: Record<string, string>) => void
}) {
  const set = (field: string) => (value: string) =>
    onChange({ ...payload, [field]: value })

  switch (destination) {
    case 'task':
      return (
        <div className="flex flex-col gap-3">
          <Field
            id={`${idPrefix}-task-action`}
            label="Action"
            value={payload.action ?? ''}
            onChange={set('action')}
          />
          <Field
            id={`${idPrefix}-task-done`}
            label="Definition of done"
            value={payload.definitionOfDone ?? ''}
            placeholder="What does done mean for this task?"
            textarea
            onChange={set('definitionOfDone')}
          />
          <ProjectField
            id={`${idPrefix}-task-project`}
            value={payload.projectId ?? ''}
            projects={projects}
            onChange={set('projectId')}
          />
        </div>
      )
    case 'note':
    case 'idea':
      return (
        <div className="flex flex-col gap-3">
          <Field
            id={`${idPrefix}-note-title`}
            label="Title (optional)"
            value={payload.title ?? ''}
            onChange={set('title')}
          />
          <Field
            id={`${idPrefix}-note-content`}
            label="Content"
            value={payload.content ?? ''}
            textarea
            onChange={set('content')}
          />
        </div>
      )
    case 'question':
      return (
        <div className="flex flex-col gap-3">
          <Field
            id={`${idPrefix}-question-text`}
            label="Question"
            value={payload.text ?? ''}
            onChange={set('text')}
          />
          <Field
            id={`${idPrefix}-question-why`}
            label="Why it matters"
            value={payload.whyItMatters ?? ''}
            placeholder="What the answer would change."
            textarea
            onChange={set('whyItMatters')}
          />
          <ProjectField
            id={`${idPrefix}-question-project`}
            value={payload.projectId ?? ''}
            projects={projects}
            onChange={set('projectId')}
          />
        </div>
      )
    case 'source':
      return (
        <Field
          id={`${idPrefix}-source-reference`}
          label="Source reference"
          value={payload.reference ?? ''}
          placeholder="URL, citation, or locator."
          onChange={set('reference')}
        />
      )
    case 'decision':
      return (
        <div className="flex flex-col gap-3">
          <Field
            id={`${idPrefix}-decision-statement`}
            label="Decision"
            value={payload.statement ?? ''}
            onChange={set('statement')}
          />
          <Field
            id={`${idPrefix}-decision-context`}
            label="Context"
            value={payload.context ?? ''}
            placeholder="The situation being decided."
            textarea
            onChange={set('context')}
          />
          <Field
            id={`${idPrefix}-decision-rationale`}
            label="Rationale"
            value={payload.rationale ?? ''}
            placeholder="Why this way rather than the alternatives."
            textarea
            onChange={set('rationale')}
          />
          <ProjectField
            id={`${idPrefix}-decision-project`}
            value={payload.projectId ?? ''}
            projects={projects}
            onChange={set('projectId')}
          />
        </div>
      )
    case 'project':
      return (
        <div className="flex flex-col gap-3">
          <Field
            id={`${idPrefix}-project-name`}
            label="Name"
            value={payload.name ?? ''}
            placeholder="Derived from the desired result if left empty."
            onChange={set('name')}
          />
          <Field
            id={`${idPrefix}-project-purpose`}
            label="Why it matters"
            value={payload.purpose ?? ''}
            textarea
            onChange={set('purpose')}
          />
          <Field
            id={`${idPrefix}-project-result`}
            label="Desired result"
            value={payload.desiredResult ?? ''}
            textarea
            onChange={set('desiredResult')}
          />
          <Field
            id={`${idPrefix}-project-done`}
            label="Definition of done"
            value={payload.definitionOfDone ?? ''}
            textarea
            onChange={set('definitionOfDone')}
          />
        </div>
      )
  }
}
