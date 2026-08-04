import { createFileRoute, redirect } from '@tanstack/react-router'
import { queryClient, trpc } from '../main.tsx'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    throw redirect({ to: user ? '/today' : '/signup' })
  },
})
