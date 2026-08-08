import { Link } from '@tanstack/react-router'
import { STATUS_LABELS } from './status-labels.ts'
import type { HierarchyProgress } from '@trekie/api/src/domain/goals-areas.ts'
import type { ProjectHierarchyView } from './hierarchy-types.ts'

export function ProgressSummary({ progress }: { progress: HierarchyProgress }) {
  return (
    <p className="text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
      {progress.summary}
    </p>
  )
}

export function ProjectEvidenceList({
  projects,
  empty = 'No linked Project evidence yet.',
}: {
  projects: readonly ProjectHierarchyView[]
  empty?: string
}) {
  if (projects.length === 0) {
    return <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{empty}</p>
  }

  return (
    <ul aria-label="Linked Projects" className="flex flex-col gap-2">
      {projects.map((project) => (
        <li key={project.id}>
          <Link
            to="/projects/$projectId"
            params={{ projectId: project.id }}
            className="block rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[var(--color-border-strong)]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{project.name}</span>
              <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                {STATUS_LABELS[project.status] ?? project.status}
              </span>
            </div>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              {project.desiredResult}
            </p>
            <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              {project.hasArtifact ? 'Artifact recorded.' : 'No Artifact recorded yet.'}
              {project.hasValidNextAction ? ' A valid Next Action is ready.' : ''}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
