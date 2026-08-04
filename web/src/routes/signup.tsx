import { useState } from 'react'
import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { AuthForm } from '../components/auth-form.tsx'
import { authClient, authErrorMessage } from '../lib/auth-client.ts'
import { queryClient, trpc } from '../main.tsx'

export const Route = createFileRoute('/signup')({
  beforeLoad: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (user) throw redirect({ to: '/today' })
  },
  component: SignUpPage,
})

function SignUpPage() {
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  return (
    <AuthForm
      title="Create your private workspace"
      description="Your work stays private to you by default."
      submitLabel="Create workspace"
      error={error}
      onSubmit={async (email, password) => {
        setError(null)
        const { error: authError } = await authClient.signUp.email({
          email,
          password,
          // The current client contract is { email, password }; Better Auth
          // requires a name, so it is derived from the email local part.
          name: email.split('@')[0] ?? email,
        })
        if (authError) {
          setError(authErrorMessage(authError))
          return
        }
        // A successful sign-up navigates away; only failures return here.
        // The e2e seam waits for /today after signing up.
        await navigate({ to: '/today' })
      }}
      footer={
        <>
          Already have a workspace?{' '}
          <Link to="/signin" className="underline">
            Sign in
          </Link>
        </>
      }
    />
  )
}
