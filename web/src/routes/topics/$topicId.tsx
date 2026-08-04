import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { SOURCE_INTEGRITY_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc } from '../../main.tsx'

type TopicMatch = {
  readonly itemId: string
  readonly title: string
  readonly explanation: string
  readonly integrityLabels: readonly string[]
  readonly sourceReferences: readonly string[]
}

type TopicBundle = {
  readonly topicId: string
  readonly name: string
  readonly summary: string | null
  readonly currentQuestions: readonly TopicMatch[]
  readonly importantNotes: readonly TopicMatch[]
  readonly sources: readonly string[]
  readonly claims: readonly {
    readonly noteId: string
    readonly noteTitle: string
    readonly text: string
  }[]
  readonly relatedProjects: readonly TopicMatch[]
  readonly drafts: readonly TopicMatch[]
}

export const Route = createFileRoute('/topics/$topicId')({
  loader: async ({ params }) => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [topic, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.knowledge.getTopic.queryOptions(params.topicId)),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, topic: topic as TopicBundle, inboxCount }
  },
  component: TopicPage,
  pendingComponent: TopicPending,
})

function TopicPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading the Topic…
      </p>
    </div>
  )
}

function TopicPage() {
  const { user, topic, inboxCount } = Route.useLoaderData()

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <nav aria-label="Breadcrumb" className="text-[length:var(--text-sm)]">
        <Link to="/notes" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
          Notes
        </Link>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[var(--color-text-muted)]">{topic.name}</span>
      </nav>

      <h1 className="mt-4 text-[length:var(--text-xl)] font-semibold tracking-tight">
        {topic.name}
      </h1>
      {topic.summary ? (
        <p className="mt-2 max-w-[720px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          {topic.summary}
        </p>
      ) : null}
      <p className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Topic only. It appears on Today only through a separate Task or active Project.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <MatchSection title="Current Questions" matches={topic.currentQuestions} />
        <MatchSection title="Important Notes" matches={topic.importantNotes} showIntegrity />
        <TextSection title="Sources" values={topic.sources} />
        <ClaimsSection claims={topic.claims} />
        <MatchSection title="Related Projects" matches={topic.relatedProjects} />
        <MatchSection title="Drafts" matches={topic.drafts} showIntegrity />
      </div>
    </AppShell>
  )
}

function MatchSection({
  title,
  matches,
  showIntegrity = false,
}: {
  title: string
  matches: readonly TopicMatch[]
  showIntegrity?: boolean
}) {
  return (
    <section aria-label={title}>
      <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
        {title}
      </h2>
      {matches.length === 0 ? (
        <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          No strong matches.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {matches.map((match) => (
            <li key={`${title}-${match.itemId}`} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[length:var(--text-sm)] font-medium">{match.title}</p>
              <p className="mt-1 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                {match.explanation}
              </p>
              {showIntegrity ? (
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  Integrity:{' '}
                  {match.integrityLabels.length > 0
                    ? match.integrityLabels.map((label) => SOURCE_INTEGRITY_LABELS[label] ?? label).join(', ')
                    : 'Unclassified'}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function TextSection({
  title,
  values,
}: {
  title: string
  values: readonly string[]
}) {
  return (
    <section aria-label={title}>
      <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
        {title}
      </h2>
      {values.length === 0 ? (
        <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          No strong matches.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {values.map((value) => (
            <li key={value} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[length:var(--text-sm)]">
              {value}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ClaimsSection({
  claims,
}: {
  claims: TopicBundle['claims']
}) {
  return (
    <section aria-label="Claims">
      <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
        Claims
      </h2>
      {claims.length === 0 ? (
        <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          No strong matches.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {claims.map((claim) => (
            <li key={`${claim.noteId}-${claim.text}`} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[length:var(--text-sm)]">{claim.text}</p>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                User claim · {claim.noteTitle}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
