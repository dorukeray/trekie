import { Link, createFileRoute } from '@tanstack/react-router'
import { requireUser } from '../server/auth.ts'
import { countInboxCaptures } from '../server/captures.ts'
import { AppShell } from '../components/app-shell.tsx'

export const Route = createFileRoute('/today')({
  loader: async () => {
    const user = await requireUser()

    return {
      user,
      inboxCount: await countInboxCaptures(),
      today: new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    }
  },
  component: TodayPage,
  pendingComponent: TodayPending,
})

/**
 * M09 §7.1: loading preserves known content and shows progress in the affected
 * region rather than blanking the screen.
 */
function TodayPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading Today…
      </p>
    </div>
  )
}

function TodayPage() {
  const { user, inboxCount, today } = Route.useLoaderData()

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <h1 className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
        {today}
      </h1>

      {/*
        Today's empty state (M09 §7.1): explain the screen's purpose and offer
        exactly one real first action. Planning arrives in a later ticket, so
        this screen does not yet promise a plan it cannot build.
      */}
      <section className="mt-6 max-w-[640px]">
        <h2 className="text-[length:var(--text-2xl)] font-semibold tracking-tight">
          Nothing planned yet
        </h2>
        <p className="mt-4 text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          Today reduces everything you could do down to what actually matters
          now. It starts with what is on your mind — capture one thought and
          Trekie will hold it until you decide what it becomes.
        </p>

        {inboxCount > 0 ? (
          <p className="mt-6 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            You have{' '}
            <Link to="/inbox" className="underline">
              {inboxCount} unprocessed {inboxCount === 1 ? 'thought' : 'thoughts'}{' '}
              in your Inbox
            </Link>
            .
          </p>
        ) : null}

        {/* No location reference: the control is in the rail on desktop and the
            header on mobile, and the copy must be true in both. */}
        <p className="mt-6 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
          Use <strong className="font-medium">Capture</strong> to save your
          first thought, or press{' '}
          <kbd className="rounded border border-[var(--color-border-strong)] px-1.5 py-0.5 text-[length:var(--text-xs)]">
            Ctrl
          </kbd>{' '}
          +{' '}
          <kbd className="rounded border border-[var(--color-border-strong)] px-1.5 py-0.5 text-[length:var(--text-xs)]">
            C
          </kbd>
          .
        </p>
      </section>
    </AppShell>
  )
}
