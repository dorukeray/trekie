import { useEffect, useRef, useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { AppShell } from '../components/app-shell.tsx'
import { PromoteToProjectDialog } from '../components/promote-to-project-dialog.tsx'
import {
  DESTINATION_LABELS,
  defaultPayload,
  DestinationForm,
  INBOX_DESTINATIONS,
  type InboxDestination,
  type ProjectOption,
} from '../components/inbox-destination-form.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

/** Provenance labels; M05 §4.20 shows source alongside time. */
const SOURCE_LABELS: Record<string, string> = {
  web_capture_dialog: 'Captured here',
  shared_content: 'Shared content',
}

const CAPTURE_TYPE_LABELS: Record<string, string> = {
  text: 'Text',
  voice: 'Voice',
  link: 'Link',
  image: 'Image',
  file: 'File',
  shared: 'Shared content',
}

const EXTRACTION_STATUS_LABELS: Record<string, string> = {
  failed: 'Extraction failed — original kept',
  unavailable: 'Extraction unavailable — original kept',
}

type Suggestion = {
  id: string
  captureId: string
  destinationType: string
  payload: Record<string, string>
  recommendation: string
  reason: string
  evidence: string
  effect: string
  reversal: string
  status: string
}

type TradeOff = {
  activation: string
  planSummary: string
  attentionCost: string
  effect: string
  reversal: string
}

type InboxItem = {
  capture: {
    id: string
    content: string
    receivedAt: string
    source: string
    status: string
    captureType: string
    extractionStatus: string
    attachment: {
      kind: string
      name: string
      mediaType: string
      size: number
      reference: string
      dataUrl?: string
    } | null
    importProvenance: {
      source: string
      format: string
      itemIndex: number
      originalReceivedAt: string | null
      kind: string
    } | null
  }
  suggestion: Suggestion | null
}

function localDateKey(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function formatTime(value: string): string {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const Route = createFileRoute('/inbox')({
  loader: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (!user) throw redirect({ to: '/signin' })

    const [items, projects, processed] = await Promise.all([
      queryClient.fetchQuery(trpc.inbox.listInbox.queryOptions()),
      queryClient.fetchQuery(trpc.projects.listProjects.queryOptions()),
      queryClient.fetchQuery(trpc.inbox.listProcessedCaptures.queryOptions()),
    ])

    return { user, items, projects, processed }
  },
  component: InboxPage,
  pendingComponent: InboxPending,
})

/** M09 §7.2: existing items stay readable while the list loads. */
function InboxPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading your Inbox…
      </p>
    </div>
  )
}

function InboxPage() {
  const { user, items, projects, processed } = Route.useLoaderData()
  const router = useRouter()

  const [promoting, setPromoting] = useState<{
    id: string
    content: string
  } | null>(null)

  /** One open confirmation form or trade-off card per capture. */
  const [flow, setFlow] = useState<
    Record<
      string,
      {
        mode: 'confirm' | 'edit' | 'tradeoff'
        destination: InboxDestination
        payload: Record<string, string>
        tradeOff: TradeOff | null
      }
    >
  >({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<Record<string, boolean>>({})

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [batchOpen, setBatchOpen] = useState(false)
  const [suggestionNote, setSuggestionNote] = useState<string | null>(null)
  const [extraSuggestions, setExtraSuggestions] = useState<
    Record<string, Suggestion>
  >({})

  const projectOptions: Array<ProjectOption> = projects.map((p) => ({
    id: p.id,
    name: p.name,
  }))

  /**
   * Suggestions are generated once per visit for captures that have none
   * (M05 §4.20 "optional AI suggestions"). The mutation's own response is
   * merged into local state — no loader refetch here, because racing
   * listInbox requests can bind the loader to stale data. A failure must
   * never block the manual path (M07 §6.6): every destination stays
   * available by hand.
   */
  const suggestedRef = useRef(false)
  useEffect(() => {
    if (suggestedRef.current) return
    const missing = items
      .filter((item) => !item.suggestion)
      .map((item) => item.capture.id)
    if (missing.length === 0) return
    suggestedRef.current = true
    trpcClient.inbox.suggestClassifications
      .mutate({ captureIds: missing })
      .then((suggestions) => {
        const byCapture: Record<string, Suggestion> = {}
        for (const suggestion of suggestions) {
          byCapture[suggestion.captureId] = suggestion
        }
        setExtraSuggestions(byCapture)
      })
      .catch(() => {
        setSuggestionNote(
          'Suggestions are unavailable right now. You can still choose a destination yourself.',
        )
      })
  }, [items, router])

  /** Loader items merged with suggestions created during this visit. */
  const effectiveItems: Array<InboxItem> = items.map((item) => {
    const currentSuggestion = extraSuggestions[item.capture.id]
    return currentSuggestion
      ? { ...item, suggestion: currentSuggestion }
      : item
  })

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: [['inbox']] })
    await router.invalidate()
  }

  function openFlow(
    captureId: string,
    mode: 'confirm' | 'edit',
    destination: InboxDestination,
    payload: Record<string, string>,
  ) {
    setErrors((prev) => ({ ...prev, [captureId]: '' }))
    setFlow((prev) => ({
      ...prev,
      [captureId]: { mode, destination, payload, tradeOff: null },
    }))
  }

  /** Confirms a non-commitment destination (M04 §3.2 step 9). */
  async function confirmDestination(
    captureId: string,
    destination: InboxDestination,
    payload: Record<string, string>,
  ) {
    setBusy((prev) => ({ ...prev, [captureId]: true }))
    setErrors((prev) => ({ ...prev, [captureId]: '' }))
    try {
      await trpcClient.inbox.acceptClassification.mutate({
        captureId,
        destinationType: destination,
        payload,
      })
      setFlow((prev) => {
        const next = { ...prev }
        delete next[captureId]
        return next
      })
      await refresh()
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setErrors((prev) => ({ ...prev, [captureId]: error.message }))
      } else {
        setErrors((prev) => ({
          ...prev,
          [captureId]:
            'Could not process this capture. Nothing was changed — try again.',
        }))
      }
    } finally {
      setBusy((prev) => ({ ...prev, [captureId]: false }))
    }
  }

  /**
   * Promotion into active work (Task/Project): first call surfaces the
   * attention trade-off against the accepted Today plan WITHOUT creating
   * anything (M04 §3.2 step 8, INBOX-03). The second call, after explicit
   * approval, activates. Reject = no activation.
   */
  async function requestTradeOff(
    captureId: string,
    destination: InboxDestination,
    payload: Record<string, string>,
  ) {
    setBusy((prev) => ({ ...prev, [captureId]: true }))
    setErrors((prev) => ({ ...prev, [captureId]: '' }))
    try {
      const result = await trpcClient.inbox.promoteToActiveWork.mutate({
        captureId,
        destinationType: destination,
        payload,
        date: localDateKey(),
        tradeOffApproved: false,
      })
      setFlow((prev) => ({
        ...prev,
        [captureId]: {
          mode: 'tradeoff',
          destination,
          payload,
          tradeOff: result.tradeOff,
        },
      }))
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setErrors((prev) => ({ ...prev, [captureId]: error.message }))
      } else {
        setErrors((prev) => ({
          ...prev,
          [captureId]:
            'Could not prepare this activation. Nothing was changed — try again.',
        }))
      }
    } finally {
      setBusy((prev) => ({ ...prev, [captureId]: false }))
    }
  }

  async function approveTradeOff(
    captureId: string,
    destination: InboxDestination,
    payload: Record<string, string>,
  ) {
    setBusy((prev) => ({ ...prev, [captureId]: true }))
    setErrors((prev) => ({ ...prev, [captureId]: '' }))
    try {
      await trpcClient.inbox.promoteToActiveWork.mutate({
        captureId,
        destinationType: destination,
        payload,
        date: localDateKey(),
        tradeOffApproved: true,
      })
      setFlow((prev) => {
        const next = { ...prev }
        delete next[captureId]
        return next
      })
      await refresh()
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setErrors((prev) => ({ ...prev, [captureId]: error.message }))
      } else {
        setErrors((prev) => ({
          ...prev,
          [captureId]:
            'Could not activate this work. Nothing was changed — try again.',
        }))
      }
    } finally {
      setBusy((prev) => ({ ...prev, [captureId]: false }))
    }
  }

  /** Persists the user's edited suggestion (M07 §6.3: editable until accepted). */
  async function saveSuggestion(
    captureId: string,
    destination: InboxDestination,
    payload: Record<string, string>,
  ) {
    setBusy((prev) => ({ ...prev, [captureId]: true }))
    setErrors((prev) => ({ ...prev, [captureId]: '' }))
    try {
      const saved = await trpcClient.inbox.overrideClassification.mutate({
        captureId,
        destinationType: destination,
        payload,
      })
      setExtraSuggestions((prev) => ({ ...prev, [captureId]: saved }))
      setFlow((prev) => {
        const next = { ...prev }
        delete next[captureId]
        return next
      })
      await refresh()
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setErrors((prev) => ({ ...prev, [captureId]: error.message }))
      } else {
        setErrors((prev) => ({
          ...prev,
          [captureId]:
            'Could not save your edit. Nothing was changed — try again.',
        }))
      }
    } finally {
      setBusy((prev) => ({ ...prev, [captureId]: false }))
    }
  }

  async function runAction(
    captureId: string,
    action: 'archive' | 'delete' | 'recover',
  ) {
    setBusy((prev) => ({ ...prev, [captureId]: true }))
    setErrors((prev) => ({ ...prev, [captureId]: '' }))
    try {
      if (action === 'archive') {
        await trpcClient.inbox.archiveCapture.mutate({ captureId })
      } else if (action === 'delete') {
        await trpcClient.inbox.deleteCapture.mutate({ captureId })
      } else {
        await trpcClient.inbox.recoverCapture.mutate({ captureId })
      }
      await refresh()
    } catch (error) {
      if (error instanceof TRPCClientError && error.data?.code === 'BAD_REQUEST') {
        setErrors((prev) => ({ ...prev, [captureId]: error.message }))
      } else {
        setErrors((prev) => ({
          ...prev,
          [captureId]:
            'Could not complete that action. Nothing was changed — try again.',
        }))
      }
    } finally {
      setBusy((prev) => ({ ...prev, [captureId]: false }))
    }
  }

  const toggleSelect = (captureId: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(captureId)) next.delete(captureId)
      else next.add(captureId)
      return next
    })
  }

  return (
    <AppShell email={user.email} inboxCount={effectiveItems.length}>
      <div className="max-w-[820px]">
        <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
          Inbox
        </h1>

      {suggestionNote ? (
        <p
          role="status"
          className="mt-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
        >
          {suggestionNote}
        </p>
      ) : null}

      {effectiveItems.length === 0 ? (
        // M09 §7.2: the Inbox empty state explains Capture and opens it.
        <p className="mt-4 max-w-[640px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
          Anything you capture lands here, exactly as you wrote it, until you
          decide what it becomes. Nothing is required of you now.
        </p>
      ) : (
        <>
          {/* INBOX-06: no shame, urgency, or failure language about volume. */}
          <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            Oldest first. Your original wording is kept as written; Trekie only
            suggests a destination, and nothing is applied until you confirm it.
          </p>

          {selected.size > 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                {selected.size} selected
              </p>
              <button
                type="button"
                onClick={() => setBatchOpen(true)}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
              >
                Process selected
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="min-h-[44px] rounded-[var(--radius-control)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
              >
                Clear
              </button>
            </div>
          ) : null}

          <ul
            aria-label="Captured thoughts"
            className="mt-6 flex flex-col gap-3"
          >
            {effectiveItems.map((item) => (
              <InboxCard
                key={item.capture.id}
                item={item}
                projects={projectOptions}
                flow={flow[item.capture.id]}
                error={errors[item.capture.id]}
                busy={busy[item.capture.id] ?? false}
                selected={selected.has(item.capture.id)}
                onToggleSelect={() => toggleSelect(item.capture.id)}
                onOpenForm={(mode, destination, payload) =>
                  openFlow(item.capture.id, mode, destination, payload)
                }
                onConfirm={(destination, payload) =>
                  void confirmDestination(item.capture.id, destination, payload)
                }
                onTradeOff={(destination, payload) =>
                  void requestTradeOff(item.capture.id, destination, payload)
                }
                onApprove={(destination, payload) =>
                  void approveTradeOff(item.capture.id, destination, payload)
                }
                onSaveSuggestion={(destination, payload) =>
                  void saveSuggestion(item.capture.id, destination, payload)
                }
                onArchive={() => void runAction(item.capture.id, 'archive')}
                onDelete={() => void runAction(item.capture.id, 'delete')}
                onCloseFlow={() =>
                  setFlow((prev) => {
                    const next = { ...prev }
                    delete next[item.capture.id]
                    return next
                  })
                }
                onPromote={() =>
                  setPromoting({
                    id: item.capture.id,
                    content: item.capture.content,
                  })
                }
              />
            ))}
          </ul>
        </>
      )}

        {processed.archived.length > 0 || processed.deleted.length > 0 ? (
          <section
            aria-label="Processed captures"
            className="mt-10 flex flex-col gap-6"
          >
            {processed.archived.length > 0 ? (
              <ProcessedSection
                title="Archived"
                note="Archived captures keep their content and create no commitment. Restore returns them to the Inbox."
                captures={processed.archived}
                onRestore={(id) => void runAction(id, 'recover')}
              />
            ) : null}
            {processed.deleted.length > 0 ? (
              <ProcessedSection
                title="Recently deleted"
                note="Deletion is recoverable for 30 days. Nothing was lost; restoring returns the capture to the Inbox."
                captures={processed.deleted}
                onRestore={(id) => void runAction(id, 'recover')}
              />
            ) : null}
          </section>
        ) : null}
      </div>

      {batchOpen ? (
        <BatchDialog
          items={effectiveItems.filter((item) => selected.has(item.capture.id))}
          projects={projectOptions}
          onClose={() => setBatchOpen(false)}
          onDone={() => {
            setBatchOpen(false)
            setSelected(new Set())
            void refresh()
          }}
        />
      ) : null}

      {promoting ? (
        <PromoteToProjectDialog
          capture={promoting}
          onClose={() => setPromoting(null)}
        />
      ) : null}
    </AppShell>
  )
}

function SuggestionCard({
  suggestion,
  onEdit,
  onUse,
}: {
  suggestion: Suggestion
  onEdit: () => void
  onUse: () => void
}) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const label =
    DESTINATION_LABELS[suggestion.destinationType as InboxDestination] ??
    'a destination'
  return (
    <div className="mt-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
      <p className="text-[length:var(--text-xs)] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
        Suggested destination
      </p>
      <p className="mt-1 text-[length:var(--text-base)] font-medium">
        {label} — {suggestion.recommendation}
      </p>
      <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        {suggestion.reason}
      </p>

      <button
        type="button"
        onClick={() => setDetailsOpen((prev) => !prev)}
        aria-expanded={detailsOpen}
        className="mt-2 min-h-[44px] rounded-[var(--radius-control)] px-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] underline"
      >
        {detailsOpen ? 'Hide details' : 'Why, evidence, effect, reversal'}
      </button>
      {detailsOpen ? (
        <dl className="mt-2 flex flex-col gap-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          <div>
            <dt className="font-medium text-[var(--color-text-muted)]">Evidence</dt>
            <dd>{suggestion.evidence}</dd>
          </div>
          <div>
            <dt className="font-medium text-[var(--color-text-muted)]">Effect</dt>
            <dd>{suggestion.effect}</dd>
          </div>
          <div>
            <dt className="font-medium text-[var(--color-text-muted)]">Reversal</dt>
            <dd>{suggestion.reversal}</dd>
          </div>
        </dl>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onUse}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Use suggestion
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
        >
          Edit suggestion
        </button>
      </div>
    </div>
  )
}

function TradeOffCard({
  tradeOff,
  busy,
  onApprove,
  onCancel,
}: {
  tradeOff: TradeOff
  busy: boolean
  onApprove: () => void
  onCancel: () => void
}) {
  return (
    <div className="mt-3 max-w-[720px] rounded-[var(--radius-card)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4">
      <p className="text-[length:var(--text-xs)] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
        Attention trade-off — before activation
      </p>
      <p className="mt-2 text-[length:var(--text-base)] font-medium">
        {tradeOff.activation}
      </p>
      <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        {tradeOff.planSummary}
      </p>
      <p className="mt-2 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        {tradeOff.attentionCost}
      </p>
      <p className="mt-2 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        {tradeOff.effect}
      </p>
      <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Reversal: {tradeOff.reversal}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onApprove}
          disabled={busy}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          {busy ? 'Activating…' : 'Approve and activate'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
        >
          Not now — keep it in the Inbox
        </button>
      </div>
    </div>
  )
}

function InboxCard({
  item,
  projects,
  flow,
  error,
  busy,
  selected,
  onToggleSelect,
  onOpenForm,
  onConfirm,
  onTradeOff,
  onApprove,
  onSaveSuggestion,
  onArchive,
  onDelete,
  onCloseFlow,
  onPromote,
}: {
  item: InboxItem
  projects: Array<ProjectOption>
  flow?: {
    mode: 'confirm' | 'edit' | 'tradeoff'
    destination: InboxDestination
    payload: Record<string, string>
    tradeOff: TradeOff | null
  }
  error?: string
  busy: boolean
  selected: boolean
  onToggleSelect: () => void
  onOpenForm: (
    mode: 'confirm' | 'edit',
    destination: InboxDestination,
    payload: Record<string, string>,
  ) => void
  onConfirm: (destination: InboxDestination, payload: Record<string, string>) => void
  onTradeOff: (destination: InboxDestination, payload: Record<string, string>) => void
  onApprove: (destination: InboxDestination, payload: Record<string, string>) => void
  onSaveSuggestion: (
    destination: InboxDestination,
    payload: Record<string, string>,
  ) => void
  onArchive: () => void
  onDelete: () => void
  onCloseFlow: () => void
  onPromote: () => void
}) {
  const capture = item.capture
  const suggestion = item.suggestion
  const [manualDestination, setManualDestination] = useState<InboxDestination | null>(
    null,
  )
  const [armDelete, setArmDelete] = useState(false)

  const isCommitment = (d: InboxDestination) => d === 'task' || d === 'project'

  const openManual = () => {
    const destination = manualDestination ?? 'note'
    onOpenForm(
      'confirm',
      destination,
      defaultPayload(destination, capture.content),
    )
  }

  const handleUseSuggestion = () => {
    if (!suggestion) return
    const destination = suggestion.destinationType as InboxDestination
    onOpenForm('confirm', destination, suggestion.payload)
  }

  const editSuggestion = () => {
    if (!suggestion) return
    onOpenForm(
      'edit',
      suggestion.destinationType as InboxDestination,
      suggestion.payload,
    )
  }

  const confirmHandler = (destination: InboxDestination, payload: Record<string, string>) => {
    if (isCommitment(destination)) {
      onTradeOff(destination, payload)
    } else {
      onConfirm(destination, payload)
    }
  }

  const formTitle = flow
    ? flow.mode === 'edit'
      ? 'Edit suggestion'
      : `Confirm as ${DESTINATION_LABELS[flow.destination]}`
    : null

  return (
    <li className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-start gap-3">
        <label className="mt-1 flex shrink-0 items-center gap-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            aria-label={`Select for batch processing`}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
        </label>
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-wrap text-[length:var(--text-base)] leading-[var(--leading-reading)]">
            {capture.content}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              <time dateTime={capture.receivedAt}>
                {formatTime(capture.receivedAt)}
              </time>
              {' · '}
              {SOURCE_LABELS[capture.source] ?? capture.source}
            </p>
            <button
              type="button"
              onClick={onPromote}
              className="min-h-[44px] shrink-0 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
            >
              Turn into Project
            </button>
          </div>
          <dl aria-label="Capture provenance" className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            <div>
              <dt className="sr-only">Capture type</dt>
              <dd>Capture type: {CAPTURE_TYPE_LABELS[capture.captureType] ?? capture.captureType}</dd>
            </div>
            {capture.attachment?.kind === 'link' ? (
              <div>
                <dt className="sr-only">Original reference</dt>
                <dd>Original reference: {capture.attachment.reference}</dd>
              </div>
            ) : capture.attachment ? (
              <div>
                <dt className="sr-only">Original attachment</dt>
                <dd>
                  Original attachment: {capture.attachment.name} · {capture.attachment.mediaType} · {capture.attachment.size} bytes
                </dd>
              </div>
            ) : null}
            {EXTRACTION_STATUS_LABELS[capture.extractionStatus] ? (
              <div>
                <dt className="sr-only">Extraction status</dt>
                <dd>{EXTRACTION_STATUS_LABELS[capture.extractionStatus]}</dd>
              </div>
            ) : null}
            {capture.importProvenance ? (
              <>
                <div>
                  <dt className="sr-only">Import provenance</dt>
                  <dd>
                    Imported from {capture.importProvenance.source} · row {capture.importProvenance.itemIndex + 1}
                  </dd>
                </div>
                {capture.importProvenance.originalReceivedAt ? (
                  <div>
                    <dt className="sr-only">Original timestamp</dt>
                    <dd>
                      Original timestamp: {formatTime(capture.importProvenance.originalReceivedAt)}
                    </dd>
                  </div>
                ) : null}
              </>
            ) : null}
          </dl>
        </div>
      </div>

      {/* INBOX-01: the suggestion is visibly separate from the capture. */}
      {suggestion && !flow ? (
        <SuggestionCard
          suggestion={suggestion}
          onEdit={editSuggestion}
          onUse={handleUseSuggestion}
        />
      ) : null}

      {/* INBOX-02: a suggestion can always be ignored — every destination
          stays available by hand, whether or not a suggestion exists. */}
      {!flow ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label
            htmlFor={`inbox-destination-${capture.id}`}
            className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
          >
            Destination
          </label>
          <select
            id={`inbox-destination-${capture.id}`}
            value={manualDestination ?? ''}
            onChange={(event) =>
              setManualDestination(event.target.value as InboxDestination)
            }
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]"
          >
            <option value="">Choose…</option>
            {INBOX_DESTINATIONS.map((destination) => (
              <option key={destination} value={destination}>
                {DESTINATION_LABELS[destination]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openManual}
            disabled={!manualDestination}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            Choose destination
          </button>
        </div>
      ) : null}

      {flow ? (
        <div className="mt-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
          {flow.mode === 'tradeoff' && flow.tradeOff ? (
            <TradeOffCard
              tradeOff={flow.tradeOff}
              busy={busy}
              onApprove={() => onApprove(flow.destination, flow.payload)}
              onCancel={onCloseFlow}
            />
          ) : (
            <>
              <p className="mb-3 text-[length:var(--text-sm)] font-medium">
                {formTitle}
              </p>
              {flow.mode === 'edit' ? (
                <div className="mb-3 flex flex-col gap-1">
                  <label
                    htmlFor={`inbox-edit-destination-${capture.id}`}
                    className="text-[length:var(--text-sm)] font-medium"
                  >
                    Destination
                  </label>
                  <select
                    id={`inbox-edit-destination-${capture.id}`}
                    value={flow.destination}
                    onChange={(event) => {
                      const destination = event.target.value as InboxDestination
                      onOpenForm(
                        'edit',
                        destination,
                        destination === flow.destination
                          ? flow.payload
                          : defaultPayload(destination, capture.content),
                      )
                    }}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]"
                  >
                    {INBOX_DESTINATIONS.map((destination) => (
                      <option key={destination} value={destination}>
                        {DESTINATION_LABELS[destination]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <DestinationForm
                destination={flow.destination}
                payload={flow.payload}
                projects={projects}
                idPrefix={`inbox-${capture.id}`}
                onChange={(payload) =>
                  onOpenForm(
                    flow.mode === 'edit' ? 'edit' : 'confirm',
                    flow.destination,
                    payload,
                  )
                }
              />
              {error ? (
                <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
                  {error}
                </p>
              ) : null}
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onCloseFlow}
                  className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
                >
                  Cancel
                </button>
                {flow.mode === 'edit' ? (
                  <button
                    type="button"
                    onClick={() => onSaveSuggestion(flow.destination, flow.payload)}
                    disabled={busy}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
                  >
                    {busy ? 'Saving…' : 'Save suggestion'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => confirmHandler(flow.destination, flow.payload)}
                    disabled={busy}
                    className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
                  >
                    {busy ? 'Confirming…' : 'Confirm'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ) : null}

      {error && !flow ? (
        <p role="alert" className="mt-2 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      {!flow ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3">
          <button
            type="button"
            onClick={onArchive}
            disabled={busy}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] disabled:opacity-60"
          >
            Archive
          </button>
          {armDelete ? (
            <>
              <span className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                Delete moves it to Recently deleted — recoverable for 30 days.
              </span>
              <button
                type="button"
                onClick={onDelete}
                disabled={busy}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-critical)] px-3 text-[length:var(--text-sm)] font-medium text-[var(--color-critical-contrast)] hover:opacity-90 disabled:opacity-60"
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setArmDelete(false)}
                className="min-h-[44px] rounded-[var(--radius-control)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setArmDelete(true)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
            >
              Delete
            </button>
          )}
        </div>
      ) : null}

      {flow?.mode === 'confirm' &&
      isCommitment(flow.destination) &&
      projects.length === 0 &&
      flow.destination === 'task' ? (
        <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          A Task needs a Project. Create a Project first, or choose another
          destination.
        </p>
      ) : null}
    </li>
  )
}

function ProcessedSection({
  title,
  note,
  captures,
  onRestore,
}: {
  title: string
  note: string
  captures: Array<{
    id: string
    content: string
    receivedAt: string
    source: string
    status: string
  }>
  onRestore: (captureId: string) => void
}) {
  return (
    <section
      aria-label={title}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <h2 className="text-[length:var(--text-base)] font-semibold">{title}</h2>
      <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        {note}
      </p>
      <ul className="mt-3 flex flex-col gap-3">
        {captures.map((capture) => (
          <li
            key={capture.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3"
          >
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)]">
                {capture.content}
              </p>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                <time dateTime={capture.receivedAt}>{formatTime(capture.receivedAt)}</time>
                {' · '}
                {SOURCE_LABELS[capture.source] ?? capture.source}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onRestore(capture.id)}
              className="min-h-[44px] shrink-0 rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-3 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
            >
              Restore to Inbox
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function BatchDialog({
  items,
  projects,
  onClose,
  onDone,
}: {
  items: Array<InboxItem>
  projects: Array<ProjectOption>
  onClose: () => void
  onDone: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const [plan, setPlan] = useState<{
    mainProjectName: string
    currentTaskText: string
    capacity: string
  } | null>(null)
  const [details, setDetails] = useState<
    Record<
      string,
      { destination: InboxDestination; payload: Record<string, string> }
    >
  >({})
  const [tradeOffApproved, setTradeOffApproved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const commitmentIds = items.filter((item) => {
    const destination =
      details[item.capture.id]?.destination ?? item.suggestion?.destinationType
    return destination === 'task' || destination === 'project'
  })

  useEffect(() => {
    openerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
      'button:not([disabled]), textarea, [href], input, select, [tabindex]:not([tabindex="-1"])',
    )
    firstFocusable?.focus()

    return () => {
      openerRef.current?.focus()
      openerRef.current = null
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void queryClient
      .fetchQuery(
        trpc.plans.getAcceptedPlanForDate.queryOptions({ date: localDateKey() }),
      )
      .then((accepted) => {
        if (cancelled || !accepted) return
        setPlan({
          mainProjectName: accepted.mainProjectName,
          currentTaskText: accepted.currentTaskText,
          capacity: accepted.capacity,
        })
      })
      .catch(() => {
        if (!cancelled) setError('The accepted plan could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea, [href], input, select, [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable || focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const entryFor = (item: InboxItem) => {
    const existing = details[item.capture.id]
    if (existing) return existing
    const destination = (item.suggestion?.destinationType ??
      'note') as InboxDestination
    return {
      destination,
      payload: item.suggestion?.payload ?? defaultPayload(destination, item.capture.content),
    }
  }

  const setEntry = (
    captureId: string,
    destination: InboxDestination,
    payload: Record<string, string>,
  ) => {
    setDetails((prev) => ({ ...prev, [captureId]: { destination, payload } }))
  }

  async function submit() {
    setSaving(true)
    setError(null)
    try {
      await trpcClient.inbox.batchProcess.mutate({
        date: localDateKey(),
        items: items.map((item) => {
          const entry = entryFor(item)
          return {
            captureId: item.capture.id,
            destinationType: entry.destination,
            payload: entry.payload,
            tradeOffApproved:
              entry.destination === 'task' || entry.destination === 'project'
                ? tradeOffApproved
                : false,
          }
        }),
      })
      onDone()
    } catch (caught) {
      if (caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST') {
        setError(caught.message)
      } else {
        setError('Could not process this batch. Nothing was changed — try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  const fieldClass =
    'min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[length:var(--text-sm)]'

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/30 px-0 pt-0 sm:items-start sm:px-4 sm:pt-[8vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-title"
        className="h-[100dvh] w-full max-w-none overflow-y-auto rounded-none border-0 bg-[var(--color-elevated)] p-4 shadow-xl sm:h-auto sm:max-h-[84vh] sm:max-w-[720px] sm:rounded-[var(--radius-card)] sm:border sm:border-[var(--color-border)] sm:p-6"
      >
        <h2 id="batch-title" className="mb-1 text-[length:var(--text-lg)] font-semibold">
          Process {items.length} captures
        </h2>
        <p className="mb-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Each capture keeps its own confirmed destination; nothing is applied
          until you confirm the batch.
        </p>

        <ul className="flex flex-col gap-4">
          {items.map((item) => {
            const entry = entryFor(item)
            return (
              <li
                key={item.capture.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <p className="whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)]">
                  {item.capture.content}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label
                    htmlFor={`batch-destination-${item.capture.id}`}
                    className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
                  >
                    Destination
                  </label>
                  <select
                    id={`batch-destination-${item.capture.id}`}
                    value={entry.destination}
                    onChange={(event) => {
                      const destination = event.target.value as InboxDestination
                      setEntry(
                        item.capture.id,
                        destination,
                        defaultPayload(destination, item.capture.content),
                      )
                    }}
                    className={fieldClass}
                  >
                    {INBOX_DESTINATIONS.map((destination) => (
                      <option key={destination} value={destination}>
                        {DESTINATION_LABELS[destination]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setDetails((prev) => ({
                        ...prev,
                        [item.capture.id]: entry,
                      }))
                    }
                    className="min-h-[44px] rounded-[var(--radius-control)] px-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] underline"
                  >
                    Edit details
                  </button>
                </div>
                {details[item.capture.id] ? (
                  <div className="mt-3">
                    <DestinationForm
                      destination={entry.destination}
                      payload={entry.payload}
                      projects={projects}
                      idPrefix={`batch-${item.capture.id}`}
                      onChange={(payload) =>
                        setEntry(item.capture.id, entry.destination, payload)
                      }
                    />
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>

        {commitmentIds.length > 0 ? (
          <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4">
            <p className="text-[length:var(--text-sm)] font-medium">
              Attention trade-off — {commitmentIds.length} activation
              {commitmentIds.length > 1 ? 's' : ''}
            </p>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              {plan
                ? `Today's accepted plan · ${plan.capacity} capacity · Main outcome: ${plan.mainProjectName} · Current task: ${plan.currentTaskText}`
                : 'No accepted plan for today.'}
            </p>
            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              These activations add new commitments. They are never added to
              Today automatically, but they will need attention and scheduling.
            </p>
            <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)]">
              <input
                type="checkbox"
                checked={tradeOffApproved}
                onChange={(event) => setTradeOffApproved(event.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              I understand the trade-off and want to activate this work.
            </label>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-[var(--radius-control)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={
              saving ||
              (commitmentIds.length > 0 && !tradeOffApproved)
            }
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            {saving ? 'Processing…' : 'Confirm batch'}
          </button>
        </div>
      </div>
    </div>
  )
}
