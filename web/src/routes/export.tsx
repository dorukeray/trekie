import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AppShell } from '../components/app-shell.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

export const Route = createFileRoute('/export')({
  loader: async () => {
    const [user, exportData] = await Promise.all([
      queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions()),
      queryClient.fetchQuery(trpc.commercial.exportCommercialData.queryOptions()),
    ])
    if (!user) throw new Error('Sign-in required')
    return { user, exportData }
  },
  component: ExportPage,
})

function ExportPage() {
  const { user, exportData } = Route.useLoaderData()
  const [downloaded, setDownloaded] = useState(false)

  async function download() {
    const data = await trpcClient.commercial.exportCommercialData.query()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'trekie-export.json'
    link.click()
    URL.revokeObjectURL(url)
    setDownloaded(true)
  }

  return (
    <AppShell email={user.email} inboxCount={0}>
      <main aria-labelledby="export-title" className="max-w-[720px] space-y-8">
        <header>
          <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Data and privacy</p>
          <h1 id="export-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Export retained data</h1>
          <p className="mt-2 text-[var(--color-text-secondary)]">This export is generated from your owner-scoped records and does not change or delete anything.</p>
        </header>
        <section className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <h2 className="text-[length:var(--text-xl)] font-semibold">Included in Trekie JSON v1</h2>
          <ul className="list-disc space-y-1 pl-5 text-[var(--color-text-secondary)]">{exportData.includedObjectTypes.map((type) => <li key={type}>{type}</li>)}</ul>
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">The export contains {exportData.checkoutAttempts.length} checkout attempt{exportData.checkoutAttempts.length === 1 ? '' : 's'} and the current entitlement state.</p>
          <button type="button" onClick={() => void download()} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Download Trekie JSON</button>
          {downloaded ? <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Export downloaded. Nothing in your workspace was changed.</p> : null}
        </section>
      </main>
    </AppShell>
  )
}
