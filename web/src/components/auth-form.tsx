import { useState } from 'react'

/**
 * Shared credential form for sign-up and sign-in.
 *
 * M09 §7.1: an error states what failed and leaves one clear recovery action —
 * here the typed email survives so the user only re-enters what was wrong.
 */
export function AuthForm({
  title,
  description,
  submitLabel,
  error,
  onSubmit,
  footer,
}: {
  title: string
  description: string
  submitLabel: string
  error: string | null
  onSubmit: (email: string, password: string) => Promise<void>
  footer: React.ReactNode
}) {
  const [submitting, setSubmitting] = useState(false)
  const [transportError, setTransportError] = useState<string | null>(null)

  const message = error ?? transportError

  const field =
    'w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)] text-[var(--color-text-primary)]'

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-[420px]">
        <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
          {title}
        </h1>
        <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {description}
        </p>

        <form
          className="mt-8"
          // POST rather than the default GET: if this form is ever submitted
          // before React hydrates, the password must not end up in the URL,
          // browser history, or a referrer header.
          method="post"
          onSubmit={async (event) => {
            event.preventDefault()
            if (submitting) return

            // Values are read from the DOM, not React state, so a submission
            // that races hydration still carries what the user actually typed.
            const form = new FormData(event.currentTarget)
            const email = String(form.get('email') ?? '')
            const password = String(form.get('password') ?? '')

            setSubmitting(true)
            setTransportError(null)
            try {
              await onSubmit(email, password)
            } catch {
              setTransportError(
                'Could not reach Trekie. Check your connection and try again.',
              )
            } finally {
              setSubmitting(false)
            }
          }}
        >
          <label
            htmlFor="email"
            className="block text-[length:var(--text-sm)] font-medium"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={message ? true : undefined}
            className={`${field} mt-1.5`}
          />

          <label
            htmlFor="password"
            className="mt-5 block text-[length:var(--text-sm)] font-medium"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? 'auth-error' : undefined}
            className={`${field} mt-1.5`}
          />

          {message ? (
            <p
              id="auth-error"
              role="alert"
              className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]"
            >
              {message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 min-h-[44px] w-full rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            {submitting ? 'Working…' : submitLabel}
          </button>
        </form>

        <p className="mt-6 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {footer}
        </p>
      </div>
    </div>
  )
}
