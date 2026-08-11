if (import.meta.env.DEV) {
  void import('react-grab')
  void import('react-scan')
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createTRPCClient, httpBatchLink } from '@trpc/client'
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query'
import { RouterProvider } from '@tanstack/react-router'
import type { AppRouter } from '@trekie/api/src/index.ts'

import { getRouter } from './router.tsx'
import './styles.css'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The loaders always ask for fresh data (fetchQuery), so retries would
      // only delay surfacing a real failure — the previous server functions
      // failed fast too.
      retry: false,
    },
  },
})

export const trpcClient = createTRPCClient<AppRouter>({
  links: [httpBatchLink({ url: '/trpc' })],
})

export const trpc = createTRPCOptionsProxy<AppRouter>({
  client: trpcClient,
  queryClient,
})

const router = getRouter()

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
