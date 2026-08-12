import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { useQuery } from '@tanstack/react-query'
import { queryClient, trpc, trpcClient } from '../main.tsx'

type NotificationContext = Awaited<
  ReturnType<typeof trpcClient.notifications.getContext.query>
>
type NotificationView = NotificationContext['history'][number]

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function shortDate(value: string): string {
  return new Date(value).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function statusLabel(notification: NotificationView): string {
  return notification.status.charAt(0).toUpperCase() + notification.status.slice(1)
}

async function navigateToNotificationAction(
  navigate: ReturnType<typeof useNavigate>,
  href: string,
) {
  if (href === '/today?rebuild=1') {
    await navigate({ to: '/today', search: { rebuild: true } })
    return
  }
  if (href.startsWith('/settings')) {
    await navigate({ to: '/settings' })
    return
  }
  await navigate({ to: '/today' })
}

export function NotificationsCenter() {
  const [open, setOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const navigate = useNavigate()
  const query = useQuery({
    ...trpc.notifications.getContext.queryOptions(),
    refetchOnWindowFocus: false,
    staleTime: 0,
  })
  const context = query.data as NotificationContext | undefined
  const unreadCount = context?.unreadCount ?? 0

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusable = () =>
      Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])

    window.requestAnimationFrame(() => focusable()[0]?.focus())

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }
      if (event.key !== 'Tab') return

      const elements = focusable()
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (!first || !last) return

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.body.style.overflow = previousOverflow
      const trigger = triggerRef.current
      if (trigger?.isConnected) {
        window.requestAnimationFrame(() => trigger.focus())
      }
    }
  }, [open])

  async function act(notification: NotificationView) {
    setBusyId(notification.id)
    setError(null)
    try {
      const result = await trpcClient.notifications.act.mutate({
        notificationId: notification.id,
        expectedRevision: notification.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
      setOpen(false)
      await navigateToNotificationAction(navigate, result.actionHref)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'That notification could not be acted on. Reload and try again.',
      )
    } finally {
      setBusyId(null)
    }
  }

  async function dismiss(notification: NotificationView) {
    setBusyId(notification.id)
    setError(null)
    try {
      await trpcClient.notifications.dismiss.mutate({
        notificationId: notification.id,
        expectedRevision: notification.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'That notification could not be dismissed. Reload and try again.',
      )
    } finally {
      setBusyId(null)
    }
  }

  async function dismissBatch() {
    if (!context?.lowPriorityBatch) return
    const items = context.lowPriorityBatch.notificationIds.flatMap((id) => {
      const notification = context.history.find((candidate) => candidate.id === id)
      return notification ? [{ notificationId: id, expectedRevision: notification.revision }] : []
    })
    if (items.length === 0) return
    setBusyId(context.lowPriorityBatch.batchKey)
    setError(null)
    try {
      await trpcClient.notifications.dismissBatch.mutate({ items })
      await queryClient.invalidateQueries({ queryKey: [['notifications']] })
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'The reminder batch could not be dismissed. Reload and try again.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const buttonLabel = unreadCount > 0 ? `Notifications, ${unreadCount} need attention` : 'Notifications'

  return (
    <section aria-label="Notifications" className="mb-6">
      <button
        type="button"
        id="notification-trigger"
        ref={triggerRef}
        aria-expanded={open}
        aria-controls="notification-center-panel"
        onClick={() => {
          const nextOpen = !open
          setOpen(nextOpen)
          if (nextOpen) void query.refetch()
        }}
        className={open
          ? 'fixed right-4 top-4 z-50 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] md:static md:right-auto md:top-auto md:z-auto'
          : 'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]'}
      >
        {buttonLabel}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-40 bg-black/30 md:static md:inset-auto md:z-auto md:bg-transparent"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false)
          }}
        >
          <div
            ref={panelRef}
            id="notification-center-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notification-center-title"
            className="mx-auto h-[100dvh] w-full max-w-none overflow-y-auto bg-[var(--color-surface)] p-4 sm:p-5 md:relative md:z-50 md:mt-3 md:h-auto md:max-h-[calc(100vh-17rem)] md:rounded-[var(--radius-card)] md:border md:border-[var(--color-border)] md:overflow-visible"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="notification-center-title" className="text-[length:var(--text-lg)] font-semibold">Notifications</h2>
                <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                  Calendar, planning, and Agent Inbox changes stay reviewable here. Nothing is changed without your action.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
                >
                  Close notifications
                </button>
                <button
                  type="button"
                  onClick={() => void query.refetch()}
                  disabled={query.isFetching}
                  className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
                >
                  {query.isFetching ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
            </div>

          {query.isPending ? (
            <p className="mt-5 text-[length:var(--text-sm)] text-[var(--color-text-muted)]" aria-busy="true">
              Checking the current plan…
            </p>
          ) : query.isError ? (
            <p role="alert" className="mt-5 text-[length:var(--text-sm)] text-[var(--color-critical)]">
              Notifications could not be loaded. Your plan was not changed; try Refresh.
            </p>
          ) : context && context.notifications.length === 0 && !context.lowPriorityBatch ? (
            <p className="mt-5 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              No notifications need your attention right now.
            </p>
          ) : context ? (
            <div className="mt-5 flex flex-col gap-3">
              {context.notifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  busy={busyId === notification.id}
                  onAct={() => void act(notification)}
                  onDismiss={() => void dismiss(notification)}
                />
              ))}
              {context.lowPriorityBatch ? (
                <article className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-4">
                  <p className="text-[length:var(--text-sm)] font-medium">
                    {context.lowPriorityBatch.title} ({context.lowPriorityBatch.count})
                  </p>
                  <p className="mt-1 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                    {context.lowPriorityBatch.reason}
                  </p>
                  <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {context.lowPriorityBatch.delivery.note}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        void navigateToNotificationAction(
                          navigate,
                          context.lowPriorityBatch!.action.href,
                        )
                      }}
                      className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
                    >
                      {context.lowPriorityBatch.action.label}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === context.lowPriorityBatch.batchKey}
                      onClick={() => void dismissBatch()}
                      className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
                    >
                      {busyId === context.lowPriorityBatch.batchKey ? 'Dismissing…' : 'Dismiss batch'}
                    </button>
                  </div>
                </article>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">
              {error}
            </p>
          ) : null}

          {context && context.history.length > 0 ? (
            <details className="mt-6 border-t border-[var(--color-border)] pt-4">
              <summary className="min-h-[44px] cursor-pointer py-2 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)]">
                Recent notification history
              </summary>
              <ul className="mt-2 flex flex-col gap-3">
                {context.history.slice(0, 20).map((notification) => (
                  <li key={notification.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-3">
                    <p className="text-[length:var(--text-sm)] font-medium">
                      {notification.title} · {statusLabel(notification)}
                    </p>
                    <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                      Source: {notification.source.label} · Target: {notification.target.label}
                    </p>
                    <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                      Scheduled {shortDate(notification.delivery.scheduledFor)} · Expires {shortDate(notification.expiry.expiresAt)} · Dismissed {notification.dismissal.count} time{notification.dismissal.count === 1 ? '' : 's'}
                    </p>
                    <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                      {notification.events.length} audit event{notification.events.length === 1 ? '' : 's'} recorded
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function NotificationCard({
  notification,
  busy,
  onAct,
  onDismiss,
}: {
  notification: NotificationView
  busy: boolean
  onAct: () => void
  onDismiss: () => void
}) {
  return (
    <article className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-4">
      <p className="text-[length:var(--text-sm)] font-medium">{notification.title}</p>
      <p className="mt-1 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        {notification.reason}
      </p>
      <dl className="mt-3 grid gap-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)] sm:grid-cols-2">
        <div>
          <dt className="inline font-medium">Source: </dt>
          <dd className="inline">{notification.source.label}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Target: </dt>
          <dd className="inline">{notification.target.label}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Delivery: </dt>
          <dd className="inline">{notification.delivery.note}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Expires: </dt>
          <dd className="inline">{shortDate(notification.expiry.expiresAt)}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onAct}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          {busy ? 'Saving…' : notification.action.label}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDismiss}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
        >
          Dismiss
        </button>
      </div>
    </article>
  )
}
