import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { TRPCClientError } from '@trpc/client'
import { ORIGIN_LABELS, SOURCE_INTEGRITY_LABELS } from './status-labels.ts'
import { queryClient, trpc, trpcClient } from '../main.tsx'
import {
  queueContinuityChange,
  syncContinuityChanges,
  useContinuityRecords,
  useOnlineStatus,
} from '../lib/offline-continuity.ts'

type NoteBlock = {
  id: string
  text: string
  integrity: string | null
  sourceRecordId: string | null
}

type SourceRecord = {
  id?: string
  clientId: string
  reference: string
  integrityType: string | null
  author: string | null
  publicationDate: string | null
  accessDate: string | null
  locator: string | null
  excerpt: string | null
}

export type NoteEditorData = {
  id: string
  revision: number
  title: string | null
  content: string
  sourceIntegrity: string | null
  sourceNoteId: string | null
  blocks: Array<NoteBlock>
  sourceRecords: Array<{
    id: string
    reference: string
    integrityType: string | null
    author: string | null
    publicationDate: string | null
    accessDate: string | null
    locator: string | null
    excerpt: string | null
    createdAt: string
  }>
  origin: string
  status: string
  createdAt: string
}

type NoteEditorProps = {
  initial?: NoteEditorData
  onSaved: (noteId: string) => void
}

type ConversionKind = 'task' | 'project' | 'decision' | 'draft'

const EMPTY_BLOCK: NoteBlock = {
  id: 'block-1',
  text: '',
  integrity: null,
  sourceRecordId: null,
}

function makeId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`
}

function storageKey(noteId: string | undefined) {
  return `trekie.note-draft.${noteId ?? 'new'}`
}

function readStoredDraft(key: string) {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw
      ? (JSON.parse(raw) as {
          localId?: string
          title?: string
          blocks?: Array<NoteBlock>
          sources?: Array<SourceRecord>
        })
      : null
  } catch {
    return null
  }
}

function fieldClass() {
  return 'mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]'
}

function sourceFromInitial(source: NoteEditorData['sourceRecords'][number]): SourceRecord {
  return {
    id: source.id,
    clientId: source.id,
    reference: source.reference,
    integrityType: source.integrityType,
    author: source.author,
    publicationDate: source.publicationDate,
    accessDate: source.accessDate,
    locator: source.locator,
    excerpt: source.excerpt,
  }
}

function storedDraftDiffersFromInitial(
  stored: { title?: string; blocks?: Array<NoteBlock>; sources?: Array<SourceRecord> },
  initial: NoteEditorData,
) {
  return JSON.stringify({
    title: stored.title ?? '',
    blocks: stored.blocks ?? [],
    sources: stored.sources ?? [],
  }) !== JSON.stringify({
    title: initial.title ?? '',
    blocks: initial.blocks,
    sources: initial.sourceRecords.map(sourceFromInitial),
  })
}

export function NoteEditor({ initial, onSaved }: NoteEditorProps) {
  const navigate = useNavigate()
  const key = storageKey(initial?.id)
  const rawStored = readStoredDraft(key)
  const recoveredLocalId = typeof rawStored?.localId === 'string' ? rawStored.localId : null
  const localNoteIdRef = useRef(initial?.id ?? recoveredLocalId ?? crypto.randomUUID())
  const stored = rawStored && (!initial || storedDraftDiffersFromInitial(rawStored, initial))
    ? rawStored
    : null
  const [title, setTitle] = useState(stored?.title ?? initial?.title ?? '')
  const [blocks, setBlocks] = useState<Array<NoteBlock>>(
    stored?.blocks?.length ? stored.blocks : initial?.blocks.length ? initial.blocks : [EMPTY_BLOCK],
  )
  const [sources, setSources] = useState<Array<SourceRecord>>(
    stored?.sources?.length
      ? stored.sources
      : initial?.sourceRecords.map(sourceFromInitial) ?? [],
  )
  const [dirty, setDirty] = useState(Boolean(stored))
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'local'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [conversionKind, setConversionKind] = useState<ConversionKind>('task')
  const [conversionMessage, setConversionMessage] = useState<string | null>(null)
  const [conversionError, setConversionError] = useState<string | null>(null)
  const [conversionBusy, setConversionBusy] = useState(false)
  const [projectId, setProjectId] = useState('')
  const [taskAction, setTaskAction] = useState('')
  const [taskDone, setTaskDone] = useState('')
  const [projectName, setProjectName] = useState('')
  const [projectPurpose, setProjectPurpose] = useState('')
  const [projectResult, setProjectResult] = useState('')
  const [projectDone, setProjectDone] = useState('')
  const [decisionStatement, setDecisionStatement] = useState('')
  const [decisionContext, setDecisionContext] = useState('')
  const [decisionRationale, setDecisionRationale] = useState('')
  const online = useOnlineStatus()
  const continuityRecords = useContinuityRecords()
  const localQueueKey = initial
    ? `${initial.id}:note-update`
    : `${localNoteIdRef.current}:note-create`

  const projectsQuery = useQuery(trpc.projects.listProjects.queryOptions())
  const projects = projectsQuery.data ?? []
  const hasContent = blocks.some((block) => block.text.trim().length > 0)
  const sourceById = useMemo(
    () => new Map(sources.map((source) => [source.clientId, source])),
    [sources],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!dirty) {
      window.localStorage.removeItem(key)
      return
    }
    window.localStorage.setItem(
      key,
      JSON.stringify({
        localId: localNoteIdRef.current,
        title,
        blocks,
        sources,
      }),
    )
  }, [dirty, key, title, blocks, sources])

  useEffect(() => {
    if (!initial && saveState === 'idle' && continuityRecords.some((record) => record.idempotencyKey === localQueueKey)) {
      setSaveState('local')
    }
    if (saveState !== 'local' || !online) return
    if (continuityRecords.some((record) => record.idempotencyKey === localQueueKey)) return
    window.localStorage.removeItem(key)
    setDirty(false)
    setSaveState('saved')
    onSaved(initial?.id ?? localNoteIdRef.current)
  }, [continuityRecords, initial?.id, key, localQueueKey, onSaved, online, saveState])

  function markDirty() {
    setDirty(true)
    setSaveState('idle')
  }

  function updateBlock(index: number, patch: Partial<NoteBlock>) {
    setBlocks((current) =>
      current.map((block, blockIndex) =>
        blockIndex === index ? { ...block, ...patch } : block,
      ),
    )
    markDirty()
  }

  function updateSource(index: number, patch: Partial<SourceRecord>) {
    setSources((current) =>
      current.map((source, sourceIndex) =>
        sourceIndex === index ? { ...source, ...patch } : source,
      ),
    )
    markDirty()
  }

  async function save() {
    setError(null)
    setSaveState('saving')
    const payload = {
      title: title.trim() || undefined,
      content: blocks.map((block) => block.text).join('\n\n'),
      blocks: blocks.map((block) => ({
        id: block.id,
        text: block.text,
        integrity: block.integrity ?? undefined,
        sourceRecordId: block.sourceRecordId,
      })),
      sourceRecords: sources.map((source) => ({
        id: source.id,
        clientId: source.clientId,
        reference: source.reference,
        integrityType: source.integrityType ?? undefined,
        author: source.author ?? undefined,
        publicationDate: source.publicationDate ?? undefined,
        accessDate: source.accessDate ?? undefined,
        locator: source.locator ?? undefined,
        excerpt: source.excerpt ?? undefined,
      })),
    }
    try {
      if (!online) {
        await queueContinuityChange(
          initial
            ? {
                type: 'note_update',
                idempotencyKey: `${initial.id}:note-update`,
                entityId: initial.id,
                baseRevision: initial.revision,
                payload,
              }
            : {
                type: 'note_create',
                idempotencyKey: `${localNoteIdRef.current}:note-create`,
                entityId: localNoteIdRef.current,
                payload,
              },
        )
        setSaveState('local')
        setDirty(true)
        return
      }
      const result = initial
        ? await trpcClient.notes.updateNote.mutate({ noteId: initial.id, expectedRevision: initial.revision, ...payload })
        : await trpcClient.notes.createNote.mutate(payload)
      window.localStorage.removeItem(key)
      setDirty(false)
      setSaveState('saved')
      await queryClient.invalidateQueries({ queryKey: [['notes']] })
      // Keep the confirmation visible long enough to be perceived before a
      // new-note save navigates to the durable Note view.
      await new Promise((resolve) => window.setTimeout(resolve, 400))
      onSaved(result.noteId)
    } catch (err) {
      if (
        online &&
        initial &&
        err instanceof TRPCClientError &&
        err.data?.code === 'CONFLICT'
      ) {
        await queueContinuityChange({
          type: 'note_update',
          idempotencyKey: `${initial.id}:note-update`,
          entityId: initial.id,
          baseRevision: initial.revision,
          payload,
        })
        await syncContinuityChanges(
          (input) => trpcClient.continuity.syncChange.mutate(input),
        )
        setSaveState('local')
        setError('This Note is stale. Review both versions in Synchronization status.')
        return
      }
      setSaveState('idle')
      setError(
        err instanceof Error
          ? `${err.message} Your local draft is still preserved.`
          : 'The Note could not be saved. Your local draft is still preserved.',
      )
    }
  }

  async function convert() {
    if (!initial) return
    setConversionBusy(true)
    setConversionError(null)
    setConversionMessage(null)
    try {
      let destinationId: string
      if (conversionKind === 'task') {
        if (!projectId || !taskAction.trim() || !taskDone.trim()) {
          throw new Error('Choose a Project and complete the Task fields.')
        }
        const result = await trpcClient.notes.convertNoteToTask.mutate({
          noteId: initial.id,
          projectId,
          action: taskAction,
          definitionOfDone: taskDone,
        })
        destinationId = result.destinationId
      } else if (conversionKind === 'project') {
        if (!projectName.trim() || !projectPurpose.trim() || !projectResult.trim() || !projectDone.trim()) {
          throw new Error('Complete the Project definition before converting.')
        }
        const result = await trpcClient.notes.convertNoteToProject.mutate({
          noteId: initial.id,
          name: projectName,
          purpose: projectPurpose,
          desiredResult: projectResult,
          definitionOfDone: projectDone,
        })
        destinationId = result.destinationId
      } else if (conversionKind === 'decision') {
        if (!projectId || !decisionStatement.trim() || !decisionContext.trim() || !decisionRationale.trim()) {
          throw new Error('Choose a Project and complete the Decision fields.')
        }
        const result = await trpcClient.notes.convertNoteToDecision.mutate({
          noteId: initial.id,
          projectId,
          statement: decisionStatement,
          context: decisionContext,
          rationale: decisionRationale,
        })
        destinationId = result.destinationId
      } else {
        const result = await trpcClient.notes.convertNoteToDraft.mutate({
          noteId: initial.id,
          title: title.trim() || undefined,
        })
        destinationId = result.destinationId
      }
      setConversionMessage(
        `${conversionKind[0].toUpperCase()}${conversionKind.slice(1)} created. Backlink preserved to this Note (${destinationId}).`,
      )
      await queryClient.invalidateQueries({ queryKey: [['notes']] })
      await queryClient.invalidateQueries({ queryKey: [['projects']] })
    } catch (err) {
      setConversionError(err instanceof Error ? err.message : 'The conversion could not be completed.')
    } finally {
      setConversionBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {stored ? (
        <p role="status" className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
          Recovered a local draft. Save when you are ready; unsaved changes remain on this device.
        </p>
      ) : null}
      {error ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{error}</p> : null}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
        className="flex flex-col gap-6"
      >
        <div>
          <label htmlFor="note-title" className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
            Title (optional)
          </label>
          <input
            id="note-title"
            value={title}
            onChange={(event) => { setTitle(event.target.value); markDirty() }}
            placeholder="Name this thought when it earns a name"
            className={fieldClass()}
            autoFocus={!initial}
          />
        </div>

        <section aria-label="Note content" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Content</h2>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                Keep quotations, summaries, interpretation, claims, and AI material in separate labeled blocks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setBlocks((current) => [...current, { ...EMPTY_BLOCK, id: makeId('block') }]); markDirty() }}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
            >
              Add integrity block
            </button>
          </div>

          <ol className="flex flex-col gap-3" aria-label="Integrity blocks">
            {blocks.map((block, index) => (
              <li
                key={block.id}
                className={`rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 ${block.integrity === 'direct_quotation' ? 'border-l-4 border-l-[var(--color-accent)] bg-[var(--color-canvas)]' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Block {index + 1}</span>
                  {blocks.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => { setBlocks((current) => current.filter((_, blockIndex) => blockIndex !== index)); markDirty() }}
                      className="min-h-[36px] rounded-[var(--radius-control)] px-2 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
                    >
                      Remove block
                    </button>
                  ) : null}
                </div>
                <textarea
                  aria-label={`Content block ${index + 1}`}
                  value={block.text}
                  onChange={(event) => updateBlock(index, { text: event.target.value })}
                  rows={4}
                  className={`${fieldClass()} leading-[var(--leading-reading)] ${block.integrity === 'direct_quotation' ? 'italic' : ''}`}
                />
                <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <label htmlFor={`integrity-${block.id}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                    Integrity label
                  </label>
                  <select
                    id={`integrity-${block.id}`}
                    aria-label={`Integrity for block ${index + 1}`}
                    value={block.integrity ?? ''}
                    onChange={(event) => updateBlock(index, { integrity: event.target.value || null })}
                    className="min-h-[44px] min-w-0 flex-1 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)]"
                  >
                    <option value="">Unclassified while developing</option>
                    {Object.entries(SOURCE_INTEGRITY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <label htmlFor={`source-link-${block.id}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                    Source record
                  </label>
                  <select
                    id={`source-link-${block.id}`}
                    aria-label={`Source record for block ${index + 1}`}
                    value={block.sourceRecordId ?? ''}
                    onChange={(event) => updateBlock(index, { sourceRecordId: event.target.value || null })}
                    className="min-h-[44px] min-w-0 flex-1 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-[length:var(--text-sm)]"
                  >
                    <option value="">No source record linked</option>
                    {sources.map((source, sourceIndex) => (
                      <option key={source.clientId} value={source.clientId}>
                        Source {sourceIndex + 1}: {source.reference || 'Untitled source'}
                      </option>
                    ))}
                  </select>
                </div>
                <p className={`mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)] ${block.integrity === 'direct_quotation' ? 'italic' : ''}`} role="status">
                  {block.integrity ? SOURCE_INTEGRITY_LABELS[block.integrity] : 'Unclassified while developing'}
                  {block.sourceRecordId && sourceById.has(block.sourceRecordId) ? ` · ${sourceById.get(block.sourceRecordId)?.reference}${sourceById.get(block.sourceRecordId)?.locator ? ` · ${sourceById.get(block.sourceRecordId)?.locator}` : ''}` : ''}
                  {block.integrity === 'direct_quotation' && !block.sourceRecordId ? ' · Add a source locator before using this as evidence.' : ''}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="Source records" className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Source records</h2>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Keep canonical reference and available publication details inspectable.</p>
            </div>
            <button
              type="button"
              onClick={() => { setSources((current) => [...current, { clientId: makeId('source'), reference: '', integrityType: null, author: null, publicationDate: null, accessDate: null, locator: null, excerpt: null }]); markDirty() }}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
            >
              Add source record
            </button>
          </div>

          {sources.length === 0 ? (
            <p className="rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] p-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              No source record yet. Writing can continue without one.
            </p>
          ) : (
            <ol className="flex flex-col gap-4" aria-label="Editable source records">
              {sources.map((source, index) => (
                <li key={source.clientId} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[length:var(--text-sm)] font-medium">Source {index + 1}</h3>
                    <button
                      type="button"
                      onClick={() => { setSources((current) => current.filter((_, sourceIndex) => sourceIndex !== index)); markDirty() }}
                      className="min-h-[36px] rounded-[var(--radius-control)] px-2 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] underline"
                    >
                      Remove source
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label htmlFor={`source-reference-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Canonical reference</label>
                      <input id={`source-reference-${source.clientId}`} value={source.reference} onChange={(event) => updateSource(index, { reference: event.target.value })} className={fieldClass()} />
                    </div>
                    <div>
                      <label htmlFor={`source-integrity-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Integrity supported</label>
                      <select id={`source-integrity-${source.clientId}`} value={source.integrityType ?? ''} onChange={(event) => updateSource(index, { integrityType: event.target.value || null })} className={fieldClass()}>
                        <option value="">Not specified</option>
                        {Object.entries(SOURCE_INTEGRITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`source-author-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Author</label>
                      <input id={`source-author-${source.clientId}`} value={source.author ?? ''} onChange={(event) => updateSource(index, { author: event.target.value || null })} className={fieldClass()} />
                    </div>
                    <div>
                      <label htmlFor={`source-publication-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Publication date</label>
                      <input id={`source-publication-${source.clientId}`} value={source.publicationDate ?? ''} onChange={(event) => updateSource(index, { publicationDate: event.target.value || null })} className={fieldClass()} />
                    </div>
                    <div>
                      <label htmlFor={`source-access-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Access date</label>
                      <input id={`source-access-${source.clientId}`} value={source.accessDate ?? ''} onChange={(event) => updateSource(index, { accessDate: event.target.value || null })} className={fieldClass()} />
                    </div>
                    <div>
                      <label htmlFor={`source-locator-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Locator</label>
                      <input id={`source-locator-${source.clientId}`} value={source.locator ?? ''} onChange={(event) => updateSource(index, { locator: event.target.value || null })} placeholder="Page, section, timestamp" className={fieldClass()} />
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor={`source-excerpt-${source.clientId}`} className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Excerpt (optional)</label>
                      <textarea id={`source-excerpt-${source.clientId}`} value={source.excerpt ?? ''} onChange={(event) => updateSource(index, { excerpt: event.target.value || null })} rows={2} className={`${fieldClass()} leading-[var(--leading-reading)]`} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] pt-6">
          <button type="submit" disabled={saveState === 'saving' || !hasContent} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50">
            {saveState === 'saving' ? 'Saving…' : initial ? 'Save Note' : 'Save Note'}
          </button>
          {saveState === 'saved' ? <span role="status" className="text-[length:var(--text-xs)] text-[var(--color-success)]">Saved</span> : null}
          {saveState === 'local' ? <span role="status" className="text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">Saved on this device. Not synchronized yet.</span> : null}
          <button type="button" onClick={() => void navigate({ to: '/notes' })} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            Back to Notes
          </button>
        </div>
      </form>

      {initial ? (
        <section aria-label="Convert Note" className="border-t border-[var(--color-border)] pt-6">
          <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">Turn this Note into work</h2>
          <p className="mt-1 max-w-[720px] text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
            Conversions are explicit. The new object keeps a backlink to this Note and this Note remains unchanged.
          </p>
          <div className="mt-4 flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div>
              <label htmlFor="conversion-kind" className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">Destination</label>
              <select id="conversion-kind" value={conversionKind} onChange={(event) => setConversionKind(event.target.value as ConversionKind)} className={fieldClass()}>
                <option value="task">Task</option>
                <option value="project">Project</option>
                <option value="decision">Decision</option>
                <option value="draft">Draft Note</option>
              </select>
            </div>

            {conversionKind === 'task' ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label htmlFor="conversion-project" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Project</label>
                  <select id="conversion-project" value={projectId} onChange={(event) => setProjectId(event.target.value)} className={fieldClass()}>
                    <option value="">Choose a Project</option>
                    {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="conversion-task-action" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Task action</label>
                  <input id="conversion-task-action" value={taskAction} onChange={(event) => setTaskAction(event.target.value)} className={fieldClass()} />
                </div>
                <div>
                  <label htmlFor="conversion-task-done" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Definition of done</label>
                  <input id="conversion-task-done" value={taskDone} onChange={(event) => setTaskDone(event.target.value)} className={fieldClass()} />
                </div>
              </div>
            ) : null}

            {conversionKind === 'project' ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div><label htmlFor="conversion-project-name" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Project name</label><input id="conversion-project-name" value={projectName} onChange={(event) => setProjectName(event.target.value)} className={fieldClass()} /></div>
                <div><label htmlFor="conversion-project-purpose" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Why it matters</label><input id="conversion-project-purpose" value={projectPurpose} onChange={(event) => setProjectPurpose(event.target.value)} className={fieldClass()} /></div>
                <div><label htmlFor="conversion-project-result" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Desired result</label><input id="conversion-project-result" value={projectResult} onChange={(event) => setProjectResult(event.target.value)} className={fieldClass()} /></div>
                <div><label htmlFor="conversion-project-done" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Definition of done</label><input id="conversion-project-done" value={projectDone} onChange={(event) => setProjectDone(event.target.value)} className={fieldClass()} /></div>
              </div>
            ) : null}

            {conversionKind === 'decision' ? (
              <div className="flex flex-col gap-3">
                <div><label htmlFor="decision-project" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Project</label><select id="decision-project" value={projectId} onChange={(event) => setProjectId(event.target.value)} className={fieldClass()}><option value="">Choose a Project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div>
                <div><label htmlFor="conversion-decision-statement" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Decision</label><textarea id="conversion-decision-statement" value={decisionStatement} onChange={(event) => setDecisionStatement(event.target.value)} rows={2} className={`${fieldClass()} leading-[var(--leading-reading)]`} /></div>
                <div><label htmlFor="conversion-decision-context" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Context</label><textarea id="conversion-decision-context" value={decisionContext} onChange={(event) => setDecisionContext(event.target.value)} rows={2} className={`${fieldClass()} leading-[var(--leading-reading)]`} /></div>
                <div><label htmlFor="conversion-decision-rationale" className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Rationale</label><textarea id="conversion-decision-rationale" value={decisionRationale} onChange={(event) => setDecisionRationale(event.target.value)} rows={2} className={`${fieldClass()} leading-[var(--leading-reading)]`} /></div>
              </div>
            ) : null}

            {conversionKind === 'draft' ? <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">This creates a second editable Draft Note with the source Note backlink and copied source records.</p> : null}

            {conversionError ? <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">{conversionError}</p> : null}
            {conversionMessage ? <p role="status" className="text-[length:var(--text-sm)] text-[var(--color-success)]">{conversionMessage}</p> : null}
            <button type="button" disabled={conversionBusy} onClick={() => void convert()} className="min-h-[44px] self-start rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-primary)] disabled:opacity-50">
              {conversionBusy ? 'Converting…' : 'Create with Note backlink'}
            </button>
          </div>
        </section>
      ) : null}

      {initial?.sourceNoteId ? (
        <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          This Draft Note was created from source Note {initial.sourceNoteId}.
        </p>
      ) : null}
      {initial ? (
        <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          {ORIGIN_LABELS[initial.origin] ?? initial.origin} · {initial.status}
        </p>
      ) : null}
      {initial?.sourceRecords.length ? (
        <p className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          {initial.sourceRecords.length} source record{initial.sourceRecords.length === 1 ? '' : 's'} saved and inspectable above.
        </p>
      ) : null}
      {initial ? <Link to="/notes" className="sr-only">Notes home</Link> : null}
    </div>
  )
}
