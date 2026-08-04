import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { SOURCE_INTEGRITY_LABELS } from '../../components/status-labels.ts'
import { queryClient, trpc } from '../../main.tsx'

export const Route = createFileRoute('/notes/')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [notes, inboxCount] = await Promise.all([
      queryClient.fetchQuery(trpc.notes.listNotes.queryOptions()),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
    ])
    return { user, notes, inboxCount }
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
  const { user, notes, inboxCount } = Route.useLoaderData()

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
