import { useState } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { queryClient, trpc, trpcClient } from '../main.tsx'
import { AgentNativeOnboarding } from '../components/agent-native-onboarding.tsx'

type OnboardingState = Awaited<ReturnType<typeof trpcClient.onboarding.getState.query>>
type Answers = OnboardingState['answers']
type Step = OnboardingState['step']
type Plan = NonNullable<OnboardingState['plan']>

const STEPS: readonly Step[] = [
  'result',
  'definition',
  'commitments',
  'direction',
  'reality',
  'import',
  'plan',
  'complete',
]

const fieldClass =
  'w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-2 text-[length:var(--text-base)] text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none'
const primaryClass =
  'min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60'
function localDate() {
  return new Date().toLocaleDateString('en-CA')
}

function errorMessage(caught: unknown, fallback: string) {
  if (caught instanceof TRPCClientError) return caught.message
  return caught instanceof Error ? caught.message : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function parseImportDocument(text: string): Array<Record<string, unknown>> {
  let parsed: unknown
  try {
    parsed = JSON.parse(text) as unknown
  } catch {
    throw new Error('Choose a valid JSON import file.')
  }
  const items = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.items)
      ? parsed.items
      : null
  if (!items) {
    throw new Error('This file needs an items array in the supported Trekie JSON format.')
  }
  if (!items.every(isRecord)) {
    throw new Error('Each imported row must be an object so it can be preserved safely.')
  }
  return items
}

function timeToMinute(value: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(value)) return null
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function minuteToTime(value: number | null): string {
  if (value === null) return ''
  const hours = Math.floor(value / 60)
  const minutes = value % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function stepNumber(step: Step) {
  const index = STEPS.indexOf(step)
  return index < 0 ? 1 : Math.min(index + 1, 7)
}

export const Route = createFileRoute('/onboarding')({
  loader: async () => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (!user) throw redirect({ to: '/signin' })

    const state = await queryClient.fetchQuery(
      trpc.onboarding.getState.queryOptions(),
    )
    if (state.status === 'complete') throw redirect({ to: '/today' })
    return { user, state }
  },
  component: OnboardingPage,
  pendingComponent: OnboardingPending,
})

function OnboardingPending() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Preparing your first work setup…
      </p>
    </main>
  )
}

function OnboardingPage() {
  const { user, state } = Route.useLoaderData()

  return <AgentNativeOnboarding initialState={state} userEmail={user.email} />
}

export function LegacyOnboardingPage() {
  const { user, state: initialState } = Route.useLoaderData()
  const navigate = useNavigate()
  const [state, setState] = useState(initialState)
  const [answers, setAnswers] = useState<Answers>(initialState.answers)
  const [step, setStep] = useState<Step>(initialState.step)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function applyState(next: OnboardingState) {
    queryClient.setQueryData(trpc.onboarding.getState.queryKey(), next)
    setState(next)
    setAnswers(next.answers)
    setStep(next.step)
  }

  async function start() {
    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.start.mutate({
        expectedRevision: state.revision,
      })
      applyState(next)
    } catch (caught) {
      setError(errorMessage(caught, 'Could not start setup. Your workspace is unchanged.'))
    } finally {
      setBusy(false)
    }
  }

  async function defer() {
    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.defer.mutate({
        expectedRevision: state.revision,
      })
      applyState(next)
      await navigate({ to: '/today' })
    } catch (caught) {
      setError(errorMessage(caught, 'Could not defer setup. Your progress is still safe.'))
    } finally {
      setBusy(false)
    }
  }

  async function saveStep(stepToSave: Step, nextAnswers: Answers) {
    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.saveStep.mutate({
        step: stepToSave,
        expectedRevision: state.revision,
        answers: nextAnswers,
      })
      applyState(next)
    } catch (caught) {
      setError(
        errorMessage(
          caught,
          'Could not save this step. Your existing answers are still on this screen.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  function update(patch: Partial<Answers>) {
    setAnswers((current) => ({ ...current, ...patch }))
    setError(null)
  }

  function goBack() {
    const index = STEPS.indexOf(step)
    const previous = index > 0 ? STEPS[index - 1] : null
    if (previous && previous !== 'complete') {
      setStep(previous)
      setError(null)
    }
  }

  async function buildPlan() {
    setBusy(true)
    setError(null)
    try {
      const next = await trpcClient.onboarding.buildFirstPlan.mutate({
        date: localDate(),
        expectedRevision: state.revision,
      })
      applyState(next)
    } catch (caught) {
      setError(
        errorMessage(
          caught,
          'Could not prepare your first plan. Nothing was changed — try again.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  async function importFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      const items = parseImportDocument(await file.text())
      const next = await trpcClient.onboarding.importExistingWork.mutate({
        expectedRevision: state.revision,
        source: file.name,
        format: 'trekie-json-v1',
        items,
      })
      applyState(next)
    } catch (caught) {
      setError(errorMessage(caught, 'This import could not be read. Your onboarding answers are safe.'))
    } finally {
      setBusy(false)
    }
  }

  async function continueToFocus(plan: Plan) {
    setBusy(true)
    setError(null)
    try {
      const latest = await trpcClient.onboarding.getState.query()
      if (latest.status !== 'complete') {
        const completed = await trpcClient.onboarding.complete.mutate({
          planId: plan.id,
          expectedPlanRevision: plan.revision,
          expectedRevision: latest.revision,
        })
        applyState(completed)
      }
      await navigate({ to: '/focus' })
    } catch (caught) {
      const latest = await trpcClient.onboarding.getState.query().catch(() => null)
      if (latest) applyState(latest)
      setError(
        errorMessage(
          caught,
          'Your plan is safe, but setup could not finish. Try Continue to Focus again.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  async function acceptPlan(plan: Plan) {
    if (plan.status === 'accepted') {
      await continueToFocus(plan)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const accepted = await trpcClient.plans.acceptTodayPlan.mutate({
        planId: plan.id,
        expectedRevision: plan.revision,
      })
      await queryClient.invalidateQueries({ queryKey: [['plans']] })
      const next = await trpcClient.onboarding.getState.query()
      applyState(next)
      await continueToFocus({
        ...plan,
        ...accepted,
        status: 'accepted',
        revision: accepted.revision,
      })
    } catch (caught) {
      const latest = await trpcClient.onboarding.getState.query().catch(() => null)
      if (latest) applyState(latest)
      setError(
        errorMessage(
          caught,
          'Could not accept the plan. Nothing was changed — try again.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  const content =
    state.status === 'not_started' || state.status === 'deferred' ? (
      <WelcomeStep status={state.status} busy={busy} onStart={() => void start()} onDefer={() => void defer()} />
    ) : step === 'result' ? (
      <ResultStep
        value={answers.desiredResult}
        busy={busy}
        onChange={(value) => update({ desiredResult: value })}
        onContinue={() => void saveStep('result', answers)}
      />
    ) : step === 'definition' ? (
      <DefinitionStep
        value={answers.definitionOfDone}
        busy={busy}
        onChange={(value) => update({ definitionOfDone: value })}
        onContinue={() => void saveStep('definition', answers)}
        onBack={goBack}
      />
    ) : step === 'commitments' ? (
      <CommitmentsStep
        answers={answers}
        busy={busy}
        onUpdate={update}
        onContinue={() => void saveStep('commitments', answers)}
        onBack={goBack}
      />
    ) : step === 'direction' ? (
      <DirectionStep
        value={answers.primaryDirection}
        busy={busy}
        onChange={(value) => update({ primaryDirection: value })}
        onContinue={() => void saveStep('direction', answers)}
        onBack={goBack}
      />
    ) : step === 'reality' ? (
      <RealityStep
        answers={answers}
        busy={busy}
        onUpdate={update}
        onContinue={() => void saveStep('reality', answers)}
        onBack={goBack}
      />
    ) : step === 'import' ? (
      <ImportStep
        run={state.importRun}
        busy={busy}
        onSkip={() => void saveStep('import', { ...answers, importChoice: 'skip' })}
        onContinue={() => void saveStep('import', { ...answers, importChoice: 'connected' })}
        onImport={(file) => void importFile(file)}
        onBack={goBack}
      />
    ) : (
      <PlanStep
        plan={state.plan}
        busy={busy}
        error={error}
        onBuild={() => void buildPlan()}
        onAccept={(plan) => void acceptPlan(plan)}
        onBack={goBack}
      />
    )

  return (
    <main className="min-h-screen bg-[var(--color-canvas)] px-6 py-10 md:px-12 md:py-16">
      <div className="mx-auto max-w-[720px]">
        <header className="flex items-center justify-between gap-4">
          <span className="text-[length:var(--text-lg)] font-semibold tracking-tight">
            Trekie
          </span>
          <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            Private to {user.email}
          </span>
        </header>

        {state.status !== 'not_started' && state.status !== 'deferred' ? (
          <p className="mt-10 text-[length:var(--text-xs)] font-medium uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            Step {stepNumber(step)} of 7
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="mt-5 rounded-[var(--radius-control)] border border-[var(--color-critical)] px-4 py-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
            {error}
          </p>
        ) : null}

        {content}
      </div>
    </main>
  )
}

function StepFrame({
  title,
  description,
  children,
  onBack,
}: {
  title: string
  description: string
  children: React.ReactNode
  onBack?: () => void
}) {
  return (
    <section className="mt-6" aria-label={title}>
      <h1 className="max-w-[640px] text-[length:var(--text-3xl)] font-semibold tracking-tight">
        {title}
      </h1>
      <p className="mt-3 max-w-[620px] text-[length:var(--text-base)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        {description}
      </p>
      {children}
      {onBack ? (
        <button type="button" onClick={onBack} className="mt-5 min-h-[44px] text-[length:var(--text-sm)] text-[var(--color-text-secondary)] underline">
          Back
        </button>
      ) : null}
    </section>
  )
}

function WelcomeStep({
  status,
  busy,
  onStart,
  onDefer,
}: {
  status: OnboardingState['status']
  busy: boolean
  onStart: () => void
  onDefer: () => void
}) {
  return (
    <StepFrame
      title="Do your most important work."
      description="Tell Trekie about one real result, shape a small plan around your working reality, and start a Focus session. Your personal work stays private by default."
    >
      <div className="mt-8 flex flex-col items-start gap-3">
        <button type="button" className={primaryClass} disabled={busy} onClick={onStart}>
          {status === 'deferred' ? 'Resume setup' : 'Begin'}
        </button>
        <button type="button" className="min-h-[44px] text-[length:var(--text-sm)] text-[var(--color-text-secondary)] underline" disabled={busy} onClick={onDefer}>
          Set this up later
        </button>
      </div>
    </StepFrame>
  )
}

function ResultStep({
  value,
  busy,
  onChange,
  onContinue,
}: {
  value: string
  busy: boolean
  onChange: (value: string) => void
  onContinue: () => void
}) {
  return (
    <StepFrame
      title="What are you currently trying to complete?"
      description="Use your own words. This becomes the starting point for a real Project, not a generic goal or a tutorial exercise."
    >
      <label className="mt-8 block max-w-[640px] text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-result">
        The result you want
        <textarea id="onboarding-result" value={value} onChange={(event) => onChange(event.target.value)} rows={5} autoFocus className={`${fieldClass} mt-2`} placeholder="For example: prepare the first customer interview" />
      </label>
      <button type="button" className={`${primaryClass} mt-6`} disabled={busy} onClick={onContinue}>
        Continue
      </button>
    </StepFrame>
  )
}

function DefinitionStep({
  value,
  busy,
  onChange,
  onContinue,
  onBack,
}: {
  value: string
  busy: boolean
  onChange: (value: string) => void
  onContinue: () => void
  onBack: () => void
}) {
  return (
    <StepFrame title="What does done mean?" description="Describe the evidence that would let you honestly say this piece of work is complete." onBack={onBack}>
      <label className="mt-8 block max-w-[640px] text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-definition">
        Definition of done
        <textarea id="onboarding-definition" value={value} onChange={(event) => onChange(event.target.value)} rows={5} autoFocus className={`${fieldClass} mt-2`} placeholder="For example: the guide is ready and the session is booked" />
      </label>
      <button type="button" className={`${primaryClass} mt-6`} disabled={busy} onClick={onContinue}>
        Continue
      </button>
    </StepFrame>
  )
}

function CommitmentsStep({
  answers,
  busy,
  onUpdate,
  onContinue,
  onBack,
}: {
  answers: Answers
  busy: boolean
  onUpdate: (patch: Partial<Answers>) => void
  onContinue: () => void
  onBack: () => void
}) {
  const radioClass = 'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-3 text-[length:var(--text-sm)]'
  return (
    <StepFrame title="Important commitments" description="What real deadline or fixed event should shape the first plan? Choose none if there is nothing important to protect today." onBack={onBack}>
      <fieldset className="mt-8 flex flex-col gap-2">
        <legend className="sr-only">Important commitments</legend>
        <label className={radioClass}><input type="radio" name="commitment-type" checked={answers.commitmentType === 'deadline'} onChange={() => onUpdate({ commitmentType: 'deadline' })} /> <span><strong>I have a deadline</strong><br /><span className="text-[var(--color-text-muted)]">Keep the real date or commitment visible while planning.</span></span></label>
        <label className={radioClass}><input type="radio" name="commitment-type" checked={answers.commitmentType === 'fixed_event'} onChange={() => onUpdate({ commitmentType: 'fixed_event' })} /> <span><strong>I have a fixed event</strong><br /><span className="text-[var(--color-text-muted)]">Leave this time immovable.</span></span></label>
        <label className={radioClass}><input type="radio" name="commitment-type" checked={answers.commitmentType === 'none'} onChange={() => onUpdate({ commitmentType: 'none' })} /> <span><strong>None today</strong><br /><span className="text-[var(--color-text-muted)]">Trekie will keep a clear buffer instead.</span></span></label>
      </fieldset>
      {answers.commitmentType === 'deadline' ? (
        <label className="mt-5 block text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-commitment-text">
          Deadline or commitment
          <input id="onboarding-commitment-text" value={answers.commitmentText} onChange={(event) => onUpdate({ commitmentText: event.target.value })} className={`${fieldClass} mt-2`} placeholder="For example: send the proposal by Friday" />
        </label>
      ) : null}
      {answers.commitmentType === 'fixed_event' ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <label className="text-[length:var(--text-sm)] font-medium sm:col-span-3" htmlFor="onboarding-event-title">Fixed event name<input id="onboarding-event-title" value={answers.fixedEventTitle} onChange={(event) => onUpdate({ fixedEventTitle: event.target.value })} className={`${fieldClass} mt-2`} placeholder="For example: customer interview" /></label>
          <label className="text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-event-start">Starts<input id="onboarding-event-start" type="time" value={minuteToTime(answers.fixedEventStartMinute)} onChange={(event) => onUpdate({ fixedEventStartMinute: timeToMinute(event.target.value) })} className={`${fieldClass} mt-2`} /></label>
          <label className="text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-event-end">Ends<input id="onboarding-event-end" type="time" value={minuteToTime(answers.fixedEventEndMinute)} onChange={(event) => onUpdate({ fixedEventEndMinute: timeToMinute(event.target.value) })} className={`${fieldClass} mt-2`} /></label>
        </div>
      ) : null}
      <button type="button" className={`${primaryClass} mt-6`} disabled={busy} onClick={onContinue}>Continue</button>
    </StepFrame>
  )
}

function DirectionStep({
  value,
  busy,
  onChange,
  onContinue,
  onBack,
}: {
  value: string
  busy: boolean
  onChange: (value: string) => void
  onContinue: () => void
  onBack: () => void
}) {
  return (
    <StepFrame title="Which result matters most during the next several weeks?" description="This gives the first Project a reason. It is private context, not a Goal setup exercise." onBack={onBack}>
      <label className="mt-8 block text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-direction">
        Why this work matters now
        <textarea id="onboarding-direction" value={value} onChange={(event) => onChange(event.target.value)} rows={4} autoFocus className={`${fieldClass} mt-2`} placeholder="For example: make the next customer conversation concrete" />
      </label>
      <button type="button" className={`${primaryClass} mt-6`} disabled={busy} onClick={onContinue}>Continue</button>
    </StepFrame>
  )
}

function RealityStep({
  answers,
  busy,
  onUpdate,
  onContinue,
  onBack,
}: {
  answers: Answers
  busy: boolean
  onUpdate: (patch: Partial<Answers>) => void
  onContinue: () => void
  onBack: () => void
}) {
  const radioClass = 'flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-2 text-[length:var(--text-sm)]'
  return (
    <StepFrame title="Working reality" description="A small amount of reality makes the first plan more trustworthy: when you work best, what usually gets in the way, and how much capacity you have today." onBack={onBack}>
      <div className="mt-8 grid gap-7">
        <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-[length:var(--text-sm)] font-medium">When do you do your best work?</legend>{(['morning', 'midday', 'afternoon', 'evening'] as const).map((period) => <label key={period} className={radioClass}><input type="radio" name="best-work-period" checked={answers.bestWorkPeriod === period} onChange={() => onUpdate({ bestWorkPeriod: period })} /><span className="capitalize">{period}</span></label>)}</fieldset>
        <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-[length:var(--text-sm)] font-medium">What commonly blocks you?</legend>{([['unclear', 'Unclear scope'], ['too-large', 'Work feels too large'], ['missing-information', 'Missing information'], ['avoidance', 'Avoidance'], ['other', 'Something else']] as const).map(([value, label]) => <label key={value} className={radioClass}><input type="radio" name="common-blocker" checked={answers.commonBlocker === value} onChange={() => onUpdate({ commonBlocker: value })} /><span>{label}</span></label>)}</fieldset>
        <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-[length:var(--text-sm)] font-medium">What capacity fits today?</legend>{([['high', 'High', 'I can take on a fuller work window.'], ['normal', 'Normal', 'A regular workday with room for drift.'], ['reduced', 'Reduced', 'A smaller commitment is more honest.']] as const).map(([value, label, detail]) => <label key={value} className={radioClass}><input type="radio" name="onboarding-capacity" checked={answers.capacity === value} onChange={() => onUpdate({ capacity: value })} /><span><strong>{label}</strong><br /><span className="text-[var(--color-text-muted)]">{detail}</span></span></label>)}</fieldset>
      </div>
      <button type="button" className={`${primaryClass} mt-7`} disabled={busy} onClick={onContinue}>Continue</button>
    </StepFrame>
  )
}

function ImportStep({
  run,
  busy,
  onSkip,
  onContinue,
  onImport,
  onBack,
}: {
  run: NonNullable<OnboardingState['importRun']> | null
  busy: boolean
  onSkip: () => void
  onContinue: () => void
  onImport: (file: File) => void
  onBack: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  return (
    <StepFrame title="Bring in existing work, if useful" description="Import is optional. A supported Trekie JSON file becomes private Captures in Inbox; Trekie never creates active Tasks or Notes without your explicit Inbox choice." onBack={onBack}>
      <div className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
        <p className="font-medium text-[var(--color-text-primary)]">Supported import · Trekie JSON v1</p>
        <p className="mt-2">Use a JSON file with an <code>items</code> array. Each row can be a <code>note</code>, <code>task</code>, or <code>capture</code> with original <code>content</code> and an optional <code>receivedAt</code> timestamp.</p>
        <p className="mt-2">Imported Notes may include ordered integrity blocks and source metadata. Source distinctions remain visible when you later route the Capture to a Note.</p>
      </div>
      <label className="mt-6 block text-[length:var(--text-sm)] font-medium" htmlFor="onboarding-import-file">
        Choose a supported import file
        <input
          id="onboarding-import-file"
          type="file"
          accept=".json,application/json"
          className="mt-2 block min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-2 text-[length:var(--text-sm)]"
          onChange={(event) => setFile(event.currentTarget.files?.[0] ?? null)}
        />
      </label>
      {file ? <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Selected: {file.name}</p> : null}
      {run ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-4" role="status">
          <p className="font-medium">Import {run.status === 'completed' ? 'complete' : run.status === 'partial' ? 'partially complete' : 'needs recovery'}</p>
          <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {run.importedItems} of {run.totalItems} rows entered Inbox. They still need ordinary classification and explicit routing.
          </p>
          {run.failedItems > 0 ? (
            <>
              <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{run.failedItems} row(s) were preserved without being invented or discarded:</p>
              <ul className="mt-2 flex flex-col gap-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                {run.items.filter((item) => item.status === 'failed').map((item) => (
                  <li key={item.id} className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-2">
                    <span className="font-medium">Row {item.itemIndex + 1}:</span> {item.preservedContent}
                    {item.error ? <span className="block text-[var(--color-critical)]">{item.error}</span> : null}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Choose another file to retry, or continue safely with the rows already preserved.</p>
            </>
          ) : null}
        </div>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className={primaryClass} disabled={busy || !file} onClick={() => file && onImport(file)}>
          {busy ? 'Importing…' : run?.failedItems ? 'Retry with selected file' : 'Import and keep in Inbox'}
        </button>
        <button type="button" className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-secondary)]" disabled={busy} onClick={run ? onContinue : onSkip}>
          {run ? 'Continue safely to first plan' : 'Skip import and continue'}
        </button>
      </div>
    </StepFrame>
  )
}

function PlanStep({
  plan,
  busy,
  error,
  onBuild,
  onAccept,
  onBack,
}: {
  plan: Plan | null
  busy: boolean
  error: string | null
  onBuild: () => void
  onAccept: (plan: Plan) => void
  onBack: () => void
}) {
  const currentTaskDuration = plan?.schedule?.items.find((item) => item.title === plan.currentTaskText)?.durationMinutes ?? 10
  const fixedItems = plan?.schedule?.items.filter((item) => item.kind === 'fixed_event') ?? []
  return (
    <StepFrame title="Your first Today plan" description="This is a proposal shaped by your capacity, best work period, current result, and any fixed commitment. It is not accepted until you choose it." onBack={onBack}>
      {!plan ? (
        <button type="button" className={`${primaryClass} mt-8`} disabled={busy} onClick={onBuild}>Build my first plan</button>
      ) : (
        <div className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-[length:var(--text-xs)] font-medium uppercase tracking-[0.1em] text-[var(--color-text-muted)]">
            {plan.status === 'accepted' ? 'Accepted first plan' : 'Proposed — not yet your plan'}
          </p>
          <h2 className="mt-2 text-[length:var(--text-2xl)] font-semibold">{plan.mainProjectName}</h2>
          <p className="mt-2 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">{plan.mainProjectPurpose}</p>
          <dl className="mt-5 grid gap-3 text-[length:var(--text-sm)] sm:grid-cols-2">
            <div><dt className="text-[var(--color-text-muted)]">Capacity</dt><dd className="font-medium capitalize">{plan.capacity}</dd></div>
            <div><dt className="text-[var(--color-text-muted)]">First Focus</dt><dd className="font-medium">{currentTaskDuration} minutes</dd></div>
            <div className="sm:col-span-2"><dt className="text-[var(--color-text-muted)]">Current task</dt><dd className="font-medium">{plan.currentTaskText}</dd></div>
          </dl>
          {fixedItems.length > 0 ? <div className="mt-5 border-t border-[var(--color-border)] pt-4"><h3 className="text-[length:var(--text-sm)] font-medium">Protected commitment</h3><ul className="mt-2 flex flex-col gap-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{fixedItems.map((item) => { const endMinute = item.startMinute + item.durationMinutes; return <li key={item.id}>{item.title} · {Math.floor(item.startMinute / 60).toString().padStart(2, '0')}:{(item.startMinute % 60).toString().padStart(2, '0')}–{Math.floor(endMinute / 60).toString().padStart(2, '0')}:{(endMinute % 60).toString().padStart(2, '0')}</li> })}</ul></div> : null}
          <div className="mt-5 border-t border-[var(--color-border)] pt-4"><h3 className="text-[length:var(--text-sm)] font-medium">Why this fits</h3><ul className="mt-2 flex flex-col gap-2 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">{plan.reasoning.split('\n').map((line) => <li key={line}>{line}</li>)}</ul></div>
          {plan.proposal ? <details className="mt-5 border-t border-[var(--color-border)] pt-4"><summary className="cursor-pointer text-[length:var(--text-sm)] font-medium">Explain the recommendation</summary><dl className="mt-3 grid gap-3 text-[length:var(--text-sm)]"><div><dt className="text-[var(--color-text-muted)]">Recommendation</dt><dd>{plan.proposal.recommendation}</dd></div><div><dt className="text-[var(--color-text-muted)]">Effect</dt><dd>{plan.proposal.effect}</dd></div><div><dt className="text-[var(--color-text-muted)]">Reversal</dt><dd>{plan.proposal.reversalPath}</dd></div></dl></details> : null}
          <button type="button" className={`${primaryClass} mt-6`} disabled={busy} onClick={() => onAccept(plan)}>{plan.status === 'accepted' ? 'Continue to Focus' : 'Accept plan and prepare Focus'}</button>
          {error ? <p role="status" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">Your plan remains recoverable. {error}</p> : null}
        </div>
      )}
    </StepFrame>
  )
}
