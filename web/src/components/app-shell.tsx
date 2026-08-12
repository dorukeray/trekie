import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CaptureDialog } from './capture-dialog.tsx'
import { MobileSheet } from './mobile-sheet.tsx'
import { NotificationsCenter } from './notifications.tsx'
import { ContinuityStatus } from './continuity-status.tsx'
import { authClient } from '../lib/auth-client.ts'
import { LiveAnnouncer } from './accessibility.tsx'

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
  announcement = '',
  children,
}: {
  email: string
  inboxCount: number
  /** SHELL-05: Active Focus removes ordinary navigation. */
  hideNav?: boolean
  /** A state change that needs to be conveyed without visual inference. */
  announcement?: string
  children: React.ReactNode
}) {
  const [captureOpen, setCaptureOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const captureOriginRef = useRef<HTMLElement | null>(null)
  const navigate = useNavigate()

  function openCapture(event?: React.SyntheticEvent<HTMLElement>) {
    captureOriginRef.current =
      event?.currentTarget instanceof HTMLElement
        ? event.currentTarget
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
    setCaptureOpen(true)
  }

  function closeCapture() {
    setCaptureOpen(false)
    const origin = captureOriginRef.current
    if (origin?.isConnected) {
      window.requestAnimationFrame(() => origin.focus())
    }
  }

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
        openCapture()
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

  const mobileNavLink =
    `${navLink} min-w-0 justify-center px-2 text-center text-[length:var(--text-xs)]`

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

  const mobilePrimaryNav = (
    <ul className="grid grid-cols-5 gap-1">
      <li>
        <Link to="/today" className={mobileNavLink} activeProps={{ 'aria-current': 'page' }}>
          Today
        </Link>
      </li>
      <li>
        <Link to="/projects" className={mobileNavLink} activeProps={{ 'aria-current': 'page' }}>
          Projects
        </Link>
      </li>
      <li>
        <Link to="/focus" className={mobileNavLink} activeProps={{ 'aria-current': 'page' }}>
          Focus
        </Link>
      </li>
      <li>
        <Link to="/notes" className={mobileNavLink} activeProps={{ 'aria-current': 'page' }}>
          Notes
        </Link>
      </li>
      <li>
        <Link to="/review" className={mobileNavLink} activeProps={{ 'aria-current': 'page' }}>
          Review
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
      <a href="#main-content" className="trekie-skip-link">
        Skip to main content
      </a>
      <header className="hidden min-h-screen shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] xl:flex xl:w-[232px]">
        <div className="p-4">
          <span className="text-[length:var(--text-lg)] font-semibold tracking-tight">
            Trekie
          </span>

          <button
            type="button"
            onClick={(event) => openCapture(event)}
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
            onClick={(event) => openCapture(event)}
            className="ml-auto hidden min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] md:inline-flex md:items-center"
          >
            Capture
          </button>
          <button
            type="button"
            aria-expanded={navOpen}
            aria-controls="mobile-navigation-sheet"
            onClick={() => setNavOpen((open) => !open)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
          >
            {navOpen ? 'Close menu' : 'Menu'}
          </button>
        </div>
      </header>

      {!hideNav ? (
        <MobileSheet
          id="mobile-navigation-sheet"
          open={navOpen}
          onClose={() => setNavOpen(false)}
          title="Navigation menu"
          closeLabel="Close menu"
        >
          <nav aria-label="Primary">{mobilePrimaryNav}</nav>
          <nav aria-label="Secondary" className="mt-6 border-t border-[var(--color-border)] pt-4">
            <ul className="flex flex-col gap-1">
              <li>
                <Link to="/inbox" className={navLink} onClick={() => setNavOpen(false)}>
                  Inbox{inboxCount > 0 ? ` (${inboxCount})` : ''}
                </Link>
              </li>
              <li>
                <Link to="/agent-inbox" className={navLink} onClick={() => setNavOpen(false)}>
                  Agent Inbox
                </Link>
              </li>
              <li>
                <Link to="/progress" className={navLink} onClick={() => setNavOpen(false)}>
                  Progress
                </Link>
              </li>
              <li>
                <Link to="/goals" className={navLink} onClick={() => setNavOpen(false)}>
                  Goals
                </Link>
              </li>
              <li>
                <Link to="/areas" className={navLink} onClick={() => setNavOpen(false)}>
                  Areas
                </Link>
              </li>
              <li>
                <Link to="/settings" className={navLink} onClick={() => setNavOpen(false)}>
                  Settings
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setNavOpen(false)
                    window.requestAnimationFrame(() => {
                      document.getElementById('notification-trigger')?.click()
                    })
                  }}
                  className={`${navLink} w-full text-left`}
                >
                  Notifications
                </button>
              </li>
            </ul>
            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              <p className="truncate text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{email}</p>
              <button
                type="button"
                onClick={() => void endSession()}
                className="flex min-h-[44px] items-center text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
              >
                Sign out
              </button>
            </div>
          </nav>
        </MobileSheet>
      ) : null}

      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-6 py-8 md:px-12">
        <div className="mx-auto w-full max-w-[1120px]">
          <LiveAnnouncer message={announcement} testId="continuity-announcer" />
          <ContinuityStatus />
          {!hideNav ? <NotificationsCenter /> : null}
          {children}
        </div>
      </main>

      {!hideNav ? (
        <>
          <button
            type="button"
            onClick={(event) => openCapture(event)}
            className="fixed bottom-20 right-4 z-20 inline-flex min-h-[52px] items-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] md:hidden"
          >
            Capture
          </button>
          <nav aria-label="Mobile primary" className="trekie-mobile-navigation fixed inset-x-0 bottom-0 z-10 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 md:hidden">
            {mobilePrimaryNav}
          </nav>
        </>
      ) : null}

      {captureOpen ? (
        <CaptureDialog onClose={closeCapture} />
      ) : null}
    </div>
  )
}
