import { useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { getCurrentUser, signUp } from '../server/auth.ts'
import { AuthForm } from '../components/auth-form.tsx'

export const Route = createFileRoute('/signup')({
  beforeLoad: async () => {
    if (await getCurrentUser()) throw redirect({ to: '/today' })
  },
  component: SignUpPage,
})

function SignUpPage() {
  const [error, setError] = useState<string | null>(null)
  // useServerFn is required for the handler's thrown redirect to become real
  // navigation; calling the server function directly returns the redirect as a
  // plain value and nothing happens.
  const submit = useServerFn(signUp)

  return (
    <AuthForm
      title="Create your private workspace"
      description="Your work stays private to you by default."
      submitLabel="Create workspace"
      error={error}
      onSubmit={async (email, password) => {
        setError(null)
        const result = await submit({ data: { email, password } })
        // A successful sign-up navigates away; only failures return here.
        if (result && !result.ok) setError(result.message)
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
