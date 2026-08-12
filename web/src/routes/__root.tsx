import { Outlet, createRootRoute, redirect } from '@tanstack/react-router'
import { queryClient, trpc } from '../main.tsx'
import {
  cacheContinuityUser,
  getCachedContinuityUser,
} from '../lib/offline-continuity.ts'

// SPA root: the html shell (head, stylesheet, #app, module script) lives in
// index.html, so this route only renders the application tree.
export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    const isAuthRoute = location.pathname === '/signin' || location.pathname === '/signup'
    const isOnboardingRoute = location.pathname === '/onboarding'
    const isIndexRoute = location.pathname === '/'
    const cachedUser = getCachedContinuityUser()
    const user = await queryClient
      .fetchQuery(trpc.auth.getCurrentUser.queryOptions())
      .catch(() => cachedUser)

    if (!user) {
      if (isAuthRoute || isOnboardingRoute || isIndexRoute) return
      throw redirect({ to: '/signin' })
    }

    cacheContinuityUser(user)
    if (typeof navigator !== 'undefined' && !navigator.onLine && cachedUser) return

    const accountState = await Promise.all([
      queryClient.fetchQuery(trpc.onboarding.getState.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.getEntitlement.queryOptions()),
    ]).catch(() => null)
    if (!accountState) return
    const [onboarding, commercial] = accountState
    const setupRequired =
      onboarding.status === 'not_started' || onboarding.status === 'in_progress'

    if (isAuthRoute) {
      throw redirect({ to: setupRequired ? '/onboarding' : '/today' })
    }
    const isCommercialSurface =
      location.pathname === '/paywall' ||
      location.pathname === '/settings' ||
      location.pathname === '/export'
    if (commercial.access === 'read_only' && !isCommercialSurface) {
      throw redirect({
        href: `/paywall?returnTo=${encodeURIComponent(location.pathname)}`,
      })
    }
    if (setupRequired && !isOnboardingRoute) {
      throw redirect({ to: '/onboarding' })
    }
  },
  component: RootDocument,
})

function RootDocument() {
  return (
    <>
      <Outlet />
    </>
  )
}
