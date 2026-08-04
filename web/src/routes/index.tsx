import { createFileRoute, redirect } from '@tanstack/react-router'
import { getCurrentUser } from '../server/auth.ts'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    throw redirect({ to: user ? '/today' : '/signup' })
  },
})
