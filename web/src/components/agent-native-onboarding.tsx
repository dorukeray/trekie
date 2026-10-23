import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { queryClient, trpc, trpcClient } from '../main.tsx'

type OnboardingState = Awaited<ReturnType<typeof trpcClient.onboarding.getState.query>>
type Plan = NonNullable<OnboardingState['plan']>

function localDate() {
  return new Date().toLocaleDateString('en-CA')
}

function errorMessage(caught: unknown, fallback: string) {
  if (caught instanceof TRPCClientError) return caught.message
  return caught instanceof Error ? caught.message : fallback
}

function applyState(next: OnboardingState) {
  queryClient.setQueryData(trpc.onboarding.getState.queryKey(), next)
}

function SetupForm({
  value,
  busy,
  onChange,
  onSubmit,
  onDefer,
  deferred,
}: {
  value: string
  busy: boolean
  onChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onDefer: () => void
  deferred: boolean
}) {
  return (
    <section className="agent-onboarding-form" aria-labelledby="setup-form-heading">
      <div className="agent-onboarding-form-heading">
        <div>
          <p className="agent-onboarding-kicker">One line is enough</p>
          <h2 id="setup-form-heading">What do you want moving?</h2>
        </div>
        <span className="agent-onboarding-form-limit">240 characters</span>
      </div>
      <form onSubmit={onSubmit}>
        <label htmlFor="agent-onboarding-intent">Your result</label>
        <input
          id="agent-onboarding-intent"
          value={value}
          maxLength={240}
          onChange={(event) => onChange(event.target.value)}
          placeholder="For example: prepare the customer interview"
          autoComplete="off"
          autoFocus
          disabled={busy}
        />
        <div className="agent-onboarding-actions">
          <button type="submit" className="agent-onboarding-button agent-onboarding-button-primary" disabled={busy || value.trim().length === 0}>
            {busy ? 'Preparing…' : 'Build my starting point'}
          </button>
          <button type="button" className="agent-onboarding-text-button" disabled={busy} onClick={onDefer}>
            {deferred ? 'Keep this for later' : 'I’ll do this later'}
          </button>
        </div>
      </form>
      <p className="agent-onboarding-note">
        Trekie will fill in the missing structure, show it to you, and wait for your approval.
      </p>
    </section>
  )
}

function StartingPointDraft({
  state,
  busy,
  onPrepare,
  onEdit,
}: {
  state: OnboardingState
  busy: boolean
  onPrepare: () => void
  onEdit: () => void
}) {
  const draft = state.projectDraft
  if (!draft) return null

  return (
    <section className="agent-onboarding-review" aria-labelledby="starting-point-heading">
      <p className="agent-onboarding-kicker">Trekie heard</p>
      <h2 id="starting-point-heading">A small starting point, ready to inspect.</h2>
      <p className="agent-onboarding-review-intro">
        This is a generated structure from your line. It stays private and remains a proposal until you accept it.
      </p>
      <dl className="agent-onboarding-data">
        <div>
          <dt>Your result</dt>
          <dd>{draft.desiredResult}</dd>
        </div>
        <div>
          <dt>Project</dt>
          <dd>{draft.name}</dd>
        </div>
        <div>
          <dt>First Todo</dt>
          <dd>{draft.nextAction}</dd>
        </div>
      </dl>
      <div className="agent-onboarding-actions">
        <button type="button" className="agent-onboarding-button agent-onboarding-button-primary" disabled={busy} onClick={onPrepare}>
          {busy ? 'Preparing…' : 'Prepare a Today proposal'}
        </button>
        <button type="button" className="agent-onboarding-text-button" disabled={busy} onClick={onEdit}>
          Change the line
        </button>
      </div>
    </section>
  )
}

function PlanReview({
  plan,
  busy,
  onAccept,
}: {
  plan: Plan
  busy: boolean
  onAccept: (plan: Plan) => void
}) {
  const accepted = plan.status === 'accepted'
  return (
    <section className="agent-onboarding-review" aria-labelledby="plan-review-heading">
      <p className="agent-onboarding-kicker">{accepted ? 'Ready to go' : 'Proposal to review'}</p>
      <h2 id="plan-review-heading">{accepted ? 'Your starting point is ready.' : 'Trekie prepared your starting point.'}</h2>
      <p className="agent-onboarding-review-intro">
        {accepted
          ? 'Your Today plan is accepted. Open the work surface whenever you are ready.'
          : 'The Project and first Todo are prepared. Accepting this plan is the only step that makes it your Today plan.'}
      </p>
      <dl className="agent-onboarding-data">
        <div>
          <dt>Project</dt>
          <dd>{plan.mainProjectName}</dd>
        </div>
        <div>
          <dt>First Todo</dt>
          <dd>{plan.currentTaskText}</dd>
        </div>
        <div>
          <dt>Capacity</dt>
          <dd className="agent-onboarding-capacity">{plan.capacity}</dd>
        </div>
      </dl>
      <div className="agent-onboarding-actions">
        <button type="button" className="agent-onboarding-button agent-onboarding-button-primary" disabled={busy} onClick={() => onAccept(plan)}>
          {busy ? 'Saving…' : accepted ? 'Open Today' : 'Accept and open Today'}
        </button>
      </div>
    </section>
  )
}

export function AgentNativeOnboarding({
  initialState,
  userEmail,
}: {
  initialState: OnboardingState
  userEmail: string
}) {
  const navigate = useNavigate()
  const [state, setState] = useState(initialState)
  const [intent, setIntent] = useState(initialState.answers.desiredResult)
  const [editing, setEditing] = useState(!initialState.projectDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [editing, state.plan?.id, state.step, state.status])

  const deferred = state.status === 'deferred'
  const draftReady = Boolean(state.projectDraft && !state.plan)

  function receive(next: OnboardingState) {
    applyState(next)
    setState(next)
  }

  async function defer() {
    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.defer.mutate({
        expectedRevision: state.revision,
      })
      receive(next)
      await navigate({ to: '/today' })
    } catch (caught) {
      setError(errorMessage(caught, 'Could not defer setup. Your progress is still safe.'))
    } finally {
      setBusy(false)
    }
  }

  async function prepareIntent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const desiredResult = intent.trim()
    if (!desiredResult || busy) return

    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.prepareQuickStart.mutate({
        expectedRevision: state.revision,
        desiredResult,
      })
      receive(next)
      setEditing(false)
    } catch (caught) {
      setError(errorMessage(caught, 'Could not save that starting point. Nothing was changed — try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function preparePlan() {
    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.buildFirstPlan.mutate({
        date: localDate(),
        expectedRevision: state.revision,
      })
      receive(next)
    } catch (caught) {
      setError(errorMessage(caught, 'Could not prepare Today. Nothing was changed — try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function acceptPlan(plan: Plan) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const accepted = plan.status === 'accepted'
        ? plan
        : await trpcClient.plans.acceptTodayPlan.mutate({
            planId: plan.id,
            expectedRevision: plan.revision,
          })
      const latest = await trpcClient.onboarding.getState.query()
      const completed = await trpcClient.onboarding.complete.mutate({
        planId: accepted.id,
        expectedPlanRevision: accepted.revision,
        expectedRevision: latest.revision,
      })
      receive(completed)
      await navigate({ to: '/today' })
    } catch (caught) {
      const latest = await trpcClient.onboarding.getState.query().catch(() => null)
      if (latest) receive(latest)
      setError(errorMessage(caught, 'Your starting point is safe, but setup could not finish. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  const showWelcome = state.status === 'not_started' || state.status === 'deferred'
  const showDraft = !showWelcome && draftReady && !editing
  const showCorrection = !showWelcome && draftReady && editing

  return (
    <main className="agent-onboarding">
      <div className="agent-onboarding-frame">
        <header className="agent-onboarding-header">
          <span className="agent-onboarding-brand">Trekie</span>
          <span className="agent-onboarding-private">Private workspace · {userEmail}</span>
        </header>

        {error ? <p className="agent-onboarding-error" role="alert">{error}</p> : null}

        {showWelcome ? (
          <>
            <section className="agent-onboarding-intro" aria-labelledby="onboarding-heading">
              <p className="agent-onboarding-kicker">First setup</p>
              <h1 id="onboarding-heading">Start with one thing.</h1>
              <p>
                Give Trekie one result in your own words. It will shape the Project and first Todo, then show you what it understood.
              </p>
            </section>
            <SetupForm
              value={intent}
              busy={busy}
              onChange={setIntent}
              onSubmit={(event) => void prepareIntent(event)}
              onDefer={() => void defer()}
              deferred={deferred}
            />
          </>
        ) : showDraft ? (
          <StartingPointDraft
            state={state}
            busy={busy}
            onPrepare={() => void preparePlan()}
            onEdit={() => setEditing(true)}
          />
        ) : state.plan ? (
          <PlanReview plan={state.plan} busy={busy} onAccept={(plan) => void acceptPlan(plan)} />
        ) : showCorrection ? (
          <section className="agent-onboarding-recovery" aria-labelledby="correction-heading">
            <p className="agent-onboarding-kicker">Change the starting point</p>
            <h1 id="correction-heading">Use a different line.</h1>
            <p>Trekie will replace this draft and show the new structure before it prepares anything.</p>
            <SetupForm
              value={intent}
              busy={busy}
              onChange={setIntent}
              onSubmit={(event) => void prepareIntent(event)}
              onDefer={() => void defer()}
              deferred={deferred}
            />
          </section>
        ) : (
          <section className="agent-onboarding-recovery" aria-labelledby="resume-heading">
            <p className="agent-onboarding-kicker">Setup paused</p>
            <h1 id="resume-heading">Pick up with one line.</h1>
            <p>Trekie kept your workspace private. Add the result you want moving and it will rebuild a small starting point.</p>
            <SetupForm
              value={intent}
              busy={busy}
              onChange={setIntent}
              onSubmit={(event) => void prepareIntent(event)}
              onDefer={() => void defer()}
              deferred={deferred}
            />
          </section>
        )}
      </div>
    </main>
  )
}
