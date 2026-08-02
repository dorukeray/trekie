import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { requireUser } from '../server/auth.ts'
import { listInboxCaptures } from '../server/captures.ts'
import { AppShell } from '../components/app-shell.tsx'
import { PromoteToProjectDialog } from '../components/promote-to-project-dialog.tsx'

/** Provenance labels; M05 §4.20 shows source alongside time. */
const SOURCE_LABELS: Record<string, string> = {
  web_capture_dialog: 'Captured here',
}

export const Route = createFileRoute('/inbox')({
  loader: async () => {
    const user = await requireUser()

    return { user, captures: await listInboxCaptures() }
  },
  component: InboxPage,
  pendingComponent: InboxPending,
})

/** M09 §7.2: existing items stay readable while the list loads. */
function InboxPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading your Inbox…
      </p>
    </div>
  )
}

function InboxPage() {
  const { user, captures } = Route.useLoaderData()
  const [promoting, setPromoting] = useState<{ id: string; content: string } | null>(null)

  return (
    <AppShell email={user.email} inboxCount={captures.length}>
      <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
        Inbox
      </h1>

      {captures.length === 0 ? (
        // M09 §7.2: the Inbox empty state explains Capture and opens it.
        <p className="mt-4 max-w-[640px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          Anything you capture lands here, exactly as you wrote it, until you
          decide what it becomes. Nothing is required of you now.
        </p>
      ) : (
        <>
          {/* INBOX-06: no shame, urgency, or failure language about volume. */}
          <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            Oldest first. Your original wording is kept as written.
          </p>

          <ul
            aria-label="Captured thoughts"
            className="mt-6 flex flex-col gap-3"
          >
            {captures.map((capture) => (
              <li
                key={capture.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <p className="text-[length:var(--text-base)] leading-[var(--leading-reading)] whitespace-pre-wrap">
                  {capture.content}
                </p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    <time dateTime={capture.receivedAt}>
                      {new Date(capture.receivedAt).toLocaleString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                    {' · '}
                    {SOURCE_LABELS[capture.source] ?? capture.source}
                  </p>
                  {/* M04 §3.2: one destination action per item for now. */}
                  <button
                    type="button"
                    onClick={() =>
                      setPromoting({ id: capture.id, content: capture.content })
                    }
                    className="min-h-[44px] shrink-0 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
                  >
                    Turn into Project
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {promoting ? (
        <PromoteToProjectDialog
          capture={promoting}
          onClose={() => setPromoting(null)}
        />
      ) : null}
    </AppShell>
  )
}
