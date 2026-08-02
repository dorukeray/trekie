import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { CaptureDialog } from './capture-dialog.tsx'
import { signOut } from '../server/auth.ts'

/**
 * Shared application shell (M05 §4.1): a 232 px left rail with Capture as a
 * persistent control visually separate from navigation, and a content column
 * capped at 1,120 px.
 *
 * Only the sections that exist today are listed. Later tickets add Projects,
 * Focus, Notes, and Review rather than this shell shipping dead links.
 */
export function AppShell({
  email,
  inboxCount,
  children,
}: {
  email: string
  inboxCount: number
  children: React.ReactNode
}) {
  const [captureOpen, setCaptureOpen] = useState(false)
  const endSession = useServerFn(signOut)

  // Global Capture shortcut, first-class per M05 §4.19.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'c' && (event.metaKey || event.ctrlKey)) {
        const target = event.target as HTMLElement | null
        const typing =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable
        if (typing) return

        event.preventDefault()
        setCaptureOpen(true)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  // A11Y-04: touch targets are at least 44x44 CSS px.
  const navLink =
    'flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]'

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <header className="shrink-0 border-b border-[var(--color-border)] bg-[var(--color-surface)] md:w-[232px] md:border-r md:border-b-0">
        <div className="flex items-center gap-3 p-4 md:block">
          <span className="text-[length:var(--text-lg)] font-semibold tracking-tight">
            Trekie
          </span>

          <button
            type="button"
            onClick={() => setCaptureOpen(true)}
            className="ml-auto min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] md:mt-4 md:ml-0 md:w-full"
          >
            Capture
          </button>
        </div>

        <nav aria-label="Primary" className="px-4 pb-4">
          <ul className="flex gap-1 md:block">
            <li>
              <Link to="/today" className={navLink} activeProps={{ 'aria-current': 'page' }}>
                Today
              </Link>
            </li>
            <li>
              <Link
                to="/projects"
                className={navLink}
                activeProps={{ 'aria-current': 'page' }}
              >
                Projects
              </Link>
            </li>
            <li>
              {/*
                The count is decorative here: an explicit label keeps the
                accessible name meaningful ("Inbox, 3 unprocessed") instead of
                the digits running into the word (A11Y-02).
              */}
              <Link
                to="/inbox"
                className={navLink}
                activeProps={{ 'aria-current': 'page' }}
                aria-label={
                  inboxCount > 0
                    ? `Inbox, ${inboxCount} unprocessed`
                    : 'Inbox'
                }
              >
                Inbox
                {inboxCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className="ml-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]"
                  >
                    {inboxCount}
                  </span>
                ) : null}
              </Link>
            </li>
          </ul>
        </nav>

        {/*
          RESP-01: nothing essential is desktop-only, so the account block stays
          reachable below 768 px rather than being hidden with the rail.
        */}
        <div className="mt-auto border-t border-[var(--color-border)] px-4 py-2 md:py-4">
          <p className="truncate text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            {email}
          </p>
          <button
            type="button"
            onClick={() => void endSession({})}
            className="flex min-h-[44px] items-center text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 px-6 py-8 md:px-12">
        <div className="mx-auto w-full max-w-[1120px]">{children}</div>
      </main>

      {captureOpen ? (
        <CaptureDialog onClose={() => setCaptureOpen(false)} />
      ) : null}
    </div>
  )
}
