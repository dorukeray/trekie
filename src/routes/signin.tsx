import { useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { getCurrentUser, signIn } from '../server/auth.ts'
import { AuthForm } from '../components/auth-form.tsx'

export const Route = createFileRoute('/signin')({
  beforeLoad: async () => {
    if (await getCurrentUser()) throw redirect({ to: '/today' })
  },
  component: SignInPage,
})

function SignInPage() {
  const [error, setError] = useState<string | null>(null)
  const submit = useServerFn(signIn)

  return (
    <AuthForm
      title="Sign in to Trekie"
      description="Pick up where you left off."
      submitLabel="Sign in"
      error={error}
      onSubmit={async (email, password) => {
        setError(null)
        const result = await submit({ data: { email, password } })
        if (result && !result.ok) setError(result.message)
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
