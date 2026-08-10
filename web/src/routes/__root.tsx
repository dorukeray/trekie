import { Outlet, createRootRoute, redirect } from '@tanstack/react-router'
import { queryClient, trpc } from '../main.tsx'

// SPA root: the html shell (head, stylesheet, #app, module script) lives in
// index.html, so this route only renders the application tree.
export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    const isAuthRoute = location.pathname === '/signin' || location.pathname === '/signup'
    const isOnboardingRoute = location.pathname === '/onboarding'
    const isIndexRoute = location.pathname === '/'
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )

    if (!user) {
      if (isAuthRoute || isOnboardingRoute || isIndexRoute) return
      throw redirect({ to: '/signin' })
    }

    const onboarding = await queryClient.fetchQuery(
      trpc.onboarding.getState.queryOptions(),
    )
    const commercial = await queryClient.fetchQuery(
      trpc.commercial.getEntitlement.queryOptions(),
    )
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
