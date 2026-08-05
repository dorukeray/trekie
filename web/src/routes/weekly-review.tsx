import { createFileRoute, redirect } from '@tanstack/react-router'
import { WeeklyReviewPage } from '../components/weekly-review.tsx'
import { queryClient, trpc } from '../main.tsx'

function currentWeekStart(): string {
  const date = new Date()
  const daysSinceMonday = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - daysSinceMonday)
  return date.toLocaleDateString('en-CA')
}

export const Route = createFileRoute('/weekly-review')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const weekStart = currentWeekStart()
    const [inboxCount, review] = await Promise.all([
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
      queryClient.fetchQuery(trpc.weeklyReview.getWeeklyReview.queryOptions({ weekStart })),
    ])
    return { user, inboxCount, review, weekStart }
  },
  component: WeeklyReviewRoute,
  pendingComponent: WeeklyReviewPending,
})

function WeeklyReviewPending() {
  return <div className="px-6 py-8 md:px-12" aria-busy="true"><p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading Weekly Review…</p></div>
}

function WeeklyReviewRoute() {
  const { user, inboxCount, review, weekStart } = Route.useLoaderData()
  return <WeeklyReviewPage review={review} userEmail={user.email} inboxCount={inboxCount} weekStart={weekStart} />
}
