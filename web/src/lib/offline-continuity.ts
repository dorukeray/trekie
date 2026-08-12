import { useEffect, useSyncExternalStore, useState } from 'react'
import type {
  ContinuityChangeInput,
  ContinuitySyncResult,
} from '@trekie/api/src/trpc/routers/continuity.ts'
import { recoveryNotice } from '@trekie/api/src/domain/continuity.ts'

export type LocalContinuityRecord = {
  idempotencyKey: string
  input: unknown
  status: 'pending' | 'failed' | 'stale' | 'conflict'
  error: unknown
  outcome: unknown
  updatedAt: number
}

export type ContinuitySyncFunction = (
  input: ContinuityChangeInput,
) => Promise<ContinuitySyncResult>

const DB_NAME = 'trekie-continuity-v1'
const DB_VERSION = 1
const CHANGE_STORE = 'changes'
const USER_KEY = 'trekie.continuity.user'
const FOCUS_SESSION_KEY = 'trekie.continuity.focus-session'
const FOCUS_RESUME_KEY = 'trekie.continuity.focus-resume'

const localRecordSchema = {
  status: new Set(['pending', 'failed', 'stale', 'conflict']),
}

let databasePromise: Promise<IDBDatabase | null> | null = null
let memoryRecords: Array<LocalContinuityRecord> = []
let recordSnapshot: ReadonlyArray<LocalContinuityRecord> = []
const listeners = new Set<() => void>()

function isBrowser() {
  return typeof window !== 'undefined'
}

function notify() {
  for (const listener of listeners) listener()
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!isBrowser() || !window.indexedDB) return Promise.resolve(null)
  const existing = databasePromise
  if (existing) return existing

  databasePromise = new Promise<IDBDatabase | null>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(CHANGE_STORE)) {
        request.result.createObjectStore(CHANGE_STORE, { keyPath: 'idempotencyKey' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB is unavailable.'))
  }).catch(() => null)
  return databasePromise
}

async function readIndexedRecords(): Promise<Array<LocalContinuityRecord>> {
  const database = await openDatabase()
  if (!database) return [...memoryRecords]
  return new Promise((resolve) => {
    const transaction = database.transaction(CHANGE_STORE, 'readonly')
    const request = transaction.objectStore(CHANGE_STORE).getAll()
    request.onsuccess = () => {
      const raw: unknown = request.result
      if (!Array.isArray(raw)) {
        resolve([])
        return
      }
      const records: Array<LocalContinuityRecord> = []
      for (const value of raw) {
        if (!isLocalRecord(value)) continue
        records.push(value)
      }
      resolve(records.sort((left, right) => left.updatedAt - right.updatedAt))
    }
    request.onerror = () => resolve([])
  })
}

function isContinuityInput(value: unknown): value is ContinuityChangeInput {
  if (!value || typeof value !== 'object') return false
  const candidate = Object.fromEntries(Object.entries(value))
  if (
    typeof candidate.type !== 'string' ||
    typeof candidate.idempotencyKey !== 'string' ||
    typeof candidate.entityId !== 'string' ||
    !candidate.payload ||
    typeof candidate.payload !== 'object'
  ) return false
  if ('baseRevision' in candidate && typeof candidate.baseRevision !== 'number') return false
  return [
    'capture_create',
    'note_create',
    'note_update',
    'focus_update_notes',
    'focus_transition',
    'session_close',
  ].includes(candidate.type)
}

export function isContinuityResult(value: unknown): value is ContinuitySyncResult {
  if (!value || typeof value !== 'object') return false
  const candidate = Object.fromEntries(Object.entries(value))
  if (
    typeof candidate.status !== 'string' ||
    typeof candidate.idempotencyKey !== 'string' ||
    typeof candidate.entityId !== 'string'
  ) return false
  if (candidate.status === 'synchronized' || candidate.status === 'duplicate') {
    return typeof candidate.serverRevision === 'number'
  }
  if (candidate.status === 'failed') return typeof candidate.message === 'string'
  if (candidate.status === 'stale' || candidate.status === 'conflict') {
    return (
      typeof candidate.scope === 'string' &&
      typeof candidate.baseRevision === 'number' &&
      typeof candidate.serverRevision === 'number' &&
      typeof candidate.serverUpdatedAt === 'string' &&
      typeof candidate.conflictId === 'string' &&
      typeof candidate.localVersion === 'object' &&
      candidate.localVersion !== null &&
      typeof candidate.serverVersion === 'object' &&
      candidate.serverVersion !== null
    )
  }
  return false
}

function isLocalRecord(value: unknown): value is LocalContinuityRecord {
  if (!value || typeof value !== 'object') return false
  const candidate = Object.fromEntries(Object.entries(value))
  return (
    typeof candidate.idempotencyKey === 'string' &&
    isContinuityInput(candidate.input) &&
    typeof candidate.status === 'string' &&
    localRecordSchema.status.has(candidate.status) &&
    (candidate.error === null || typeof candidate.error === 'string') &&
    (candidate.outcome === null || isContinuityResult(candidate.outcome)) &&
    typeof candidate.updatedAt === 'number'
  )
}

async function writeIndexedRecord(record: LocalContinuityRecord): Promise<void> {
  const database = await openDatabase()
  if (!database) {
    memoryRecords = [
      ...memoryRecords.filter((item) => item.idempotencyKey !== record.idempotencyKey),
      record,
    ]
    return
  }
  await new Promise<void>((resolve) => {
    const transaction = database.transaction(CHANGE_STORE, 'readwrite')
    transaction.objectStore(CHANGE_STORE).put(record)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => resolve()
    transaction.onabort = () => resolve()
  })
}

async function deleteIndexedRecord(idempotencyKey: string): Promise<void> {
  const database = await openDatabase()
  if (!database) {
    memoryRecords = memoryRecords.filter((item) => item.idempotencyKey !== idempotencyKey)
    return
  }
  await new Promise<void>((resolve) => {
    const transaction = database.transaction(CHANGE_STORE, 'readwrite')
    transaction.objectStore(CHANGE_STORE).delete(idempotencyKey)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => resolve()
    transaction.onabort = () => resolve()
  })
}

async function refreshRecords() {
  recordSnapshot = await readIndexedRecords()
  notify()
}

export async function listContinuityChanges() {
  return readIndexedRecords()
}

export async function queueContinuityChange(input: ContinuityChangeInput): Promise<void> {
  await writeIndexedRecord({
    idempotencyKey: input.idempotencyKey,
    input,
    status: 'pending',
    error: null,
    outcome: null,
    updatedAt: Date.now(),
  })
  await refreshRecords()
}

export async function removeContinuityChange(idempotencyKey: string): Promise<void> {
  await deleteIndexedRecord(idempotencyKey)
  await refreshRecords()
}

export async function retryContinuityChange(idempotencyKey: string): Promise<void> {
  const records = await readIndexedRecords()
  const record = records.find((item) => item.idempotencyKey === idempotencyKey)
  if (!record) return
  await writeIndexedRecord({ ...record, status: 'pending', error: null, updatedAt: Date.now() })
  await refreshRecords()
}

export async function removeResolvedConflict(conflictId: string): Promise<void> {
  const records = await readIndexedRecords()
  const record = records.find(
    (item) => {
      if (!isContinuityResult(item.outcome)) return false
      if (item.outcome.status !== 'stale' && item.outcome.status !== 'conflict') return false
      return item.outcome.conflictId === conflictId
    },
  )
  if (record) await removeContinuityChange(record.idempotencyKey)
}

export async function syncContinuityChanges(
  sync: ContinuitySyncFunction,
  includeFailed = false,
): Promise<void> {
  if (isBrowser() && !navigator.onLine) return
  const records = await readIndexedRecords()
  for (const record of records) {
    if (record.status !== 'pending' && !(includeFailed && record.status === 'failed')) continue
    if (!isContinuityInput(record.input)) {
      await writeIndexedRecord({
        ...record,
        status: 'failed',
        error: 'This saved local change is not valid and was not synchronized.',
        updatedAt: Date.now(),
      })
      continue
    }
    try {
      const outcome = await sync(record.input)
      if (outcome.status === 'synchronized' || outcome.status === 'duplicate') {
        await deleteIndexedRecord(record.idempotencyKey)
        continue
      }
      if (outcome.status === 'stale' || outcome.status === 'conflict') {
        await writeIndexedRecord({
          ...record,
          status: outcome.status,
          error: null,
          outcome,
          updatedAt: Date.now(),
        })
        continue
      }
      if (outcome.status === 'failed') {
        await writeIndexedRecord({
          ...record,
          status: 'failed',
          error: outcome.message,
          outcome,
          updatedAt: Date.now(),
        })
      }
    } catch {
      await writeIndexedRecord({
        ...record,
        status: 'failed',
        error: 'The server could not be reached. This change remains on this device.',
        outcome: null,
        updatedAt: Date.now(),
      })
    }
  }
  await refreshRecords()
}

export function useContinuityRecords(): ReadonlyArray<LocalContinuityRecord> {
  useEffect(() => {
    void refreshRecords()
  }, [])
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => recordSnapshot,
    () => [],
  )
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine,
  )
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

export function cacheContinuityUser(user: { id: string; email: string }) {
  if (!isBrowser()) return
  window.localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function getCachedContinuityUser(): { id: string; email: string } | null {
  if (!isBrowser()) return null
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(USER_KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return null
    const candidate = Object.fromEntries(Object.entries(raw))
    if (typeof candidate.id !== 'string' || typeof candidate.email !== 'string') return null
    return { id: candidate.id, email: candidate.email }
  } catch {
    return null
  }
}

export type LocalFocusSession = {
  id: string
  revision: number
  projectRevision: number
  projectId: string
  projectName: string
  intendedOutput: string
  firstAction: string
  currentAction: string
  durationMinutes: number
  startedAt: string
  state: string
  notes: string
  pausedAt: string | null
  accumulatedPauseMs: number
}

export type LocalResumeState = {
  projectId: string
  projectName: string
  projectStatus: string
  nextAction: string | null
  lastClose: {
    result: string
    progressSummary: string
    remainingIssue: string | null
    nextAction: string | null
    restartSummary: string | null
    closedAt: string
  } | null
}

const focusSessionFields = [
  'id',
  'revision',
  'projectRevision',
  'projectId',
  'projectName',
  'intendedOutput',
  'firstAction',
  'currentAction',
  'durationMinutes',
  'startedAt',
  'state',
  'notes',
  'pausedAt',
  'accumulatedPauseMs',
] as const

function readFocusSession(value: unknown): LocalFocusSession | null {
  if (!value || typeof value !== 'object') return null
  const candidate = Object.fromEntries(Object.entries(value))
  if (focusSessionFields.some((field) => !(field in candidate))) return null
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.revision !== 'number' ||
    typeof candidate.projectRevision !== 'number' ||
    typeof candidate.projectId !== 'string' ||
    typeof candidate.projectName !== 'string' ||
    typeof candidate.intendedOutput !== 'string' ||
    typeof candidate.firstAction !== 'string' ||
    typeof candidate.currentAction !== 'string' ||
    typeof candidate.durationMinutes !== 'number' ||
    typeof candidate.startedAt !== 'string' ||
    typeof candidate.state !== 'string' ||
    typeof candidate.notes !== 'string' ||
    (candidate.pausedAt !== null && typeof candidate.pausedAt !== 'string') ||
    typeof candidate.accumulatedPauseMs !== 'number'
  ) return null
  return {
    id: candidate.id,
    revision: candidate.revision,
    projectRevision: candidate.projectRevision,
    projectId: candidate.projectId,
    projectName: candidate.projectName,
    intendedOutput: candidate.intendedOutput,
    firstAction: candidate.firstAction,
    currentAction: candidate.currentAction,
    durationMinutes: candidate.durationMinutes,
    startedAt: candidate.startedAt,
    state: candidate.state,
    notes: candidate.notes,
    pausedAt: candidate.pausedAt,
    accumulatedPauseMs: candidate.accumulatedPauseMs,
  }
}

export function saveFocusSessionSnapshot(session: LocalFocusSession) {
  if (!isBrowser()) return
  window.localStorage.setItem(FOCUS_SESSION_KEY, JSON.stringify(session))
}

export function getFocusSessionSnapshot(): LocalFocusSession | null {
  if (!isBrowser()) return null
  try {
    return readFocusSession(JSON.parse(window.localStorage.getItem(FOCUS_SESSION_KEY) ?? 'null'))
  } catch {
    return null
  }
}

export function clearFocusSessionSnapshot() {
  if (!isBrowser()) return
  window.localStorage.removeItem(FOCUS_SESSION_KEY)
}

export function saveFocusResumeSnapshot(resume: LocalResumeState) {
  if (!isBrowser()) return
  window.localStorage.setItem(FOCUS_RESUME_KEY, JSON.stringify(resume))
}

export function getFocusResumeSnapshot(): LocalResumeState | null {
  if (!isBrowser()) return null
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(FOCUS_RESUME_KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return null
    const candidate = Object.fromEntries(Object.entries(raw))
    if (
      typeof candidate.projectId !== 'string' ||
      typeof candidate.projectName !== 'string' ||
      typeof candidate.projectStatus !== 'string' ||
      (candidate.nextAction !== null && typeof candidate.nextAction !== 'string')
    ) return null
    const close = candidate.lastClose
    if (close !== null && typeof close !== 'object') return null
    const closeRecord = close === null ? null : Object.fromEntries(Object.entries(close))
    let closeValue: LocalResumeState['lastClose'] = null
    if (closeRecord) {
      const result = closeRecord.result
      const progressSummary = closeRecord.progressSummary
      const remainingIssue = closeRecord.remainingIssue
      const closeNextAction = closeRecord.nextAction
      const restartSummary = closeRecord.restartSummary
      const closedAt = closeRecord.closedAt
      if (
        typeof result !== 'string' ||
        typeof progressSummary !== 'string' ||
        (remainingIssue !== null && typeof remainingIssue !== 'string') ||
        (closeNextAction !== null && typeof closeNextAction !== 'string') ||
        (restartSummary !== null && typeof restartSummary !== 'string') ||
        typeof closedAt !== 'string'
      ) return null
      closeValue = {
        result,
        progressSummary,
        remainingIssue,
        nextAction: closeNextAction,
        restartSummary,
        closedAt,
      }
    }
    const projectId = candidate.projectId
    const projectName = candidate.projectName
    const projectStatus = candidate.projectStatus
    const nextAction = candidate.nextAction
    return {
      projectId,
      projectName,
      projectStatus,
      nextAction,
      lastClose: closeValue,
    }
  } catch {
    return null
  }
}

export function clearFocusResumeSnapshot() {
  if (!isBrowser()) return
  window.localStorage.removeItem(FOCUS_RESUME_KEY)
}

export function continuityRecoveryNotice(status: 'pending' | 'failed' | 'conflict') {
  return recoveryNotice(status)
}

export function getCachedNoteDraft(noteId: string) {
  if (!isBrowser()) return null
  try {
    const raw: unknown = JSON.parse(
      window.localStorage.getItem(`trekie.note-draft.${noteId}`) ?? 'null',
    )
    if (!raw || typeof raw !== 'object') return null
    const candidate = Object.fromEntries(Object.entries(raw))
    const title = candidate.title
    const blocks = candidate.blocks
    const sources = candidate.sources
    if (
      typeof title !== 'string' ||
      !Array.isArray(blocks) ||
      !Array.isArray(sources) ||
      blocks.some((block) => !block || typeof block !== 'object') ||
      sources.some((source) => !source || typeof source !== 'object')
    ) return null
    return {
      id: noteId,
      revision: 1,
      title: title || null,
      content: blocks
        .map((block) => Object.fromEntries(Object.entries(block)).text)
        .filter((text): text is string => typeof text === 'string')
        .join('\n\n'),
      sourceIntegrity: null,
      sourceNoteId: null,
      blocks: blocks.map((block) => {
        const value = Object.fromEntries(Object.entries(block))
        return {
          id: typeof value.id === 'string' ? value.id : crypto.randomUUID(),
          text: typeof value.text === 'string' ? value.text : '',
          integrity: typeof value.integrity === 'string' ? value.integrity : null,
          sourceRecordId:
            typeof value.sourceRecordId === 'string' ? value.sourceRecordId : null,
        }
      }),
      sourceRecords: sources.map((source) => {
        const value = Object.fromEntries(Object.entries(source))
        return {
          id: typeof value.id === 'string' ? value.id : crypto.randomUUID(),
          reference: typeof value.reference === 'string' ? value.reference : '',
          integrityType:
            typeof value.integrityType === 'string' ? value.integrityType : null,
          author: typeof value.author === 'string' ? value.author : null,
          publicationDate:
            typeof value.publicationDate === 'string' ? value.publicationDate : null,
          accessDate: typeof value.accessDate === 'string' ? value.accessDate : null,
          locator: typeof value.locator === 'string' ? value.locator : null,
          excerpt: typeof value.excerpt === 'string' ? value.excerpt : null,
          createdAt: new Date().toISOString(),
        }
      }),
      origin: 'user',
      status: 'draft',
      createdAt: new Date().toISOString(),
    }
  } catch {
    return null
  }
}
