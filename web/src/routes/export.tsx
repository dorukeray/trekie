import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AppShell } from '../components/app-shell.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

const RECOVERABLE_CONFIRMATION = 'MOVE TO RECENTLY DELETED' as const
const PERMANENT_CONFIRMATION = 'DELETE FOREVER' as const
const ACCOUNT_CONFIRMATION = 'DELETE MY ACCOUNT' as const
const ACCOUNT_NOW_CONFIRMATION = 'DELETE MY ACCOUNT NOW' as const

type ExportPlan = Awaited<ReturnType<typeof trpcClient.dataManagement.getExportPlan.query>>
type ExportJob = Awaited<ReturnType<typeof trpcClient.dataManagement.listExports.query>>[number]
type ContentTarget = Awaited<ReturnType<typeof trpcClient.dataManagement.listContentTargets.query>>[number]
type DeletedRequest = Awaited<ReturnType<typeof trpcClient.dataManagement.listRecentlyDeleted.query>>[number]
type ExportResult = Awaited<ReturnType<typeof trpcClient.dataManagement.startExport.mutate>>
type ExportPayload = ExportResult['payload']

export const Route = createFileRoute('/export')({
  loader: async () => {
    const [user, plan, exports, targets, recentlyDeleted, accountDeletion] = await Promise.all([
      queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions()),
      queryClient.fetchQuery(trpc.dataManagement.getExportPlan.queryOptions()),
      queryClient.fetchQuery(trpc.dataManagement.listExports.queryOptions()),
      queryClient.fetchQuery(trpc.dataManagement.listContentTargets.queryOptions()),
      queryClient.fetchQuery(trpc.dataManagement.listRecentlyDeleted.queryOptions()),
      queryClient.fetchQuery(trpc.dataManagement.getAccountDeletion.queryOptions()),
    ])
    if (!user) throw new Error('Sign-in required')
    return { user, plan, exports, targets, recentlyDeleted, accountDeletion }
  },
  component: ExportPage,
})

function formatDate(value: string | null): string {
  if (!value) return 'date unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function totalObjects(plan: ExportPlan): number {
  return Object.values(plan.objectCounts).reduce((sum, count) => sum + count, 0)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isExportPayload(value: unknown): value is ExportPayload {
  if (!isRecord(value) || value.format !== 'trekie-json-v1' || value.formatVersion !== 1 || typeof value.exportId !== 'string' || typeof value.exportedAt !== 'string') return false
  if (!isRecord(value.manifest) || value.manifest.format !== 'trekie-json-v1' || typeof value.manifest.formatLabel !== 'string' || !Array.isArray(value.manifest.includedObjectTypes) || !isRecord(value.manifest.objectCounts)) return false
  return isRecord(value.attribution) && typeof value.attribution.ownerId === 'string' && Array.isArray(value.attribution.sharedProjectIds) && isRecord(value.records)
}

function downloadSnapshot(payload: ExportPayload, exportId: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `trekie-export-${exportId}.json`
  link.click()
  URL.revokeObjectURL(url)
}

function ExportPage() {
  const { user, plan: initialPlan, exports: initialExports, targets: initialTargets, recentlyDeleted: initialDeleted, accountDeletion: initialAccount } = Route.useLoaderData()
  const navigate = useNavigate()
  const [plan, setPlan] = useState(initialPlan)
  const [exports, setExports] = useState(initialExports)
  const [targets, setTargets] = useState(initialTargets)
  const [recentlyDeleted, setRecentlyDeleted] = useState(initialDeleted)
  const [accountDeletion, setAccountDeletion] = useState(initialAccount)
  const [exportBusy, setExportBusy] = useState(false)
  const [exportMessage, setExportMessage] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [deletionMessage, setDeletionMessage] = useState<string | null>(null)
  const [deletionError, setDeletionError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ContentTarget | null>(null)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [permanentRequest, setPermanentRequest] = useState<DeletedRequest | null>(null)
  const [permanentConfirmation, setPermanentConfirmation] = useState('')
  const [accountDialog, setAccountDialog] = useState<'request' | 'now' | null>(null)
  const [accountConfirmation, setAccountConfirmation] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)

  async function refreshDeletionState(): Promise<void> {
    const [nextTargets, nextDeleted, nextAccount] = await Promise.all([
      trpcClient.dataManagement.listContentTargets.query(),
      trpcClient.dataManagement.listRecentlyDeleted.query(),
      trpcClient.dataManagement.getAccountDeletion.query(),
    ])
    setTargets(nextTargets)
    setRecentlyDeleted(nextDeleted)
    setAccountDeletion(nextAccount)
  }

  async function startExport(): Promise<void> {
    setExportBusy(true)
    setExportError(null)
    setExportMessage(null)
    try {
      const result = await trpcClient.dataManagement.startExport.mutate()
      setExports((current) => [result.job, ...current.filter((job) => job.id !== result.job.id)])
      setPlan(result.payload.manifest)
      downloadSnapshot(result.payload, result.job.id)
      setExportMessage(`Export complete. ${totalObjects(result.payload.manifest)} attributable records are ready as Trekie JSON v1.`)
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'The export could not be completed. Nothing changed; retry is available.')
    } finally {
      setExportBusy(false)
    }
  }

  async function retryExport(job: ExportJob): Promise<void> {
    setExportBusy(true)
    setExportError(null)
    setExportMessage(null)
    try {
      const result = await trpcClient.dataManagement.retryExport.mutate({ exportId: job.id })
      setExports((current) => [result.job, ...current.filter((item) => item.id !== result.job.id)])
      if (!isExportPayload(result.payload)) throw new Error('The export result was incomplete. Retry the export; your workspace was not changed.')
      downloadSnapshot(result.payload, result.job.id)
      setPlan(result.payload.manifest)
      setExportMessage(`Export complete. ${totalObjects(result.payload.manifest)} attributable records are ready as Trekie JSON v1.`)
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'The export retry failed. Nothing changed; try again.')
    } finally {
      setExportBusy(false)
    }
  }

  async function downloadExisting(job: ExportJob): Promise<void> {
    setExportBusy(true)
    setExportError(null)
    try {
      const result = await trpcClient.dataManagement.downloadExport.query({ exportId: job.id })
      if (!isExportPayload(result.payload)) throw new Error('That export result was incomplete. Retry the export; your workspace was not changed.')
      downloadSnapshot(result.payload, job.id)
      setExportMessage(`Export downloaded. The workspace was not changed.`)
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'That export is not ready. Retry the export.')
    } finally {
      setExportBusy(false)
    }
  }

  async function confirmRecoverableDelete(): Promise<void> {
    if (!deleteTarget || deleteConfirmation !== RECOVERABLE_CONFIRMATION) return
    setDeletionError(null)
    setDeletionMessage(null)
    try {
      const request = await trpcClient.dataManagement.deleteContent.mutate({
        contentType: deleteTarget.contentType,
        contentId: deleteTarget.id,
        confirmation: RECOVERABLE_CONFIRMATION,
      })
      await refreshDeletionState()
      setDeleteTarget(null)
      setDeleteConfirmation('')
      setDeletionMessage(`${request.targetLabel} moved to Recently deleted. It can be restored for 30 days.`)
    } catch (cause) {
      setDeletionError(cause instanceof Error ? cause.message : 'That content was not changed. Retry after reloading.')
    }
  }

  async function restore(request: DeletedRequest): Promise<void> {
    setDeletionError(null)
    setDeletionMessage(null)
    try {
      const restored = await trpcClient.dataManagement.restoreContent.mutate({ requestId: request.id })
      await refreshDeletionState()
      setDeletionMessage(`${restored.targetLabel ?? 'Content'} restored. Its provenance and history remain recorded.`)
    } catch (cause) {
      setDeletionError(cause instanceof Error ? cause.message : 'That content could not be restored. Reload and try again.')
    }
  }

  async function confirmPermanentDelete(): Promise<void> {
    if (!permanentRequest || permanentConfirmation !== PERMANENT_CONFIRMATION) return
    setDeletionError(null)
    setDeletionMessage(null)
    try {
      const deleted = await trpcClient.dataManagement.permanentlyDeleteContent.mutate({
        requestId: permanentRequest.id,
        confirmation: PERMANENT_CONFIRMATION,
      })
      await refreshDeletionState()
      setPermanentRequest(null)
      setPermanentConfirmation('')
      setDeletionMessage(`${deleted.targetLabel ?? 'Content'} was permanently deleted after explicit confirmation.`)
    } catch (cause) {
      setDeletionError(cause instanceof Error ? cause.message : 'Permanent deletion was not completed. Nothing else was changed.')
    }
  }

  async function requestAccountDeletion(): Promise<void> {
    if (accountConfirmation !== ACCOUNT_CONFIRMATION) return
    setAccountBusy(true)
    setDeletionError(null)
    setDeletionMessage(null)
    try {
      const request = await trpcClient.dataManagement.requestAccountDeletion.mutate({
        scope: 'account_and_private_content',
        confirmation: ACCOUNT_CONFIRMATION,
      })
      setAccountDeletion(request)
      setAccountDialog(null)
      setAccountConfirmation('')
      setDeletionMessage('Account deletion is scheduled. Private content is recoverable for 30 days; shared Project history is retained.')
      await refreshDeletionState()
    } catch (cause) {
      setDeletionError(cause instanceof Error ? cause.message : 'Account deletion was not scheduled. Nothing changed; retry is available.')
    } finally {
      setAccountBusy(false)
    }
  }

  async function cancelAccountDeletion(): Promise<void> {
    if (!accountDeletion) return
    setAccountBusy(true)
    setDeletionError(null)
    setDeletionMessage(null)
    try {
      const request = await trpcClient.dataManagement.cancelAccountDeletion.mutate({ requestId: accountDeletion.id })
      setAccountDeletion(request)
      setDeletionMessage('Account deletion cancelled. Private content was restored; shared Project history was never changed.')
      await refreshDeletionState()
    } catch (cause) {
      setDeletionError(cause instanceof Error ? cause.message : 'Account deletion could not be cancelled. Reload and try again.')
    } finally {
      setAccountBusy(false)
    }
  }

  async function executeAccountDeletion(): Promise<void> {
    if (!accountDeletion || accountConfirmation !== ACCOUNT_NOW_CONFIRMATION) return
    setAccountBusy(true)
    setDeletionError(null)
    setDeletionMessage(null)
    try {
      await trpcClient.dataManagement.executeAccountDeletion.mutate({
        requestId: accountDeletion.id,
        confirmation: ACCOUNT_NOW_CONFIRMATION,
      })
      await navigate({ to: '/signin' })
    } catch (cause) {
      setAccountBusy(false)
      setDeletionError(cause instanceof Error ? cause.message : 'Account deletion failed. The request remains retryable.')
    }
  }

  const latestExport = exports[0] ?? null
  const pendingDeleted = recentlyDeleted.filter((request) => request.status === 'pending')

  return (
    <AppShell email={user.email} inboxCount={0}>
      <main aria-labelledby="export-title" className="max-w-[800px] space-y-8">
        <header>
          <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Data and privacy</p>
          <h1 id="export-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Export or delete your Trekie data</h1>
          <p className="mt-2 max-w-[700px] text-[var(--color-text-secondary)]">Review the exact export scope before it starts. Private content stays yours; shared Project history keeps its owners, members, relationships, and provenance.</p>
        </header>

        <section aria-labelledby="export-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <div>
            <h2 id="export-heading" className="text-[length:var(--text-xl)] font-semibold">Export scope and format</h2>
            <p className="mt-2 text-[var(--color-text-secondary)]">This plan is generated for {user.email}. It never includes passwords, sessions, or provider tokens.</p>
          </div>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-3"><dt className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Format</dt><dd className="mt-1 font-medium">Trekie JSON v1</dd></div>
            <div className="rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-3"><dt className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Private scope</dt><dd className="mt-1 font-medium">Your owner records</dd></div>
            <div className="rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-3"><dt className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Shared scope</dt><dd className="mt-1 font-medium">{plan.scope.sharedProjectIds.length} Project{plan.scope.sharedProjectIds.length === 1 ? '' : 's'}</dd></div>
          </dl>
          <div>
            <h3 className="font-medium">Included object types</h3>
            <ul className="mt-2 grid gap-x-6 gap-y-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] sm:grid-cols-2">
              {plan.includedObjectTypes.map((type) => <li key={type} className="list-inside list-disc">{type}</li>)}
            </ul>
          </div>
          <div className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4">
            <p className="font-medium">Attribution and integrity</p>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">The result records the owner, shared Project IDs, relationship collections, provenance collections, source integrity, and object counts. Export generated {formatDate(plan.generatedAt)}.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={exportBusy} aria-busy={exportBusy} onClick={() => void startExport()} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)] disabled:opacity-60">{exportBusy ? 'Preparing export…' : 'Start and download export'}</button>
            {latestExport?.status === 'completed' ? <button type="button" disabled={exportBusy} onClick={() => void downloadExisting(latestExport)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Download latest result</button> : null}
          </div>
          {exportMessage ? <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{exportMessage}</p> : null}
          {exportError ? <div role="alert" className="space-y-2 rounded-[var(--radius-control)] border border-[var(--color-critical)] p-3 text-[length:var(--text-sm)]"><p>{exportError}</p>{latestExport?.status === 'failed' ? <button type="button" disabled={exportBusy} onClick={() => void retryExport(latestExport)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 font-medium">Retry this export</button> : null}</div> : null}
          {exports.length > 0 ? <div className="border-t border-[var(--color-border)] pt-4"><h3 className="font-medium">Export history</h3><ul className="mt-2 space-y-2 text-[length:var(--text-sm)]">{exports.slice(0, 5).map((job) => <li key={job.id} className="flex flex-wrap items-center justify-between gap-2"><span>{job.status === 'completed' ? `Completed ${formatDate(job.completedAt)}` : job.status === 'failed' ? `Failed ${formatDate(job.updatedAt)}` : 'Preparing'}</span>{job.status === 'failed' ? <button type="button" disabled={exportBusy} onClick={() => void retryExport(job)} className="min-h-[44px] underline">Retry</button> : job.status === 'completed' ? <button type="button" disabled={exportBusy} onClick={() => void downloadExisting(job)} className="min-h-[44px] underline">Download</button> : null}</li>)}</ul></div> : null}
        </section>

        <section aria-labelledby="content-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <div>
            <h2 id="content-heading" className="text-[length:var(--text-xl)] font-semibold">Content deletion</h2>
            <p className="mt-2 text-[var(--color-text-secondary)]">Move private content to Recently deleted first. It remains recoverable for 30 days. Archive is a separate state and is not deletion.</p>
          </div>
          {targets.length === 0 ? <p className="text-[var(--color-text-secondary)]">No active content is available to delete. Shared history and provenance remain protected.</p> : <ul aria-label="Content available for deletion" className="space-y-2">{targets.map((target) => <li key={`${target.contentType}-${target.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3"><div><p className="font-medium">{target.label}</p><p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{target.contentType} · {target.visibility === 'shared' ? 'Shared Project history' : target.archived ? 'Archived, not deleted' : 'Private'}</p></div>{target.visibility === 'shared' ? <span className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Shared history retained</span> : <button type="button" onClick={() => { setDeleteTarget(target); setDeleteConfirmation(''); setDeletionError(null) }} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)]">Move to Recently deleted</button>}</li>)}</ul>}
          {deletionMessage ? <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{deletionMessage}</p> : null}
          {deletionError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{deletionError}</p> : null}
        </section>

        <section aria-labelledby="recent-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <div><h2 id="recent-heading" className="text-[length:var(--text-xl)] font-semibold">Recently deleted</h2><p className="mt-2 text-[var(--color-text-secondary)]">Restore within the recovery window, or permanently delete one object with an explicit irreversible confirmation. Shared history and provenance are never silently removed.</p></div>
          {pendingDeleted.length === 0 ? <p className="text-[var(--color-text-secondary)]">Nothing is waiting in Recently deleted.</p> : <ul className="space-y-3">{pendingDeleted.map((request) => <li key={request.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-medium">{request.targetLabel ?? 'Deleted content'}</p><p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{request.contentType} · recovery until {formatDate(request.recoverableUntil)}</p></div><span className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{request.recoveryAvailable ? 'Recoverable' : 'Recovery window ended'}</span></div><div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={!request.recoveryAvailable} onClick={() => void restore(request)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)]">Restore</button><button type="button" onClick={() => { setPermanentRequest(request); setPermanentConfirmation(''); setDeletionError(null) }} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-critical)] px-3 text-[length:var(--text-sm)]">Delete permanently</button></div></li>)}</ul>}
        </section>

        <section aria-labelledby="account-heading" className="space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <div><h2 id="account-heading" className="text-[length:var(--text-xl)] font-semibold">Account deletion</h2><p className="mt-2 text-[var(--color-text-secondary)]">Account deletion is explicit and scoped. A scheduled request gives you 30 days to recover private content; shared Project history and retained provenance remain intact.</p></div>
          {!accountDeletion || accountDeletion.status === 'cancelled' ? <div className="space-y-3"><p className="text-[var(--color-text-secondary)]">No active account deletion request.</p><button type="button" onClick={() => { setAccountDialog('request'); setAccountConfirmation(''); setDeletionError(null) }} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-critical)] px-4 font-medium">Request account deletion</button></div> : accountDeletion.status === 'pending' ? <div className="space-y-3"><p className="font-medium">Deletion scheduled for {formatDate(accountDeletion.scheduledFor)}.</p><p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Private content remains recoverable until {formatDate(accountDeletion.recoverableUntil)}. Shared Project history is retained. You may cancel this request during the grace period.</p><div className="flex flex-wrap gap-3"><button type="button" disabled={accountBusy || !accountDeletion.recoveryAvailable} onClick={() => void cancelAccountDeletion()} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">{accountBusy ? 'Saving…' : 'Cancel account deletion'}</button><button type="button" disabled={accountBusy} onClick={() => { setAccountDialog('now'); setAccountConfirmation(''); setDeletionError(null) }} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-critical)] px-4">Delete account now</button></div></div> : accountDeletion.status === 'failed' ? <div className="space-y-3"><p role="alert">The last account deletion attempt failed: {accountDeletion.error ?? 'reason unavailable'}.</p><button type="button" onClick={() => { setAccountDialog('request'); setAccountConfirmation('') }} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Retry account deletion request</button></div> : <p role="status" aria-live="polite">Account deletion completed. This account is no longer signed in.</p>}
        </section>
      </main>

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDeleteTarget(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="recoverable-dialog-title" className="w-full max-w-[520px] space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h2 id="recoverable-dialog-title" className="text-[length:var(--text-xl)] font-semibold">Move private content to Recently deleted?</h2>
            <p className="text-[var(--color-text-secondary)]">{deleteTarget.label} will be recoverable for 30 days. This is distinct from Archive. Shared history and provenance are protected.</p>
            {deletionError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{deletionError}</p> : null}
            <label className="block text-[length:var(--text-sm)] font-medium" htmlFor="recoverable-confirmation">Type {RECOVERABLE_CONFIRMATION}</label>
            <input id="recoverable-confirmation" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3" autoComplete="off" />
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Cancel</button>
              <button type="button" disabled={deleteConfirmation !== RECOVERABLE_CONFIRMATION} onClick={() => void confirmRecoverableDelete()} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">Move to Recently deleted</button>
            </div>
          </div>
        </div>
      ) : null}

      {permanentRequest ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setPermanentRequest(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="permanent-dialog-title" className="w-full max-w-[520px] space-y-4 rounded-[var(--radius-card)] border border-[var(--color-critical)] bg-[var(--color-elevated)] p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h2 id="permanent-dialog-title" className="text-[length:var(--text-xl)] font-semibold">Delete permanently?</h2>
            <p className="text-[var(--color-text-secondary)]">{permanentRequest.targetLabel ?? 'This object'} cannot be restored after this action. The server will refuse the request if its provenance is still needed.</p>
            {deletionError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{deletionError}</p> : null}
            <label className="block text-[length:var(--text-sm)] font-medium" htmlFor="permanent-confirmation">Type {PERMANENT_CONFIRMATION}</label>
            <input id="permanent-confirmation" value={permanentConfirmation} onChange={(event) => setPermanentConfirmation(event.target.value)} className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3" autoComplete="off" />
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setPermanentRequest(null)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Cancel</button>
              <button type="button" disabled={permanentConfirmation !== PERMANENT_CONFIRMATION} onClick={() => void confirmPermanentDelete()} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-critical)] px-4 font-medium">Delete forever</button>
            </div>
          </div>
        </div>
      ) : null}

      {accountDialog ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setAccountDialog(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="account-dialog-title" className="w-full max-w-[560px] space-y-4 rounded-[var(--radius-card)] border border-[var(--color-critical)] bg-[var(--color-elevated)] p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h2 id="account-dialog-title" className="text-[length:var(--text-xl)] font-semibold">{accountDialog === 'request' ? 'Schedule account deletion' : 'Delete account now?'}</h2>
            {accountDialog === 'request' ? (
              <>
                <p className="text-[var(--color-text-secondary)]">This schedules deletion of your account and private content after a 30-day recovery period. Shared Project history, membership provenance, and retained source provenance are not silently destroyed. You can cancel during the grace period.</p>
                {deletionError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{deletionError}</p> : null}
                <label className="block text-[length:var(--text-sm)] font-medium" htmlFor="account-confirmation">Type {ACCOUNT_CONFIRMATION}</label>
                <input id="account-confirmation" value={accountConfirmation} onChange={(event) => setAccountConfirmation(event.target.value)} className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3" autoComplete="off" />
                <div className="flex flex-wrap justify-end gap-3">
                  <button type="button" onClick={() => setAccountDialog(null)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Cancel</button>
                  <button type="button" disabled={accountBusy || accountConfirmation !== ACCOUNT_CONFIRMATION} onClick={() => void requestAccountDeletion()} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-critical)] px-4 font-medium">{accountBusy ? 'Scheduling…' : 'Schedule deletion'}</button>
                </div>
              </>
            ) : (
              <>
                <p className="text-[var(--color-text-secondary)]">This immediately and irreversibly deletes the account identity and private records that are safe to remove. Shared Project history and source provenance remain retained. Your session will end.</p>
                {deletionError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{deletionError}</p> : null}
                <label className="block text-[length:var(--text-sm)] font-medium" htmlFor="account-now-confirmation">Type {ACCOUNT_NOW_CONFIRMATION}</label>
                <input id="account-now-confirmation" value={accountConfirmation} onChange={(event) => setAccountConfirmation(event.target.value)} className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3" autoComplete="off" />
                <div className="flex flex-wrap justify-end gap-3">
                  <button type="button" onClick={() => setAccountDialog(null)} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4">Cancel</button>
                  <button type="button" disabled={accountBusy || accountConfirmation !== ACCOUNT_NOW_CONFIRMATION} onClick={() => void executeAccountDeletion()} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-critical)] px-4 font-medium">{accountBusy ? 'Deleting…' : 'Delete my account now'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </AppShell>
  )
}
