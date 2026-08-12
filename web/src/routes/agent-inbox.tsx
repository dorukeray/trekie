import { useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '../components/app-shell.tsx'
import { AgentInbox } from '../components/agent-inbox.tsx'
import type { AgentCenter } from '../components/agent-mcp.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

export const Route = createFileRoute('/agent-inbox')({
  loader: async () => {
    const [user, inboxCount, center] = await Promise.all([
      queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions()),
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
      queryClient.fetchQuery(trpc.agentMcp.getCenter.queryOptions()),
    ])
    if (!user) throw redirect({ to: '/signin' })
    return { user, inboxCount, center: center as AgentCenter }
  },
  component: AgentInboxPage,
})

function AgentInboxPage() {
  const { user, inboxCount, center: initialCenter } = Route.useLoaderData()
  const [center, setCenter] = useState(initialCenter)
  const [message, setMessage] = useState<string | null>(null)

  async function refresh() {
    setCenter(await trpcClient.agentMcp.getCenter.query())
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <header className="mb-6 max-w-[760px]">
        <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">
          Governed work
        </p>
        <h1 className="mt-2 text-[length:var(--text-3xl)] font-semibold tracking-tight">
          Agent Inbox
        </h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">
          Review the immutable report and Trekie’s private interpretation before
          accepting any proposal. The submitting agent receives no private context.
        </p>
        {message ? (
          <p role="status" aria-live="polite" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {message}
          </p>
        ) : null}
      </header>
      <AgentInbox center={center} onRefresh={refresh} onMessage={setMessage} />
    </AppShell>
  )
}
