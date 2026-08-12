export function LiveAnnouncer({
  message,
  testId = 'live-announcer',
}: {
  readonly message: string
  readonly testId?: string
}) {
  return (
    <p
      data-testid={testId}
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </p>
  )
}
