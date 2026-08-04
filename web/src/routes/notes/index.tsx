import { useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { SOURCE_INTEGRITY_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc, trpcClient } from '../../main.tsx'

export const Route = createFileRoute('/notes/')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [notes, topics, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.notes.listNotes.queryOptions()),
      queryClient.fetchQuery(trpc.knowledge.listTopics.queryOptions()),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, notes, topics, inboxCount }
  },
  component: NotesPage,
  pendingComponent: NotesPending,
})

function NotesPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading your Notes…</p>
    </div>
  )
}

function NotesPage() {
  const { user, notes, topics, inboxCount } = Route.useLoaderData()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [topicName, setTopicName] = useState('')
  const [topicSummary, setTopicSummary] = useState('')
  const [searchResult, setSearchResult] = useState<{
    exactMatches: readonly SearchMatch[]
    semanticMatches: readonly SearchMatch[]
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function runSearch() {
    if (!query.trim()) return
    setBusy(true)
    setError(null)
    try {
      const result = await trpcClient.knowledge.search.query({ query: query.trim() })
      setSearchResult({
        exactMatches: result.exactMatches,
        semanticMatches: result.semanticMatches,
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Search failed.')
    } finally {
      setBusy(false)
    }
  }

  async function createTopic() {
    if (!topicName.trim()) return
    setBusy(true)
    setError(null)
    try {
      await trpcClient.knowledge.createTopic.mutate({
        name: topicName.trim(),
        summary: topicSummary.trim() || undefined,
      })
      setTopicName('')
      setTopicSummary('')
      await queryClient.invalidateQueries({ queryKey: [['knowledge']] })
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Topic was not created.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">Notes</h1>
          <p className="mt-2 max-w-[680px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
            Keep thinking close to the work. Start with content; title, classification, Topic, and Project can wait.
          </p>
        </div>
        <Link
          to="/notes/new"
          className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          New Note
        </Link>
      </div>

      <section aria-label="Knowledge search" className="mt-8">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Search
        </h2>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void runSearch()
          }}
          className="mt-3 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="knowledge-search" className="sr-only">
            Search Notes, Topics, Questions, and Projects
          </label>
          <input
            id="knowledge-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-[44px] flex-1 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)] focus:border-[var(--color-accent)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !query.trim()}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
          >
            Search
          </button>
        </form>

        {error ? (
          <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
            {error}
          </p>
        ) : null}

        {searchResult ? <SearchResults result={searchResult} /> : null}
      </section>

      <section aria-label="Active Topics" className="mt-8">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Active Topics
        </h2>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void createTopic()
          }}
          className="mt-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
        >
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <label className="flex flex-col gap-1">
              <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Topic name
              </span>
              <input
                value={topicName}
                onChange={(event) => setTopicName(event.target.value)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Summary (optional)
              </span>
              <input
                value={topicSummary}
                onChange={(event) => setTopicSummary(event.target.value)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)]"
              />
            </label>
            <button
              type="submit"
              disabled={busy || !topicName.trim()}
              className="self-end min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium disabled:opacity-50"
            >
              Create Topic
            </button>
          </div>
        </form>
        {topics.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2">
            {topics.map((topic) => (
              <li key={topic.id}>
                <Link
                  to="/topics/$topicId"
                  params={{ topicId: topic.id }}
                  className="block rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[var(--color-border-strong)]"
                >
                  <span className="text-[length:var(--text-sm)] font-medium">
                    {topic.name}
                  </span>
                  {topic.summary ? (
                    <span className="ml-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                      {topic.summary}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {notes.length === 0 ? (
        <section className="mt-8 rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8">
          <h2 className="text-[length:var(--text-lg)] font-medium">Start with one thought</h2>
          <p className="mt-2 max-w-[620px] text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
            Notes stay private until you deliberately connect them to a Project or convert them into work.
          </p>
          <Link to="/notes/new" className="mt-5 inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium">
            Begin writing
          </Link>
        </section>
      ) : (
        <section aria-label="Your Notes" className="mt-8">
          <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Continue thinking</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {notes.map((note) => (
              <li key={note.id}>
                <Link
                  to="/notes/$noteId"
                  params={{ noteId: note.id }}
                  className="block rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-border-strong)]"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-medium">{note.title ?? 'Untitled Note'}</h3>
                    <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{note.status}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                    {note.blocks.map((block) => block.text).join(' ').slice(0, 280)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {note.blocks.map((block) => block.integrity ? SOURCE_INTEGRITY_LABELS[block.integrity] ?? block.integrity : 'Unclassified').map((label, index) => (
                      <span key={`${note.id}-${index}`}>{label}</span>
                    ))}
                    {note.sourceRecords.length > 0 ? <span>{note.sourceRecords.length} source record{note.sourceRecords.length === 1 ? '' : 's'}</span> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppShell>
  )
}

type SearchMatch = {
  itemId: string
  itemType: string
  title: string
  label: string
  explanation: string
  integrityLabels: readonly string[]
}

function SearchResults({
  result,
}: {
  result: {
    exactMatches: readonly SearchMatch[]
    semanticMatches: readonly SearchMatch[]
  }
}) {
  return (
    <div className="mt-5 grid gap-5 md:grid-cols-2">
      <SearchSection title="Exact matches" matches={result.exactMatches} />
      <SearchSection title="Semantic matches" matches={result.semanticMatches} />
    </div>
  )
}

function SearchSection({
  title,
  matches,
}: {
  title: string
  matches: readonly SearchMatch[]
}) {
  return (
    <section aria-label={title}>
      <h3 className="text-[length:var(--text-xs)] font-semibold text-[var(--color-text-muted)]">
        {title}
      </h3>
      {matches.length === 0 ? (
        <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          No strong matches.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {matches.map((match) => (
            <li
              key={`${title}-${match.itemId}`}
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
            >
              <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                {match.label} · {match.itemType}
              </p>
              <p className="mt-1 text-[length:var(--text-sm)] font-medium">
                {match.title}
              </p>
              <p className="mt-1 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                {match.explanation}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
