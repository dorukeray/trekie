import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { queryClient, trpc, trpcClient } from '../main.tsx'
import { SOURCE_INTEGRITY_LABELS } from './status-labels.ts'

type ContextualNote = {
  readonly itemId: string
  readonly title: string
  readonly explanation: string
  readonly matchedTerms: readonly string[]
  readonly integrityLabels: readonly string[]
  readonly sourceReferences: readonly string[]
}

export function ContextualNotes({
  projectId,
  intendedOutput,
}: {
  projectId: string
  intendedOutput?: string
}) {
  const suggestionsQuery = useQuery(
    trpc.knowledge.listProjectContextSuggestions.queryOptions({
      projectId,
      intendedOutput,
    }),
  )
  const suggestions = (suggestionsQuery.data ?? []) as readonly ContextualNote[]

  if (suggestions.length === 0) return null

  async function dismiss(suggestion: ContextualNote) {
    await trpcClient.knowledge.dismissContextSuggestion.mutate({
      projectId,
      noteId: suggestion.itemId,
      matchedTerms: [...suggestion.matchedTerms],
      reason: 'dismissed_from_context',
    })
    await queryClient.invalidateQueries({ queryKey: [['knowledge']] })
    await suggestionsQuery.refetch()
  }

  return (
    <section aria-label="Relevant Notes" className="mt-6">
      <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
        Relevant Notes
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {suggestions.map((suggestion) => (
          <li
            key={suggestion.itemId}
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Link
                  to="/notes/$noteId"
                  params={{ noteId: suggestion.itemId }}
                  className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)] text-[var(--color-text-primary)] underline decoration-[var(--color-border-strong)] underline-offset-2"
                >
                  {suggestion.title}
                </Link>
                <p className="mt-1 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                  Relevance: {suggestion.explanation}
                </p>
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  Integrity:{' '}
                  {suggestion.integrityLabels.length > 0
                    ? suggestion.integrityLabels
                        .map((label) => SOURCE_INTEGRITY_LABELS[label] ?? label)
                        .join(', ')
                    : 'Unclassified'}
                </p>
                {suggestion.sourceReferences.length > 0 ? (
                  <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    Sources: {suggestion.sourceReferences.join(', ')}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void dismiss(suggestion)}
                className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              >
                Dismiss
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
