import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CaptureDialog } from './capture-dialog.tsx'
import { NotificationsCenter } from './notifications.tsx'
import { authClient } from '../lib/auth-client.ts'

/**
 * Shared application shell (M05 §4.1): a 232 px left rail with Capture as a
 * persistent control visually separate from navigation, and a content column
 * capped at 1,120 px.
 *
 * Review is a primary section; Inbox remains a reachable secondary work
 * surface until the shell's More disclosure is introduced.
 */
export function AppShell({
  email,
  inboxCount,
  hideNav = false,
  children,
}: {
  email: string
  inboxCount: number
  /** SHELL-05: Active Focus removes ordinary navigation. */
  hideNav?: boolean
  children: React.ReactNode
}) {
  const [captureOpen, setCaptureOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const navigate = useNavigate()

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

  async function endSession() {
    await authClient.signOut()
    await navigate({ to: '/signin' })
  }

  // A11Y-04: touch targets are at least 44x44 CSS px.
  const navLink =
    'flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]'

  const primaryNav = (
    <ul className="grid grid-cols-6 gap-1 md:block">
      <li>
        <Link to="/today" className={navLink} activeProps={{ 'aria-current': 'page' }}>
          Today
        </Link>
      </li>
      <li>
        <Link to="/projects" className={navLink} activeProps={{ 'aria-current': 'page' }}>
          Projects
        </Link>
      </li>
      <li>
        <Link to="/focus" className={navLink} activeProps={{ 'aria-current': 'page' }}>
          Focus
        </Link>
      </li>
      <li>
        <Link to="/notes" className={navLink} activeProps={{ 'aria-current': 'page' }}>
          Notes
        </Link>
      </li>
      <li>
        <Link to="/review" className={navLink} activeProps={{ 'aria-current': 'page' }}>
          Review
        </Link>
      </li>
      <li>
        {/** The count remains part of the accessible Inbox name, not decoration. */}
        <Link
          to="/inbox"
          className={navLink}
          activeProps={{ 'aria-current': 'page' }}
          aria-label={inboxCount > 0 ? `Inbox, ${inboxCount} unprocessed` : 'Inbox'}
        >
          Inbox
          {inboxCount > 0 ? (
            <span aria-hidden="true" className="ml-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              {inboxCount}
            </span>
          ) : null}
        </Link>
      </li>
    </ul>
  )

  const moreNav = (
    <details className="mt-2 px-1">
      <summary className="min-h-[44px] cursor-pointer py-3 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        More
      </summary>
      <Link
        to="/progress"
        className={navLink}
        activeProps={{ 'aria-current': 'page' }}
      >
        Progress
      </Link>
      <Link
        to="/goals"
        className={navLink}
        activeProps={{ 'aria-current': 'page' }}
      >
        Goals
      </Link>
      <Link
        to="/areas"
        className={navLink}
        activeProps={{ 'aria-current': 'page' }}
      >
        Areas
      </Link>
    </details>
  )

  return (
    <div className={hideNav ? 'flex min-h-screen flex-col' : 'flex min-h-screen flex-col pb-20 md:pb-0 xl:flex-row'}>
      <header className="hidden min-h-screen shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] xl:flex xl:w-[232px]">
        <div className="p-4">
          <span className="text-[length:var(--text-lg)] font-semibold tracking-tight">
            Trekie
          </span>

          <button
            type="button"
            onClick={() => setCaptureOpen(true)}
            className="mt-4 min-h-[44px] w-full rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
          >
            Capture
          </button>
        </div>

        {!hideNav ? <nav aria-label="Primary" className="px-4 pb-4">{primaryNav}{moreNav}</nav> : null}

        {/*
          RESP-01: nothing essential is desktop-only, so the account block stays
          reachable below 768 px rather than being hidden with the rail.
        */}
        <div className="mt-auto border-t border-[var(--color-border)] px-4 py-2 md:py-4">
          <p className="truncate text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            {email}
          </p>
          <Link
            to="/settings"
            className="flex min-h-[44px] items-center text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
          >
            Account and subscription
          </Link>
          <button
            type="button"
            onClick={() => void endSession()}
            className="flex min-h-[44px] items-center text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
          >
            Sign out
          </button>
        </div>
      </header>

      <header className={hideNav ? 'hidden' : 'border-b border-[var(--color-border)] bg-[var(--color-surface)] xl:hidden'}>
        <div className="flex items-center gap-3 p-4">
          <span className="text-[length:var(--text-lg)] font-semibold tracking-tight">Trekie</span>
          <button
            type="button"
            onClick={() => setCaptureOpen(true)}
            className="ml-auto hidden min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] md:inline-flex md:items-center"
          >
            Capture
          </button>
          <button
            type="button"
            aria-expanded={navOpen}
            aria-controls="compact-primary-navigation"
            onClick={() => setNavOpen((open) => !open)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
          >
            {navOpen ? 'Close menu' : 'Menu'}
          </button>
        </div>
        {navOpen ? (
          <div id="compact-primary-navigation" className="border-t border-[var(--color-border)] px-4 py-3">
            {!hideNav ? <nav aria-label="Primary">{primaryNav}{moreNav}</nav> : null}
            <div className="mt-3 border-t border-[var(--color-border)] pt-3">
              <p className="truncate text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{email}</p>
              <Link
                to="/settings"
                className="flex min-h-[44px] items-center text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
              >
                Account and subscription
              </Link>
              <button
                type="button"
                onClick={() => void endSession()}
                className="flex min-h-[44px] items-center text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main className="min-w-0 flex-1 px-6 py-8 md:px-12">
        <div className="mx-auto w-full max-w-[1120px]">
          {!hideNav ? <NotificationsCenter /> : null}
          {children}
        </div>
      </main>

      {!hideNav ? (
        <>
          <button
            type="button"
            onClick={() => setCaptureOpen(true)}
            className="fixed bottom-20 right-4 z-20 inline-flex min-h-[52px] items-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] md:hidden"
          >
            Capture
          </button>
          <nav aria-label="Mobile primary" className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 md:hidden">
            {primaryNav}
          </nav>
        </>
      ) : null}

      {captureOpen ? (
        <CaptureDialog onClose={() => setCaptureOpen(false)} />
      ) : null}
    </div>
  )
}
