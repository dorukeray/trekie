import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { TRPCClientError } from '@trpc/client'
import { AppShell } from '../components/app-shell.tsx'
import { CaptureDialog } from '../components/capture-dialog.tsx'
import { ContextualNotes } from '../components/contextual-notes.tsx'
import {
  AVAILABILITY_LABELS,
  ORIGIN_LABELS,
  SOURCE_INTEGRITY_LABELS,
} from '../components/status-labels.ts'
import { LiveAnnouncer } from '../components/accessibility.tsx'
import { trpcClient, queryClient, trpc } from '../main.tsx'
import {
  cacheContinuityUser,
  getCachedContinuityUser,
  getFocusResumeSnapshot,
  getFocusSessionSnapshot,
  saveFocusResumeSnapshot,
  saveFocusSessionSnapshot,
  clearFocusSessionSnapshot,
  queueContinuityChange,
  syncContinuityChanges,
  useOnlineStatus,
} from '../lib/offline-continuity.ts'

type ActiveFocusView = {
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

type BlockedStateView = {
  sessionId: string
  revision: number
  projectId: string
  projectName: string
  intendedOutput: string
  currentAction: string
  blocker: {
    id: string
    type: string
    description: string | null
    intervention: string | null
    expectedEffect: string | null
    priorAction: string | null
    status: string
  } | null
}

const BLOCKER_OPTIONS = [
  { value: 'unclear-scope', label: 'Unclear scope' },
  { value: 'missing-information', label: 'Missing information' },
  { value: 'dependency', label: 'Dependency' },
  { value: 'technical', label: 'Technical' },
  { value: 'decision', label: 'Decision' },
  { value: 'access', label: 'Access' },
  { value: 'environment', label: 'Environment' },
] as const

type ResumeState = {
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

type PlanView = {
  id: string
  date: string
  capacity: 'high' | 'normal' | 'reduced'
  status: string
  mainProjectId: string
  mainProjectName: string
  mainProjectPurpose: string
  currentTaskText: string
  reasoning: string
  createdAt: string
  schedule: { items: readonly { title: string; durationMinutes: number }[] } | null
}

/** M05 §4.4: the four preset durations, ten-minute start included (PREP-04). */
const DURATION_OPTIONS = [10, 25, 50, 80] as const

/** M05 §4.7: the five result choices; none is assumed (CLOSE-01). */
const RESULT_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'meaningful_progress', label: 'Meaningful progress' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'interrupted', label: 'Interrupted' },
  { value: 'stopped_intentionally', label: 'Stopped intentionally' },
] as const

export const Route = createFileRoute('/focus')({
  loader: async () => {
    const cachedUser = getCachedContinuityUser()
    const user = await queryClient
      .fetchQuery(trpc.auth.getCurrentUser.queryOptions())
      .catch(() => cachedUser)
    if (!user) throw redirect({ to: '/signin' })
    cacheContinuityUser(user)

    const date = new Date().toLocaleDateString('en-CA')
    try {
      const [activeSession, plan] = await Promise.all([
        queryClient.fetchQuery(trpc.focus.getActiveFocus.queryOptions()),
        queryClient.fetchQuery(trpc.plans.getTodayPlan.queryOptions({ date })),
      ])

      const blockedState =
        activeSession?.state === 'blocked'
          ? await queryClient.fetchQuery(
              trpc.focus.getBlockedState.queryOptions(),
            )
          : null

      // Resume must be read fresh when Today hands off after Recovery. The
      // route may have been visited earlier in this browser session with a
      // null close, so a cached query would hide the newly accepted close.
      const resumeState = plan
        ? await trpcClient.focus.getResumeState.query({
            projectId: plan.mainProjectId,
          })
        : null

      return {
        user,
        activeSession,
        blockedState,
        plan: plan as PlanView,
        resumeState,
      }
    } catch {
      return {
        user,
        activeSession: getFocusSessionSnapshot(),
        blockedState: null,
        plan: null,
        resumeState: getFocusResumeSnapshot(),
      }
    }
  },
  component: FocusPage,
  pendingComponent: FocusPending,
})

function FocusPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p role="status" aria-live="polite" className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading Focus…
      </p>
    </div>
  )
}

type Mode = 'prep' | 'active' | 'paused' | 'blocked' | 'closing' | 'resume' | 'no-plan'

const MODE_ANNOUNCEMENTS = {
  prep: 'Focus preparation is ready. Review the intended output, first action, and duration.',
  active: 'Focus started. The timer is running and unrelated navigation is hidden.',
  paused: 'Focus is paused. Your elapsed time and notes are preserved.',
  blocked: 'Focus is blocked. The timer is paused; choose what is preventing progress.',
  closing: 'Session completion is ready. Choose a result; nothing is saved yet.',
  resume: 'Project resume is ready. Review the last result, remaining issue, and next action.',
  'no-plan': 'Focus needs an accepted Today plan before a session can begin.',
} satisfies Record<Mode, string>

function FocusPage() {
  const { user, activeSession, blockedState: initialBlocked, plan, resumeState } = Route.useLoaderData()

  const [session, setSession] = useState<ActiveFocusView | null>(activeSession)
  const [blockedState, setBlockedState] = useState<BlockedStateView | null>(
    initialBlocked,
  )
  const [resume, setResume] = useState<ResumeState | null>(resumeState)
  const online = useOnlineStatus()
  const [prefillAction, setPrefillAction] = useState<string | null>(null)
  const [closingSessionId, setClosingSessionId] = useState<string | null>(null)
  const [initialResult, setInitialResult] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const previousModeRef = useRef<Mode | null>(null)
  const nextAnnouncementRef = useRef<string | null>(null)

  const [mode, setMode] = useState<Mode>(() => {
    if (activeSession?.state === 'blocked') return 'blocked'
    if (activeSession?.state === 'paused') return 'paused'
    if (activeSession) return 'active'
    if (resumeState?.lastClose) return 'resume'
    if (plan?.status === 'accepted') return 'prep'
    return 'no-plan'
  })

  useEffect(() => {
    if (previousModeRef.current === mode) return
    previousModeRef.current = mode
    setAnnouncement(nextAnnouncementRef.current ?? MODE_ANNOUNCEMENTS[mode])
    nextAnnouncementRef.current = null
  }, [mode])

  useEffect(() => {
    if (session) {
      saveFocusSessionSnapshot(session)
    } else if (mode === 'resume') {
      clearFocusSessionSnapshot()
    }
  }, [mode, session])

  useEffect(() => {
    if (resume) saveFocusResumeSnapshot(resume)
  }, [resume])

  function transition(nextMode: Mode, nextAnnouncement?: string) {
    nextAnnouncementRef.current = nextAnnouncement ?? null
    setMode(nextMode)
  }

  return (
    <AppShell
      email={user.email}
      inboxCount={0}
      announcement={announcement}
      hideNav={mode === 'active' || mode === 'blocked' || mode === 'paused'}
    >
      {mode === 'no-plan' ? (
        <NoPlanState />
      ) : mode === 'prep' ? (
        <PrepScreen
          plan={plan!}
          initialAction={prefillAction ?? plan!.currentTaskText}
          onStarted={(started) => {
            setSession(started)
            transition('active')
          }}
        />
      ) : mode === 'active' && session ? (
        <ActiveScreen
          session={session}
          onFinish={() => {
            setClosingSessionId(session.id)
            transition('closing')
          }}
          onBlocked={(blocked) => {
            setSession((current) =>
              current
                ? { ...current, state: 'blocked', revision: current.revision + 1 }
                : current,
            )
            setBlockedState(blocked)
            transition('blocked')
          }}
          onPaused={(paused) => {
            setSession(paused)
            transition('paused')
          }}
          onRevisionChange={(revision) => {
            setSession((current) => (current ? { ...current, revision } : current))
          }}
        />
      ) : mode === 'paused' && session ? (
        <PausedScreen
          session={session}
          onResume={async () => {
            if (!online) {
              const resumed: ActiveFocusView = {
                ...session,
                state: 'active',
                pausedAt: null,
                accumulatedPauseMs:
                  session.accumulatedPauseMs +
                  (session.pausedAt
                    ? Math.max(0, Date.now() - new Date(session.pausedAt).getTime())
                    : 0),
                revision: session.revision + 1,
              }
              await queueContinuityChange({
                type: 'focus_transition',
                idempotencyKey: `${session.id}:resume:${session.revision}`,
                entityId: session.id,
                baseRevision: session.revision,
                payload: { action: 'resume' },
              })
              setSession(resumed)
              transition('active', 'Focus resumed locally. It is not synchronized yet.')
              return
            }
            const resumed = await trpcClient.focus.resumeSession.mutate({
              focusSessionId: session.id,
              expectedRevision: session.revision,
            })
            setSession(resumed)
            transition('active')
          }}
          onFinish={() => {
            setClosingSessionId(session.id)
            transition('closing')
          }}
        />
      ) : mode === 'blocked' && blockedState ? (
        <BlockedScreen
          blocked={blockedState}
          onResume={(resumed) => {
            setSession(resumed)
            setBlockedState(null)
            transition('active', 'The intervention was applied. Focus is active again and the timer is running.')
          }}
          onEndSession={(sessionId) => {
            setClosingSessionId(sessionId)
            setInitialResult('blocked')
            transition('closing')
          }}
        />
      ) : mode === 'closing' && closingSessionId ? (
        <ClosingScreen
          session={session}
          sessionId={closingSessionId}
          initialResult={initialResult}
          onSaved={(nextResume) => {
            setResume(nextResume)
            setSession(null)
            setClosingSessionId(null)
            setInitialResult(null)
            transition('resume')
          }}
        />
      ) : resume ? (
        <ResumeScreen
          resume={resume}
          onPrepareNext={() => {
            setPrefillAction(resume.nextAction)
            transition('prep')
          }}
        />
      ) : (
        <NoPlanState />
      )}
    </AppShell>
  )
}

/** M09 §7.1: an honest empty state — Focus needs an accepted plan to start. */
function NoPlanState() {
  return (
    <section className="mt-6 max-w-[640px]">
      <h1 className="text-[length:var(--text-2xl)] font-semibold tracking-tight">
        Nothing to focus on yet
      </h1>
      <p className="mt-4 text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        Focus starts from today's plan. Build a plan for one Main outcome and
        its next step, then come back here to begin.
      </p>
      <Link
        to="/today"
        className="mt-6 inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
      >
        Go to Today
      </Link>
    </section>
  )
}

/**
 * M05 §4.3 / PREP-01..04: intended output, first action, and duration are
 * present; Begin is unavailable until the output and action are named.
 */
function PrepScreen({
  plan,
  initialAction,
  onStarted,
}: {
  plan: PlanView
  initialAction: string
  onStarted: (session: ActiveFocusView) => void
}) {
  const [intendedOutput, setIntendedOutput] = useState('')
  const [firstAction, setFirstAction] = useState(initialAction)
  const [duration, setDuration] = useState<number>(
    plan.schedule?.items.find((item) => item.title === plan.currentTaskText)
      ?.durationMinutes ?? 50,
  )
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canStart = intendedOutput.trim().length > 0 && firstAction.trim().length > 0

  async function start() {
    setStarting(true)
    setError(null)
    try {
      const started = await trpcClient.focus.startFocus.mutate({
        projectId: plan.mainProjectId,
        intendedOutput,
        firstAction,
        durationMinutes: duration,
        startCapacity: plan.capacity,
      })
      onStarted(started)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not start the session. Nothing was changed — try again.',
      )
    } finally {
      setStarting(false)
    }
  }

  return (
    <section aria-label="Focus preparation" className="mt-6 max-w-[640px]">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        {plan.mainProjectName} · {plan.currentTaskText}
      </p>
      <h1 className="mt-2 text-[length:var(--text-2xl)] font-semibold tracking-tight">
        Prepare your Focus
      </h1>

      <div className="mt-6 flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-[length:var(--text-sm)] font-medium">
            Intended output
          </span>
          <textarea
            id="focus-intended-output"
            value={intendedOutput}
            onChange={(event) => setIntendedOutput(event.target.value)}
            rows={3}
            placeholder="What will exist when this session is done?"
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-[length:var(--text-sm)] font-medium">
            First action
          </span>
          <input
            id="focus-first-action"
            value={firstAction}
            onChange={(event) => setFirstAction(event.target.value)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)] focus:border-[var(--color-accent)] focus:outline-none"
          />
        </label>

        <fieldset>
          <legend className="text-[length:var(--text-sm)] font-medium">
            Duration
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {DURATION_OPTIONS.map((minutes) => (
              <label
                key={minutes}
                className="trekie-choice flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] has-[:checked]:border-[var(--color-accent)] has-[:checked]:bg-[var(--color-accent-soft)]"
              >
                <input
                  type="radio"
                  name="duration"
                  value={minutes}
                  checked={duration === minutes}
                  onChange={() => setDuration(minutes)}
                  className="sr-only"
                />
                {minutes} min
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {error ? (
        <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      <ContextualNotes projectId={plan.mainProjectId} intendedOutput={intendedOutput} />

      <button
        type="button"
        onClick={() => void start()}
        disabled={!canStart || starting}
        className="mt-6 min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
      >
        {starting ? 'Starting…' : 'Start Focus'}
      </button>
    </section>
  )
}

/** Elapsed whole seconds since the session started, excluding pause durations. */
function useElapsed(startedAt: string, state: string, pausedAt: string | null, accumulatedPauseMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (state === 'paused') return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [state])
  const pausedMs =
    state === 'paused' && pausedAt
      ? now - new Date(pausedAt).getTime()
      : 0
  const totalPauseMs = accumulatedPauseMs + pausedMs
  return Math.max(0, Math.floor((now - new Date(startedAt).getTime() - totalPauseMs) / 1000))
}

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function ActiveScreen({
  session,
  onFinish,
  onBlocked,
  onPaused,
  onRevisionChange,
}: {
  session: ActiveFocusView
  onFinish: () => void
  onBlocked: (blocked: BlockedStateView) => void
  onPaused: (paused: ActiveFocusView) => void
  onRevisionChange: (revision: number) => void
}) {
  const online = useOnlineStatus()
  const elapsed = useElapsed(session.startedAt, session.state, session.pausedAt, session.accumulatedPauseMs)
  const timeUp = elapsed >= session.durationMinutes * 60
  const elapsedMinute = Math.floor(elapsed / 60)
  const announcedMinuteRef = useRef(elapsedMinute)
  const announcedTimeUpRef = useRef(false)
  const [timerAnnouncement, setTimerAnnouncement] = useState('')
  const [reporting, setReporting] = useState(false)
  const [pausing, setPausing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState(session.notes)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [notesSync, setNotesSync] = useState<'idle' | 'saving' | 'saved' | 'local' | 'error'>('idle')

  useEffect(() => {
    saveFocusSessionSnapshot({ ...session, notes })
  }, [notes, session])

  useEffect(() => {
    if (timeUp && !announcedTimeUpRef.current) {
      announcedTimeUpRef.current = true
      setTimerAnnouncement(`Focus duration reached at ${session.durationMinutes} minutes. You can continue or finish.`)
      return
    }
    if (elapsedMinute <= announcedMinuteRef.current) return
    announcedMinuteRef.current = elapsedMinute
    setTimerAnnouncement(`${elapsedMinute} minute${elapsedMinute === 1 ? '' : 's'} elapsed.`)
  }, [elapsedMinute, session.durationMinutes, timeUp])

  async function reportBlocked() {
    setReporting(true)
    setError(null)
    try {
      if (!online) {
        await queueContinuityChange({
          type: 'focus_transition',
          idempotencyKey: `${session.id}:block:${session.revision}`,
          entityId: session.id,
          baseRevision: session.revision,
          payload: { action: 'block' },
        })
        onBlocked({
          sessionId: session.id,
          revision: session.revision + 1,
          projectId: session.projectId,
          projectName: session.projectName,
          intendedOutput: session.intendedOutput,
          currentAction: session.currentAction,
          blocker: null,
        })
        return
      }
      const blocked = await trpcClient.focus.blockSession.mutate({
        focusSessionId: session.id,
        expectedRevision: session.revision,
      })
      onBlocked(blocked)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not report the blocker. Nothing was changed — try again.',
      )
    } finally {
      setReporting(false)
    }
  }

  async function pauseSession() {
    setPausing(true)
    setError(null)
    try {
      if (!online) {
        const pausedAt = new Date().toISOString()
        await queueContinuityChange({
          type: 'focus_transition',
          idempotencyKey: `${session.id}:pause:${session.revision}`,
          entityId: session.id,
          baseRevision: session.revision,
          payload: { action: 'pause', notes },
        })
        onPaused({
          ...session,
          state: 'paused',
          pausedAt,
          notes,
          revision: session.revision + 1,
        })
        return
      }
      const paused = await trpcClient.focus.pauseSession.mutate({
        focusSessionId: session.id,
        notes,
        expectedRevision: session.revision,
      })
      onPaused(paused)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not pause the session. Nothing was changed — try again.',
      )
    } finally {
      setPausing(false)
    }
  }

  async function saveNotes() {
    setNotesSync('saving')
    try {
      if (!online) {
        await queueContinuityChange({
          type: 'focus_update_notes',
          idempotencyKey: `${session.id}:notes`,
          entityId: session.id,
          baseRevision: session.revision,
          payload: { notes },
        })
        setNotesSync('local')
        onRevisionChange(session.revision + 1)
        return
      }
      const updated = await trpcClient.focus.updateNotes.mutate({
        focusSessionId: session.id,
        notes,
        expectedRevision: session.revision,
      })
      onRevisionChange(updated.revision)
      setNotesSync('saved')
    } catch (caught) {
      if (
        online &&
        caught instanceof TRPCClientError &&
        caught.data?.code === 'CONFLICT'
      ) {
        await queueContinuityChange({
          type: 'focus_update_notes',
          idempotencyKey: `${session.id}:notes`,
          entityId: session.id,
          baseRevision: session.revision,
          payload: { notes },
        })
        await syncContinuityChanges(
          (input) => trpcClient.continuity.syncChange.mutate(input),
        )
        setNotesSync('local')
        return
      }
      setNotesSync('error')
    }
  }

  return (
    <section aria-label="Active Focus" className="mx-auto mt-10 max-w-[640px]">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        {session.projectName}
      </p>
      <h1 className="mt-2 text-[length:var(--text-2xl)] font-semibold tracking-tight">
        {session.intendedOutput}
      </h1>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Current action
        </p>
        <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
          {session.currentAction}
        </p>
      </div>

      <LiveAnnouncer message={timerAnnouncement} testId="timer-announcer" />
      <p
        role="timer"
        aria-live="off"
        aria-atomic="true"
        aria-label={`Elapsed ${formatClock(elapsed)} of ${session.durationMinutes} minutes`}
        className="mt-6 text-center text-[length:var(--text-4xl)] font-semibold tabular-nums tracking-tight"
      >
        {formatClock(elapsed)}
      </p>
      <p className="mt-1 text-center text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        of {session.durationMinutes} minutes
      </p>

      {timeUp ? (
        <p className="mt-4 text-center text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Time's up — you can continue or finish.
        </p>
      ) : null}

      <label className="mt-6 flex flex-col gap-2">
        <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Progress notes
        </span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => void saveNotes()}
          rows={3}
          placeholder="What progress have you made?"
          className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
        />
      </label>
      <LiveAnnouncer
        message={
          notesSync === 'saving'
            ? 'Progress notes are synchronizing.'
            : notesSync === 'saved'
              ? 'Progress notes synchronized.'
              : notesSync === 'local'
                ? 'Progress notes saved on this device. Not synchronized yet.'
              : notesSync === 'error'
                ? 'Progress notes are not synchronized. Try again before leaving this session.'
                : ''
        }
        testId="sync-announcer"
      />

      {error ? (
        <p role="alert" className="mt-4 text-center text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onFinish}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-6 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Finish
        </button>
        <button
          type="button"
          onClick={() => void reportBlocked()}
          disabled={reporting}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-6 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-surface-hover)] disabled:opacity-60"
        >
          {reporting ? 'Reporting…' : "I'm blocked"}
        </button>
        <button
          type="button"
          onClick={() => void pauseSession()}
          disabled={pausing}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-6 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-surface-hover)] disabled:opacity-60"
        >
          {pausing ? 'Pausing…' : 'Pause'}
        </button>
        <button
          type="button"
          onClick={() => setCaptureOpen(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-6 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-surface-hover)]"
        >
          Capture interruption
        </button>
      </div>

      {captureOpen ? (
        <CaptureDialog onClose={() => setCaptureOpen(false)} />
      ) : null}
    </section>
  )
}

/**
 * M05 §4.6: Paused Focus. Pause is not a failure state; no shame, no false
 * urgency, no congratulatory language. Plain, factual. Shows intended output,
 * elapsed time, last note, Resume Focus + Finish.
 */
function PausedScreen({
  session,
  onResume,
  onFinish,
}: {
  session: ActiveFocusView
  onResume: () => void
  onFinish: () => void
}) {
  const elapsed = useElapsed(session.startedAt, session.state, session.pausedAt, session.accumulatedPauseMs)
  const [resuming, setResuming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [captureOpen, setCaptureOpen] = useState(false)

  async function handleResume() {
    setResuming(true)
    setError(null)
    try {
      await onResume()
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not resume the session. Try again.',
      )
    } finally {
      setResuming(false)
    }
  }

  return (
    <section aria-label="Paused Focus" className="mx-auto mt-10 max-w-[640px]">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        {session.projectName}
      </p>
      <h1 className="mt-2 text-[length:var(--text-2xl)] font-semibold tracking-tight">
        {session.intendedOutput}
      </h1>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Elapsed time
        </p>
        <p className="mt-1 text-[length:var(--text-2xl)] font-semibold tabular-nums">
          {formatClock(elapsed)}
        </p>
      </div>

      {session.notes ? (
        <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Last note
          </p>
          <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
            {session.notes}
          </p>
        </div>
      ) : null}

      <p className="mt-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        This session is paused. Resume when you're ready.
      </p>

      {error ? (
        <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => void handleResume()}
          disabled={resuming}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-6 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          {resuming ? 'Resuming…' : 'Resume Focus'}
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-6 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-surface-hover)]"
        >
          Finish session
        </button>
        <button
          type="button"
          onClick={() => setCaptureOpen(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-6 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-surface-hover)]"
        >
          Capture interruption
        </button>
      </div>

      {captureOpen ? (
        <CaptureDialog onClose={() => setCaptureOpen(false)} />
      ) : null}
    </section>
  )
}

function BlockedScreen({
  blocked,
  onResume,
  onEndSession,
}: {
  blocked: BlockedStateView
  onResume: (resumed: ActiveFocusView) => void
  onEndSession: (sessionId: string) => void
}) {
  const [phase, setPhase] = useState<'diagnosis' | 'intervention'>(
    blocked.blocker ? 'intervention' : 'diagnosis',
  )
  const [selectedType, setSelectedType] = useState<string>(
    blocked.blocker?.type ?? '',
  )
  const [description, setDescription] = useState<string>(
    blocked.blocker?.description ?? '',
  )
  const [editedIntervention, setEditedIntervention] = useState<string>(
    blocked.blocker?.intervention ?? '',
  )
  const [activeBlocker, setActiveBlocker] = useState(
    blocked.blocker ?? null,
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submitBlockerType() {
    setLoading(true)
    setError(null)
    try {
      const result = await trpcClient.focus.classifyBlocker.mutate({
        focusSessionId: blocked.sessionId,
        blockerType: selectedType,
        description: description || undefined,
        expectedRevision: blocked.revision,
      })
      setEditedIntervention(result.blocker?.intervention ?? '')
      setActiveBlocker(result.blocker)
      setPhase('intervention')
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not classify the blocker. Try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function applyIntervention() {
    if (!activeBlocker) return
    setLoading(true)
    setError(null)
    try {
      const resumed = await trpcClient.focus.useIntervention.mutate({
        focusSessionId: blocked.sessionId,
        blockerId: activeBlocker.id,
        appliedIntervention: editedIntervention,
        expectedRevision: blocked.revision,
      })
      onResume(resumed)
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : 'Could not apply the intervention. Try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  const interventionReady =
    phase === 'intervention' && editedIntervention.trim().length > 0

  return (
    <section aria-label="Blocked Focus" className="mx-auto mt-10 max-w-[640px]">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        {blocked.projectName}
      </p>
      <h1 className="mt-2 text-[length:var(--text-2xl)] font-semibold tracking-tight">
        {blocked.intendedOutput}
      </h1>

      {activeBlocker?.priorAction ? (
        <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Current action before blocker
          </p>
          <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
            {activeBlocker.priorAction}
          </p>
        </div>
      ) : null}

      {phase === 'diagnosis' && !activeBlocker ? (
        <div className="mt-6 flex flex-col gap-5">
          <fieldset>
            <legend className="text-[length:var(--text-sm)] font-medium">
              What is blocking you?
            </legend>
            <div className="mt-3 flex flex-col gap-2">
              {BLOCKER_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="trekie-choice flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] has-[:checked]:border-[var(--color-accent)] has-[:checked]:bg-[var(--color-accent-soft)]"
                >
                  <input
                    type="radio"
                    name="blocker-type"
                    value={option.value}
                    checked={selectedType === option.value}
                    onChange={() => setSelectedType(option.value)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <label htmlFor="blocked-description" className="flex flex-col gap-2">
            <span className="text-[length:var(--text-sm)] font-medium">
              Description (optional)
            </span>
            <textarea
              id="blocked-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>

          {error ? (
            <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => void submitBlockerType()}
            disabled={!selectedType || loading}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            {loading ? 'Classifying…' : 'Classify blocker'}
          </button>
        </div>
      ) : phase === 'intervention' || activeBlocker ? (
        <div className="mt-6 flex flex-col gap-5">
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Recommended intervention
            </p>
            <label htmlFor="blocked-intervention" className="mt-2 flex flex-col gap-2">
              <span className="text-[length:var(--text-sm)] font-medium">
                Edit intervention if needed
              </span>
              <textarea
                id="blocked-intervention"
                value={editedIntervention}
                onChange={(event) => setEditedIntervention(event.target.value)}
                rows={3}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            {activeBlocker?.expectedEffect ? (
              <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                Expected effect: {activeBlocker.expectedEffect}
              </p>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void applyIntervention()}
              disabled={!interventionReady || loading}
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
            >
              {loading ? 'Applying…' : 'Use this intervention'}
            </button>
            <button
              type="button"
              onClick={() => onEndSession(blocked.sessionId)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-5 text-[length:var(--text-sm)] font-medium hover:bg-[var(--color-surface-hover)]"
            >
              End session as blocked
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}

/**
 * M05 §4.7 / CLOSE-01..03: choosing a result never assumes one; the close
 * fields are drafts until Save and close. An unfinished Active project cannot
 * close without a next action.
 */
function ClosingScreen({
  session,
  sessionId,
  initialResult,
  onSaved,
}: {
  session: ActiveFocusView | null
  sessionId: string
  initialResult?: string | null
  onSaved: (resume: ResumeState) => void
}) {
  const online = useOnlineStatus()
  const closeIdRef = useRef(crypto.randomUUID())
  const [result, setResult] = useState<string | null>(initialResult ?? null)
  const [progressSummary, setProgressSummary] = useState('')
  const [remainingIssue, setRemainingIssue] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [restartSummary, setRestartSummary] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const meaningful = result === 'meaningful_progress'
  const completed = result === 'completed'
  const needsSummary = meaningful || completed
  const canSave =
    result !== null &&
    (!needsSummary || progressSummary.trim().length > 0) &&
    (!meaningful || remainingIssue.trim().length > 0) &&
    nextAction.trim().length > 0

  async function save() {
    if (!result) return
    setSaving(true)
    setError(null)
    try {
      if (!online) {
        if (!session) {
          setError('The local Focus session could not be recovered. Nothing was reported as saved.')
          return
        }
        await queueContinuityChange({
          type: 'session_close',
          idempotencyKey: `${session.id}:close:${closeIdRef.current}`,
          entityId: session.id,
          baseRevision: session.revision,
          baseProjectRevision: session.projectRevision,
          payload: {
            closeId: closeIdRef.current,
            result,
            progressSummary,
            remainingIssue,
            nextAction,
            restartSummary,
          },
        })
        const localResume: ResumeState = {
          projectId: session.projectId,
          projectName: session.projectName,
          projectStatus: 'active',
          nextAction: nextAction.trim() || null,
          lastClose: {
            result,
            progressSummary,
            remainingIssue: remainingIssue.trim() || null,
            nextAction: nextAction.trim() || null,
            restartSummary: restartSummary.trim() || null,
            closedAt: new Date().toISOString(),
          },
        }
        clearFocusSessionSnapshot()
        saveFocusResumeSnapshot(localResume)
        onSaved(localResume)
        return
      }
      const resume = await trpcClient.focus.finishFocus.mutate({
        focusSessionId: sessionId,
        expectedRevision: session?.revision,
        expectedProjectRevision: session?.projectRevision,
        closeId: closeIdRef.current,
        result,
        progressSummary,
        remainingIssue,
        nextAction,
        restartSummary,
      })
      onSaved(resume)
    } catch (caught) {
      if (
        online &&
        session &&
        caught instanceof TRPCClientError &&
        caught.data?.code === 'CONFLICT'
      ) {
        await queueContinuityChange({
          type: 'session_close',
          idempotencyKey: `${session.id}:close:${closeIdRef.current}`,
          entityId: session.id,
          baseRevision: session.revision,
          baseProjectRevision: session.projectRevision,
          payload: {
            closeId: closeIdRef.current,
            result,
            progressSummary,
            remainingIssue,
            nextAction,
            restartSummary,
          },
        })
        await syncContinuityChanges(
          (input) => trpcClient.continuity.syncChange.mutate(input),
        )
        setError('This close is stale. Review both versions in Synchronization status.')
        return
      }
      setError(
        caught instanceof TRPCClientError && caught.data?.code === 'BAD_REQUEST'
          ? caught.message
          : caught instanceof TRPCClientError && caught.data?.code === 'CONFLICT'
            ? caught.message
            : 'Could not save the close. Nothing was changed — try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label="Session completion" className="mt-6 max-w-[640px]">
      <h1 className="text-[length:var(--text-2xl)] font-semibold tracking-tight">
        How did it go?
      </h1>
      {!online ? (
        <p role="status" className="mt-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          Offline — this close will be saved on this device before you return to the Project. It is not synchronized yet.
        </p>
      ) : null}

      <fieldset className="mt-6">
        <legend className="text-[length:var(--text-sm)] font-medium">
          Result
        </legend>
        <div className="mt-3 flex flex-col gap-2">
          {RESULT_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="trekie-choice flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] has-[:checked]:border-[var(--color-accent)] has-[:checked]:bg-[var(--color-accent-soft)]"
            >
              <input
                type="radio"
                name="result"
                value={option.value}
                checked={result === option.value}
                onChange={() => setResult(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      {result ? (
        <div className="mt-6 flex flex-col gap-5">
          {needsSummary ? (
            <label className="flex flex-col gap-2">
              <span className="text-[length:var(--text-sm)] font-medium">
                Progress summary
              </span>
              <textarea
                value={progressSummary}
                onChange={(event) => setProgressSummary(event.target.value)}
                rows={3}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          ) : null}

          {meaningful ? (
            <label className="flex flex-col gap-2">
              <span className="text-[length:var(--text-sm)] font-medium">
                Remaining issue
              </span>
              <textarea
                value={remainingIssue}
                onChange={(event) => setRemainingIssue(event.target.value)}
                rows={2}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          ) : null}

          <label className="flex flex-col gap-2">
            <span className="text-[length:var(--text-sm)] font-medium">
              Next action
            </span>
            <input
              value={nextAction}
              onChange={(event) => setNextAction(event.target.value)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[length:var(--text-base)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-[length:var(--text-sm)] font-medium">
              Restart summary
            </span>
            <textarea
              value={restartSummary}
              onChange={(event) => setRestartSummary(event.target.value)}
              rows={2}
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] leading-[var(--leading-reading)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void save()}
        disabled={!canSave || saving}
        className="mt-6 min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save and close'}
      </button>
    </section>
  )
}

/**
 * M05 §4.8 / RESUME-01..03: the Project stays unfinished; the accepted close
 * is the source of the resume content, and Prepare next Focus opens
 * preparation with the recorded next action.
 */
function ResumeScreen({
  resume,
  onPrepareNext,
}: {
  resume: ResumeState
  onPrepareNext: () => void
}) {
  const close = resume.lastClose

  return (
    <section aria-label="Project resume" className="mt-6 max-w-[640px]">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        {resume.projectName} · {resume.projectStatus}
      </p>
      <h1 className="mt-2 text-[length:var(--text-2xl)] font-semibold tracking-tight">
        Where you left off
      </h1>

      {close ? (
        <div className="mt-6 flex flex-col gap-4">
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Last session · {close.result}
            </p>
            <p className="mt-2 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {close.progressSummary}
            </p>
          </div>

          {close.remainingIssue ? (
            <div>
              <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Remaining issue
              </p>
              <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {close.remainingIssue}
              </p>
            </div>
          ) : null}

          {close.restartSummary ? (
            <div>
              <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Restart summary
              </p>
              <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {close.restartSummary}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
          Next action
        </p>
        <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
          {resume.nextAction ?? 'No next action yet.'}
        </p>
      </div>

      {/* Project context (M13 §12.4, US-38): linked Notes and files with
          source and origin visible, so resuming starts from what exists. */}
      <LinkedProjectContext projectId={resume.projectId} />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onPrepareNext}
          disabled={!resume.nextAction}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
        >
          Prepare next Focus
        </button>
        <Link
          to="/today"
          className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)]"
        >
          Return to Today
        </Link>
      </div>
    </section>
  )
}

/**
 * M13 §12.4 / US-38: Project context on Resume — the linked Notes and file
 * references, with source and origin visible. An unavailable file reference
 * still appears (its history is never removed).
 */
function LinkedProjectContext({ projectId }: { projectId: string }) {
  const notesQuery = useQuery(trpc.notes.listProjectNotes.queryOptions(projectId))
  const filesQuery = useQuery(trpc.notes.listProjectFiles.queryOptions(projectId))
  const notes = notesQuery.data ?? []
  const files = filesQuery.data ?? []

  if (notes.length === 0 && files.length === 0) return null

  return (
    <div className="mt-6" aria-label="Project context">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        Notes and files for this project
      </p>
      <ul className="mt-2 flex flex-col gap-2" role="list">
        {notes.map((note) => (
          <li
            key={note.id}
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
          >
            <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
              {note.title ?? note.content.slice(0, 120)}
            </p>
            <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              {note.sourceIntegrity
                ? SOURCE_INTEGRITY_LABELS[note.sourceIntegrity] ??
                  note.sourceIntegrity
                : 'Unclassified source'}{' '}
              · {ORIGIN_LABELS[note.origin] ?? note.origin}
            </p>
          </li>
        ))}
        {files.map((file) => (
          <li
            key={file.id}
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
          >
            <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
              {file.name}
            </p>
            <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              {file.source ? `${file.source} · ` : ''}
              {ORIGIN_LABELS[file.origin] ?? file.origin} ·{' '}
              {AVAILABILITY_LABELS[file.availability] ?? file.availability}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
