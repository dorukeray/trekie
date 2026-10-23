import { useRef, useState, type FormEvent } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { trpcClient } from '../main.tsx'
import {
  queueContinuityChange,
  useOnlineStatus,
} from '../lib/offline-continuity.ts'
import type { PlanSchedule } from './plan-sequence.tsx'

export type AgentNativeTodayPlan = {
  id: string
  date: string
  status: string
  revision: number
  mainProjectId: string
  mainProjectName: string
  mainProjectPurpose: string
  currentTaskText: string
  schedule: PlanSchedule | null
}

function timeLabel(minute: number): string {
  const hour = Math.floor(minute / 60)
  const minutes = minute % 60
  return `${hour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}

function IntentComposer() {
  const router = useRouter()
  const online = useOnlineStatus()
  const captureIdRef = useRef(crypto.randomUUID())
  const [intent, setIntent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = intent.trim()
    if (!content || saving) return

    setSaving(true)
    setError(null)
    setStatus('')
    const payload = {
      content,
      captureType: 'text' as const,
      source: 'today_intent',
      extractionStatus: 'not_attempted' as const,
    }

    try {
      if (!online) {
        await queueContinuityChange({
          type: 'capture_create',
          idempotencyKey: `capture:${captureIdRef.current}`,
          entityId: captureIdRef.current,
          payload,
        })
        setStatus('Saved on this device. It will sync when you are back online.')
      } else {
        await trpcClient.captures.createCapture.mutate({
          captureId: captureIdRef.current,
          ...payload,
        })
        await router.invalidate()
        setStatus('Added to Needs you. Trekie kept your wording intact.')
      }
      setIntent('')
      captureIdRef.current = crypto.randomUUID()
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not save that Intent. Nothing was changed — try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="agent-native-intent" aria-labelledby="intent-heading">
      <div className="agent-native-section-heading">
        <div>
          <p className="agent-native-kicker">Steer the work</p>
          <h2 id="intent-heading">What changed?</h2>
        </div>
        <span className="agent-native-section-note">One line is enough</span>
      </div>
      <form className="agent-native-intent-form" onSubmit={(event) => void submit(event)}>
        <label className="sr-only" htmlFor="agent-native-intent-input">
          Tell Trekie what changed
        </label>
        <input
          id="agent-native-intent-input"
          value={intent}
          maxLength={240}
          onChange={(event) => setIntent(event.target.value)}
          placeholder="Tell Trekie what changed or matters next"
          autoComplete="off"
          disabled={saving}
        />
        <button type="submit" disabled={saving || intent.trim().length === 0}>
          {saving ? 'Saving…' : 'Add Intent'}
        </button>
      </form>
      <p className="agent-native-intent-note">
        Trekie keeps the original line in Needs you until it can safely map the meaning.
      </p>
      {status ? <p className="agent-native-feedback" role="status">{status}</p> : null}
      {error ? <p className="agent-native-feedback agent-native-feedback-error" role="alert">{error}</p> : null}
    </section>
  )
}

function EmptyToday({ inboxCount }: { inboxCount: number }) {
  return (
    <section className="agent-native-empty" aria-labelledby="empty-today-heading">
      <p className="agent-native-kicker">No current move yet</p>
      <h2 id="empty-today-heading">Give Trekie one direction.</h2>
      <p>
        Start with a short Intent or finish the first workspace setup. Trekie will keep the
        structure private and show one executable move here.
      </p>
      <div className="agent-native-actions">
        <Link to="/onboarding" className="agent-native-button agent-native-button-primary">
          Set one direction
        </Link>
        {inboxCount > 0 ? (
          <Link to="/inbox" className="agent-native-button agent-native-button-secondary">
            Open Needs you
          </Link>
        ) : null}
      </div>
    </section>
  )
}

function ProposedPlan({
  plan,
  onAccepted,
}: {
  plan: AgentNativeTodayPlan
  onAccepted: () => Promise<void>
}) {
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function accept() {
    if (accepting) return
    setAccepting(true)
    setError(null)
    try {
      await trpcClient.plans.acceptTodayPlan.mutate({
        planId: plan.id,
        expectedRevision: plan.revision,
      })
      await onAccepted()
    } catch (caught) {
      setError(
        caught instanceof TRPCClientError
          ? caught.message
          : 'Could not accept this Today plan. Nothing was changed — try again.',
      )
    } finally {
      setAccepting(false)
    }
  }

  return (
    <section className="agent-native-proposal" aria-labelledby="proposal-heading">
      <div>
        <p className="agent-native-kicker">Agent proposal</p>
        <h2 id="proposal-heading">A Today shape is ready to review.</h2>
        <p>
          {plan.mainProjectName} · {plan.currentTaskText}
        </p>
      </div>
      <div className="agent-native-proposal-actions">
        <button type="button" onClick={() => void accept()} disabled={accepting} className="agent-native-button agent-native-button-primary">
          {accepting ? 'Accepting…' : 'Accept Today'}
        </button>
        <Link to="/projects/$projectId" params={{ projectId: plan.mainProjectId }} className="agent-native-button agent-native-button-secondary">
          Inspect Project
        </Link>
      </div>
      {error ? <p className="agent-native-feedback agent-native-feedback-error" role="alert">{error}</p> : null}
    </section>
  )
}

function CurrentWork({ plan }: { plan: AgentNativeTodayPlan }) {
  return (
    <section className="agent-native-current" aria-labelledby="current-work-heading">
      <div className="agent-native-current-topline">
        <p className="agent-native-kicker">Current work</p>
        <span className="agent-native-status agent-native-status-ready">Ready</span>
      </div>
      <h2 id="current-work-heading">{plan.currentTaskText}</h2>
      <p className="agent-native-current-project">
        <span>Project</span> {plan.mainProjectName}
      </p>
      <p className="agent-native-current-purpose">{plan.mainProjectPurpose}</p>
      <Link
        to="/projects/$projectId"
        params={{ projectId: plan.mainProjectId }}
        className="agent-native-button agent-native-button-primary"
      >
        Open work
      </Link>
    </section>
  )
}

function NextUp({ plan }: { plan: AgentNativeTodayPlan }) {
  const nextItems = (plan.schedule?.items ?? [])
    .filter((item) => item.kind !== 'fixed_event' && item.kind !== 'buffer')
    .filter((item) => item.title !== plan.currentTaskText && item.status !== 'dropped')
    .slice(0, 4)

  return (
    <section className="agent-native-next" aria-labelledby="next-up-heading">
      <div className="agent-native-section-heading">
        <div>
          <p className="agent-native-kicker">After this</p>
          <h2 id="next-up-heading">Next up</h2>
        </div>
        <span className="agent-native-section-note">Ordered by the plan</span>
      </div>
      {nextItems.length > 0 ? (
        <ol className="agent-native-next-list">
          {nextItems.map((item) => (
            <li key={item.id}>
              <span className="agent-native-next-index">{timeLabel(item.startMinute)}</span>
              <span>{item.title}</span>
              <span className="agent-native-next-duration">{item.durationMinutes}m</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="agent-native-muted">Nothing else is scheduled. The current move is enough.</p>
      )}
    </section>
  )
}

function NeedsYou({ inboxCount }: { inboxCount: number }) {
  return (
    <section className="agent-native-needs" aria-labelledby="needs-you-heading">
      <div className="agent-native-section-heading">
        <div>
          <p className="agent-native-kicker">Decision surface</p>
          <h2 id="needs-you-heading">Needs you</h2>
        </div>
        <span className="agent-native-count" aria-label={`${inboxCount} items need you`}>{inboxCount}</span>
      </div>
      {inboxCount > 0 ? (
        <>
          <p>Unresolved Intents and decisions stay here until you or an Agent can safely move them forward.</p>
          <Link to="/inbox" className="agent-native-text-link">Open Needs you <span aria-hidden="true">→</span></Link>
        </>
      ) : (
        <p>Nothing needs your judgment right now. Routine work can keep moving.</p>
      )}
    </section>
  )
}

export function AgentNativeToday({
  dateLabel,
  inboxCount,
  plan,
  acceptedPlan,
}: {
  dateLabel: string
  inboxCount: number
  plan: AgentNativeTodayPlan | null
  acceptedPlan: AgentNativeTodayPlan | null
}) {
  const router = useRouter()
  const activePlan = acceptedPlan ?? (plan?.status === 'accepted' ? plan : null)
  const proposedPlan = plan?.status === 'proposed' ? plan : null

  return (
    <div className="agent-native-today">
      <header className="agent-native-header">
        <div>
          <p className="agent-native-kicker">Today</p>
          <h1>{dateLabel}</h1>
          <p>One clear move, the work after it, and only the decisions that need you.</p>
        </div>
        <span className="agent-native-connection"><span aria-hidden="true" />Agent layer active</span>
      </header>

      {proposedPlan ? <ProposedPlan plan={proposedPlan} onAccepted={() => router.invalidate()} /> : null}
      {activePlan ? <CurrentWork plan={activePlan} /> : proposedPlan ? null : <EmptyToday inboxCount={inboxCount} />}

      {activePlan ? (
        <div className="agent-native-lower-grid">
          <NextUp plan={activePlan} />
          <NeedsYou inboxCount={inboxCount} />
        </div>
      ) : null}

      <IntentComposer />
    </div>
  )
}
