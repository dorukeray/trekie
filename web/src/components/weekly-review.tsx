import { useState, type ReactNode } from 'react'
import { TRPCClientError } from '@trpc/client'
import { Link } from '@tanstack/react-router'
import { AppShell } from './app-shell.tsx'
import { queryClient, trpcClient } from '../main.tsx'

type WeeklyReview = Awaited<ReturnType<typeof trpcClient.weeklyReview.getWeeklyReview.query>>
type WeeklyStage = 'process' | 'understand' | 'decide' | 'plan' | 'improve'
type ProcessDecision = { readonly decision: 'resolve' | 'defer'; readonly note: string }
type CommitmentDecision = {
  readonly projectRevision: number
  readonly disposition: 'active' | 'paused' | 'dropped' | 'waiting' | 'blocked' | 'at_risk'
  readonly reason: string
}
type WeeklyPlan = {
  mainDirection: string
  capacity: 'high' | 'normal' | 'reduced'
  fixedConstraints: string
  protectedCommitments: string
  administration: string
  nextWorkdayFirstTask: string
}
type Experiment = { title: string; hypothesis: string; measure: string }

const DEFAULT_PLAN: WeeklyPlan = {
  mainDirection: '', capacity: 'normal', fixedConstraints: '', protectedCommitments: '',
  administration: '', nextWorkdayFirstTask: '',
}
const STAGES: readonly { value: WeeklyStage; label: string }[] = [
  { value: 'process', label: 'Process' }, { value: 'understand', label: 'Understand' },
  { value: 'decide', label: 'Decide' }, { value: 'plan', label: 'Plan' },
  { value: 'improve', label: 'Improve' },
]

function stageFor(value: string): WeeklyStage {
  switch (value) {
    case 'process': case 'understand': case 'decide': case 'plan': case 'improve': return value
    default: return 'process'
  }
}

export function WeeklyReviewPage({ review, userEmail, inboxCount, weekStart }: {
  readonly review: WeeklyReview
  readonly userEmail: string
  readonly inboxCount: number
  readonly weekStart: string
}) {
  const [stage, setStage] = useState<WeeklyStage>(stageFor(review.step))
  const [revision, setRevision] = useState(review.revision)
  const [committed, setCommitted] = useState(review.status === 'committed')
  const [processDecisions, setProcessDecisions] = useState<Record<string, ProcessDecision>>(() =>
    Object.fromEntries(review.processItems.flatMap((item) => item.decision ? [[item.sourceId, { decision: item.decision, note: item.note ?? '' }]] : [])),
  )
  const [commitmentDecisions, setCommitmentDecisions] = useState<Record<string, CommitmentDecision>>(() =>
    Object.fromEntries(review.commitments.flatMap((item) => item.disposition ? [[item.projectId, { projectRevision: item.projectRevision, disposition: item.disposition, reason: item.reason ?? '' }]] : [])),
  )
  const [plan, setPlan] = useState<WeeklyPlan>(review.review?.plan ?? DEFAULT_PLAN)
  const [experimentEnabled, setExperimentEnabled] = useState(Boolean(review.review?.experiment))
  const [experiment, setExperiment] = useState<Experiment>(review.review?.experiment ?? { title: '', hypothesis: '', measure: '' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save(nextStage: WeeklyStage, commit = false) {
    setSaving(true); setError(null)
    try {
      const result = await trpcClient.weeklyReview.saveWeeklyReview.mutate({
        weekStart, expectedRevision: revision, step: nextStage,
        processDecisions: Object.entries(processDecisions).map(([sourceId, value]) => ({ sourceId, ...value })),
        commitmentDecisions: Object.entries(commitmentDecisions).map(([projectId, value]) => ({ projectId, ...value })),
        plan, experiment: experimentEnabled ? experiment : null, commit,
      })
      setRevision(result.revision); setStage(stageFor(result.step)); setCommitted(result.status === 'committed')
      await queryClient.invalidateQueries({ queryKey: [['weeklyReview', 'getWeeklyReview']] })
    } catch (cause) {
      setError(cause instanceof TRPCClientError || cause instanceof Error ? cause.message : 'Weekly Review could not be saved.')
    } finally { setSaving(false) }
  }

  function updateProcess(sourceId: string, value: ProcessDecision) {
    setProcessDecisions({ ...processDecisions, [sourceId]: value })
  }
  function updateCommitment(projectId: string, value: CommitmentDecision) {
    setCommitmentDecisions({ ...commitmentDecisions, [projectId]: value })
  }

  return <AppShell email={userEmail} inboxCount={inboxCount}>
    <main aria-labelledby="weekly-review-title" className="space-y-6">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div><p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Weekly Review</p><h1 id="weekly-review-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Govern the week</h1></div>
          <Link to="/review" className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2">Daily Review</Link>
        </div>
        <p className="mt-2 max-w-2xl text-[var(--color-text-secondary)]">Review commitments, choose one Main direction, and leave the next week explicit.</p>
      </header>
      {error ? <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--color-critical)] p-3 text-[var(--color-critical)]">{error} <button type="button" className="ml-2 underline" onClick={() => window.location.reload()}>Reload Review</button></p> : null}
      {committed ? <Committed plan={plan} experiment={experimentEnabled ? experiment : null} /> : <>
        <ol aria-label="Weekly Review stages" className="grid gap-2 sm:grid-cols-5">{STAGES.map((item) => <li key={item.value} aria-current={stage === item.value ? 'step' : undefined} className={`rounded-[var(--radius-control)] border p-3 text-sm ${stage === item.value ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] font-semibold' : 'border-[var(--color-border)]'}`}>{item.label}</li>)}</ol>
        {stage === 'process' ? <ProcessStage review={review} decisions={processDecisions} onChange={updateProcess} onContinue={() => void save('understand')} saving={saving} /> : null}
        {stage === 'understand' ? <UnderstandStage review={review} onContinue={() => void save('decide')} saving={saving} /> : null}
        {stage === 'decide' ? <DecideStage review={review} decisions={commitmentDecisions} onChange={updateCommitment} onContinue={() => void save('plan')} saving={saving} /> : null}
        {stage === 'plan' ? <PlanStage plan={plan} setPlan={setPlan} onContinue={() => void save('improve')} saving={saving} /> : null}
        {stage === 'improve' ? <ImproveStage enabled={experimentEnabled} setEnabled={setExperimentEnabled} experiment={experiment} setExperiment={setExperiment} onCommit={() => void save('improve', true)} saving={saving} /> : null}
      </>}
    </main>
  </AppShell>
}

function ProcessStage({ review, decisions, onChange, onContinue, saving }: { readonly review: WeeklyReview; readonly decisions: Record<string, ProcessDecision>; readonly onChange: (id: string, value: ProcessDecision) => void; readonly onContinue: () => void; readonly saving: boolean }) {
  return <Stage title="Process" description="Resolve or explicitly defer every Inbox item and Project without a valid next action.">
    {review.processItems.length === 0 ? <Empty text="Nothing needs processing this week." /> : review.processItems.map((item) => { const decision = decisions[item.sourceId]; return <article key={item.sourceId} className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><h3 className="font-medium">{item.title}</h3><p className="text-[var(--color-text-secondary)]">{item.detail}</p><div className="flex flex-wrap gap-4"><label><input type="radio" name={`process-${item.sourceId}`} checked={decision?.decision === 'resolve'} onChange={() => onChange(item.sourceId, { decision: 'resolve', note: decision?.note ?? '' })} /> <span className="ml-1">Resolve</span></label><label><input type="radio" name={`process-${item.sourceId}`} checked={decision?.decision === 'defer'} onChange={() => onChange(item.sourceId, { decision: 'defer', note: decision?.note ?? '' })} /> <span className="ml-1">Defer</span></label></div>{decision ? <label className="block text-sm">Decision note<input aria-label={`Decision note for ${item.title}`} value={decision.note} onChange={(event) => onChange(item.sourceId, { ...decision, note: event.target.value })} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label> : null}</article> })}
    <ContinueButton onClick={onContinue} saving={saving} label="Continue to Understand" />
  </Stage>
}

function UnderstandStage({ review, onContinue, saving }: { readonly review: WeeklyReview; readonly onContinue: () => void; readonly saving: boolean }) {
  const metrics = [['Planned days', review.understand.plannedDays], ['Focus sessions', review.understand.focusSessions], ['Project movement', review.understand.projectMovements], ['Decisions', review.understand.decisions], ['Artifacts', review.understand.artifacts]] as const
  return <Stage title="Understand" description="Inspect planned versus actual work and the evidence that should shape this week."><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{metrics.map(([label, value]) => <div key={label} className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><p className="text-sm text-[var(--color-text-muted)]">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div><p className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4 text-[var(--color-text-secondary)]">Use these signals to choose a week that fits actual capacity. Activity is evidence, not a score.</p><ContinueButton onClick={onContinue} saving={saving} label="Continue to Decide" /></Stage>
}

function DecideStage({ review, decisions, onChange, onContinue, saving }: { readonly review: WeeklyReview; readonly decisions: Record<string, CommitmentDecision>; readonly onChange: (id: string, value: CommitmentDecision) => void; readonly onContinue: () => void; readonly saving: boolean }) {
  const options = ['active', 'paused', 'dropped', 'waiting', 'blocked', 'at_risk'] as const
  return <Stage title="Decide" description="Make every commitment explicit. A decision here is recorded in Weekly Review; Projects are not changed silently.">{review.commitments.length === 0 ? <Empty text="There are no open Project commitments to decide." /> : review.commitments.map((item) => { const decision = decisions[item.projectId]; return <article key={item.projectId} className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><div><h3 className="font-medium">{item.projectName}</h3><p className="text-sm text-[var(--color-text-secondary)]">Current: {item.currentStatus}{item.nextAction ? ` · Next: ${item.nextAction}` : ' · No valid next action'}</p></div><fieldset className="flex flex-wrap gap-x-4 gap-y-2"><legend className="sr-only">Decision for {item.projectName}</legend>{options.map((option) => <label key={option} className="text-sm"><input type="radio" name={`commitment-${item.projectId}`} checked={decision?.disposition === option} onChange={() => onChange(item.projectId, { projectRevision: item.projectRevision, disposition: option, reason: decision?.reason ?? '' })} /> <span className="ml-1">{option === 'at_risk' ? 'At risk' : option}</span></label>)}</fieldset>{decision && ['paused', 'dropped', 'at_risk'].includes(decision.disposition) ? <label className="block text-sm">Why this decision?<input value={decision.reason} onChange={(event) => onChange(item.projectId, { ...decision, reason: event.target.value })} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label> : null}</article> })}<ContinueButton onClick={onContinue} saving={saving} label="Continue to Plan" /></Stage>
}

function PlanStage({ plan, setPlan, onContinue, saving }: { readonly plan: WeeklyPlan; readonly setPlan: (value: WeeklyPlan) => void; readonly onContinue: () => void; readonly saving: boolean }) {
  const set = (field: keyof WeeklyPlan, value: string) => setPlan({ ...plan, [field]: value })
  return <Stage title="Plan" description="Set capacity, fixed constraints, protected commitments, essential administration, one Main direction, and the next workday’s first Task."><Field label="Weekly Main direction" value={plan.mainDirection} onChange={(value) => set('mainDirection', value)} /><fieldset className="space-y-2"><legend className="text-sm font-medium">Expected capacity</legend>{(['high', 'normal', 'reduced'] as const).map((value) => <label key={value} className="mr-4"><input type="radio" name="weekly-capacity" checked={plan.capacity === value} onChange={() => setPlan({ ...plan, capacity: value })} /> <span className="ml-1">{value}</span></label>)}</fieldset><Field label="Fixed constraints" value={plan.fixedConstraints} onChange={(value) => set('fixedConstraints', value)} multiline /><Field label="Protected commitments" value={plan.protectedCommitments} onChange={(value) => set('protectedCommitments', value)} multiline /><Field label="Essential administration and support" value={plan.administration} onChange={(value) => set('administration', value)} multiline /><Field label="Next workday first Task" value={plan.nextWorkdayFirstTask} onChange={(value) => set('nextWorkdayFirstTask', value)} /><ContinueButton onClick={onContinue} saving={saving} label="Continue to Improve" /></Stage>
}

function ImproveStage({ enabled, setEnabled, experiment, setExperiment, onCommit, saving }: { readonly enabled: boolean; readonly setEnabled: (value: boolean) => void; readonly experiment: Experiment; readonly setExperiment: (value: Experiment) => void; readonly onCommit: () => void; readonly saving: boolean }) {
  const set = (field: keyof Experiment, value: string) => setExperiment({ ...experiment, [field]: value })
  return <Stage title="Improve" description="Choose exactly one operational experiment for the week, or explicitly choose not to run one."><fieldset className="space-y-3"><legend className="font-medium">Weekly experiment</legend><label className="block"><input type="radio" name="experiment-choice" checked={enabled} onChange={() => setEnabled(true)} /> <span className="ml-1">Run one experiment</span></label><label className="block"><input type="radio" name="experiment-choice" checked={!enabled} onChange={() => setEnabled(false)} /> <span className="ml-1">No experiment this week</span></label></fieldset>{enabled ? <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><Field label="Experiment" value={experiment.title} onChange={(value) => set('title', value)} /><Field label="Hypothesis" value={experiment.hypothesis} onChange={(value) => set('hypothesis', value)} multiline /><Field label="How will you measure it?" value={experiment.measure} onChange={(value) => set('measure', value)} multiline /></div> : null}<button type="button" onClick={onCommit} disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{saving ? 'Committing…' : 'Commit the week'}</button></Stage>
}

function Committed({ plan, experiment }: { readonly plan: WeeklyPlan; readonly experiment: Experiment | null }) {
  return <section aria-labelledby="committed-heading" className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border)] p-5"><h2 id="committed-heading" className="text-xl font-semibold">Week committed</h2><p className="text-[var(--color-text-secondary)]">The weekly direction and decisions are saved. Daily planning remains an explicit separate step.</p><dl className="grid gap-3 sm:grid-cols-2"><Summary label="Main direction" value={plan.mainDirection} /><Summary label="Capacity" value={plan.capacity} /><Summary label="Fixed constraints" value={plan.fixedConstraints || 'None recorded'} /><Summary label="Protected commitments" value={plan.protectedCommitments} /><Summary label="Next workday first Task" value={plan.nextWorkdayFirstTask} /><Summary label="Experiment" value={experiment ? `${experiment.title}: ${experiment.measure}` : 'No experiment this week'} /></dl></section>
}

function Stage({ title, description, children }: { readonly title: string; readonly description: string; readonly children: ReactNode }) { return <section aria-labelledby={`${title.toLowerCase()}-heading`} className="space-y-4"><div><h2 id={`${title.toLowerCase()}-heading`} className="text-[length:var(--text-xl)] font-semibold">{title}</h2><p className="mt-1 text-[var(--color-text-secondary)]">{description}</p></div>{children}</section> }
function Field({ label, value, onChange, multiline = false }: { readonly label: string; readonly value: string; readonly onChange: (value: string) => void; readonly multiline?: boolean }) { return <label className="block text-sm">{label}{multiline ? <textarea value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 min-h-[88px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] p-3" /> : <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" />}</label> }
function Summary({ label, value }: { readonly label: string; readonly value: string }) { return <div><dt className="text-sm text-[var(--color-text-muted)]">{label}</dt><dd>{value}</dd></div> }
function ContinueButton({ onClick, saving, label }: { readonly onClick: () => void; readonly saving: boolean; readonly label: string }) { return <button type="button" onClick={onClick} disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{saving ? 'Saving…' : label}</button> }
function Empty({ text }: { readonly text: string }) { return <p className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4 text-[var(--color-text-secondary)]">{text}</p> }
