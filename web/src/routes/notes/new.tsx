import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { AppShell } from '../../components/app-shell.tsx'
import { NoteEditor } from '../../components/note-editor.tsx'
import { queryClient, trpc } from '../../main.tsx'
import { getCachedContinuityUser } from '../../lib/offline-continuity.ts'

export const Route = createFileRoute('/notes/new')({
  loader: async () => {
    const user = await queryClient
      .fetchQuery(trpc.auth.getCurrentUser.queryOptions())
      .catch(() => getCachedContinuityUser())
    if (!user) throw redirect({ to: '/signin' })
    const inboxCount = await queryClient
      .fetchQuery(trpc.captures.countInboxCaptures.queryOptions())
      .catch(() => 0)
    return { user, inboxCount }
  },
  component: NewNotePage,
})

function NewNotePage() {
  const { user, inboxCount } = Route.useLoaderData()
  const navigate = useNavigate()

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <nav aria-label="Breadcrumb" className="text-[length:var(--text-sm)]">
        <a href="/notes" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Notes</a>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[var(--color-text-muted)]">New Note</span>
      </nav>
      <h1 className="mt-4 text-[length:var(--text-xl)] font-semibold tracking-tight">New Note</h1>
      <p className="mt-2 max-w-[720px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        Write first. You can add a title, source, or relationship when it helps.
      </p>
      <div className="mt-8">
        <NoteEditor onSaved={(noteId) => void navigate({ to: '/notes/$noteId', params: { noteId } })} />
      </div>
    </AppShell>
  )
}
