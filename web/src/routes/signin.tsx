import { useState } from 'react'
import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { AuthForm } from '../components/auth-form.tsx'
import { authClient, authErrorMessage } from '../lib/auth-client.ts'
import { queryClient, trpc } from '../main.tsx'

export const Route = createFileRoute('/signin')({
  beforeLoad: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (user) throw redirect({ to: '/today' })
  },
  component: SignInPage,
})

function SignInPage() {
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  return (
    <AuthForm
      title="Sign in to Trekie"
      description="Pick up where you left off."
      submitLabel="Sign in"
      error={error}
      onSubmit={async (email, password) => {
        setError(null)
        const { error: authError } = await authClient.signIn.email({
          email,
          password,
        })
        if (authError) {
          setError(authErrorMessage(authError))
          return
        }
        const onboarding = await queryClient.fetchQuery(
          trpc.onboarding.getState.queryOptions(),
        )
        await navigate({
          to:
            onboarding.status === 'not_started' || onboarding.status === 'in_progress'
              ? '/onboarding'
              : '/today',
        })
      }}
      footer={
        <>
          No workspace yet?{' '}
          <Link to="/signup" className="underline">
            Create one
          </Link>
        </>
      }
    />
  )
}
