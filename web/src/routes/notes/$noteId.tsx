import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { NoteEditor } from '../../components/note-editor.tsx'
import { queryClient, trpc } from '../../main.tsx'
import { getCachedContinuityUser, getCachedNoteDraft } from '../../lib/offline-continuity.ts'

export const Route = createFileRoute('/notes/$noteId')({
  loader: async ({ params }) => {
    const user = await queryClient
      .fetchQuery(trpc.auth.getCurrentUser.queryOptions())
      .catch(() => getCachedContinuityUser())
    if (!user) throw redirect({ to: '/signin' })
    const [note, inboxCount] = await Promise.all([
      queryClient
        .fetchQuery(trpc.notes.getNote.queryOptions(params.noteId))
        .catch(() => getCachedNoteDraft(params.noteId)),
      queryClient
        .fetchQuery(trpc.captures.countInboxCaptures.queryOptions())
        .catch(() => 0),
    ])
    if (!note) throw new Error('That Note is not available on this device.')
    return { user, note, inboxCount }
  },
  component: NotePage,
  pendingComponent: NotePending,
})

function NotePending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading the Note…</p>
    </div>
  )
}

function NotePage() {
  const { user, note, inboxCount } = Route.useLoaderData()
  const navigate = useNavigate()

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <nav aria-label="Breadcrumb" className="text-[length:var(--text-sm)]">
        <Link to="/notes" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Notes</Link>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[var(--color-text-muted)]">{note.title ?? 'Untitled Note'}</span>
      </nav>
      <h1 className="mt-4 text-[length:var(--text-xl)] font-semibold tracking-tight">{note.title ?? 'Untitled Note'}</h1>
      <p className="mt-2 max-w-[720px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        Continue writing. Integrity labels and source records stay visible as this thought develops.
      </p>
      <div className="mt-8">
        <NoteEditor
          initial={note}
          onSaved={(noteId) => void navigate({ to: '/notes/$noteId', params: { noteId }, replace: true })}
        />
      </div>
    </AppShell>
  )
}
