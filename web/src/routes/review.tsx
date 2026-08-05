import { useState } from 'react'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { TRPCClientError } from '@trpc/client'
import { AppShell } from '../components/app-shell.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

type DailyReview = Awaited<ReturnType<typeof trpcClient.review.getDailyReview.query>>
type LoopDecision = { disposition: 'resolve' | 'carry_forward'; resolution: string }
type MainOutcomeDisposition = 'preserve' | 'move' | 'drop' | 'none'
type TomorrowProposal = {
  outcome: string
  firstTask: string
  capacity: 'high' | 'normal' | 'reduced'
  fixedCommitments: string
}

const DEFAULT_PROPOSAL: TomorrowProposal = {
  outcome: '',
  firstTask: '',
  capacity: 'normal' as const,
  fixedCommitments: '',
}

export const Route = createFileRoute('/review')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const date = new Date().toLocaleDateString('en-CA')
    const [inboxCount, review] = await Promise.all([
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
      queryClient.fetchQuery(trpc.review.getDailyReview.queryOptions({ date })),
    ])
    return { user, inboxCount, review: review as DailyReview, date }
  },
  component: ReviewPage,
  pendingComponent: ReviewPending,
})

function ReviewPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading Daily Review…
      </p>
    </div>
  )
}

function ReviewPage() {
  const { user, inboxCount, review, date } = Route.useLoaderData()
  const [step, setStep] = useState(review.step)
  const [isClosed, setIsClosed] = useState(review.status === 'closed')
  const [mainDisposition, setMainDisposition] = useState<MainOutcomeDisposition>(
    review.review?.mainOutcomeDisposition === 'preserve' ||
      review.review?.mainOutcomeDisposition === 'move' ||
      review.review?.mainOutcomeDisposition === 'drop'
      ? review.review.mainOutcomeDisposition
      : 'none',
  )
  const [loopDecisions, setLoopDecisions] = useState<Record<string, LoopDecision>>(() =>
    Object.fromEntries(
      review.openLoops.flatMap((loop) =>
        loop.disposition
          ? [[loop.sourceId, { disposition: loop.disposition, resolution: loop.resolution ?? '' }]]
          : [],
      ),
    ),
  )
  const [proposal, setProposal] = useState(review.review?.tomorrowProposal ?? DEFAULT_PROPOSAL)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const closed = isClosed

  async function save(nextStep: 'summary' | 'open_loops' | 'tomorrow', close = false) {
    setSaving(true)
    setError(null)
    try {
      await trpcClient.review.saveDailyReview.mutate({
        date,
        step: nextStep,
        mainOutcomeDisposition: mainDisposition,
        tomorrowProposal: proposal,
        loopDecisions: Object.entries(loopDecisions).map(([sourceId, decision]) => ({
          sourceId,
          ...decision,
        })),
        close,
      })
      setStep(close ? 'complete' : nextStep)
      setIsClosed(close)
      await queryClient.invalidateQueries({ queryKey: [['review', 'getDailyReview']] })
    } catch (cause) {
      if (cause instanceof TRPCClientError) setError(cause.message)
      else throw cause
    } finally {
      setSaving(false)
    }
  }

  if (closed || step === 'complete') {
    return (
      <AppShell email={user.email} inboxCount={inboxCount}>
        <main aria-labelledby="review-title" className="space-y-6">
          <header>
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Daily Review</p><Link to="/weekly-review" className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2">Weekly Review</Link></div>
            <h1 id="review-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Day closed</h1>
            <p className="mt-2 max-w-2xl text-[var(--color-text-secondary)]">Tomorrow is prepared as an editable proposal. Nothing was moved silently.</p>
          </header>
          <ProposalCard proposal={proposal} onEdit={() => { setIsClosed(false); setStep('tomorrow') }} />
        </main>
      </AppShell>
    )
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <main aria-labelledby="review-title" className="space-y-6">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Daily Review</p><Link to="/weekly-review" className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2">Weekly Review</Link></div>
          <h1 id="review-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">Close the day</h1>
          <p className="mt-2 max-w-2xl text-[var(--color-text-secondary)]">Keep what matters, decide open loops, and prepare a small editable start for tomorrow.</p>
        </header>
        {error ? <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--color-critical)] p-3 text-[var(--color-critical)]">{error}</p> : null}
        {step === 'summary' ? <Summary review={review} disposition={mainDisposition} onDisposition={setMainDisposition} onContinue={() => void save('open_loops')} saving={saving} /> : null}
        {step === 'open_loops' ? <OpenLoops review={review} decisions={loopDecisions} setDecisions={setLoopDecisions} onContinue={() => void save('tomorrow')} saving={saving} /> : null}
        {step === 'tomorrow' ? <Tomorrow proposal={proposal} setProposal={setProposal} onBack={() => setStep('open_loops')} onClose={() => void save('tomorrow', true)} saving={saving} /> : null}
      </main>
    </AppShell>
  )
}

function Summary({ review, disposition, onDisposition, onContinue, saving }: { readonly review: DailyReview; readonly disposition: 'preserve' | 'move' | 'drop' | 'none'; readonly onDisposition: (value: 'preserve' | 'move' | 'drop' | 'none') => void; readonly onContinue: () => void; readonly saving: boolean }) {
  return (
    <>
      <section aria-labelledby="summary-heading" className="space-y-4">
        <h2 id="summary-heading" className="text-[length:var(--text-xl)] font-semibold">What happened today</h2>
        <SummaryGroup title="Main outcome">
          <p>{review.mainOutcome ? `${review.mainOutcome.projectName}: ${review.mainOutcome.currentTask}` : 'No accepted Main outcome for this day.'}</p>
          <fieldset className="mt-3 space-y-2">
            <legend className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">What should happen to it?</legend>
            {(['preserve', 'move', 'drop', 'none'] as const).map((value) => (
              <label key={value} className="flex items-center gap-2 text-[length:var(--text-sm)]"><input type="radio" name="main-outcome" checked={disposition === value} onChange={() => onDisposition(value)} />{value === 'none' ? 'No outcome today' : value === 'preserve' ? 'Preserve for tomorrow' : value === 'move' ? 'Move to a later day' : 'Drop the outcome'}</label>
            ))}
          </fieldset>
        </SummaryGroup>
        <SummaryGroup title="Focus sessions"><ListOrEmpty items={review.sessions.map((session) => `${session.projectName}: ${session.result} — ${session.progressSummary}`)} empty="No Focus sessions were closed on this day." /></SummaryGroup>
        <SummaryGroup title="Project movement"><ListOrEmpty items={review.projectMovement.map((entry) => `${entry.projectName}: ${entry.description}`)} empty="No Project movement was recorded on this day." /></SummaryGroup>
        <SummaryGroup title="Decisions"><ListOrEmpty items={review.decisions.map((decision) => `${decision.projectName}: ${decision.statement}`)} empty="No Decisions were recorded on this day." /></SummaryGroup>
        <SummaryGroup title="Captures"><ListOrEmpty items={review.captures.map((capture) => `${capture.content} (${capture.source})`)} empty="No Captures were received on this day." /></SummaryGroup>
        <SummaryGroup title="Open loops"><ListOrEmpty items={review.openLoops.map((loop) => `${loop.title}: ${loop.detail}`)} empty="No open loops need a decision." /></SummaryGroup>
      </section>
      <button type="button" onClick={onContinue} disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{saving ? 'Saving…' : 'Continue to open loops'}</button>
    </>
  )
}

function OpenLoops({ review, decisions, setDecisions, onContinue, saving }: { readonly review: DailyReview; readonly decisions: Record<string, LoopDecision>; readonly setDecisions: (value: Record<string, LoopDecision>) => void; readonly onContinue: () => void; readonly saving: boolean }) {
  return (
    <section aria-labelledby="loops-heading" className="space-y-4">
      <h2 id="loops-heading" className="text-[length:var(--text-xl)] font-semibold">Decide open loops</h2>
      <p className="text-[var(--color-text-secondary)]">Each loop needs an explicit choice. No Project or Task changes happen here.</p>
      {review.openLoops.length === 0 ? <p className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4">There are no open loops needing a decision.</p> : review.openLoops.map((loop) => {
        const decision = decisions[loop.sourceId]
        return <article key={loop.sourceId} className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><h3 className="font-medium">{loop.title}{loop.projectName ? ` · ${loop.projectName}` : ''}</h3><p className="text-[var(--color-text-secondary)]">{loop.detail}</p><div className="flex flex-wrap gap-4"><label className="flex items-center gap-2"><input type="radio" name={`loop-${loop.sourceId}`} checked={decision?.disposition === 'resolve'} onChange={() => setDecisions({ ...decisions, [loop.sourceId]: { disposition: 'resolve', resolution: decision?.resolution ?? '' } })} />Resolve</label><label className="flex items-center gap-2"><input type="radio" name={`loop-${loop.sourceId}`} checked={decision?.disposition === 'carry_forward'} onChange={() => setDecisions({ ...decisions, [loop.sourceId]: { disposition: 'carry_forward', resolution: '' } })} />Carry forward</label></div>{decision?.disposition === 'resolve' ? <label className="block text-[length:var(--text-sm)]">What changed<input value={decision.resolution} onChange={(event) => setDecisions({ ...decisions, [loop.sourceId]: { ...decision, resolution: event.target.value } })} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label> : null}</article>
      })}
      <button type="button" onClick={onContinue} disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{saving ? 'Saving…' : 'Continue to tomorrow'}</button>
    </section>
  )
}

function Tomorrow({ proposal, setProposal, onBack, onClose, saving }: { readonly proposal: TomorrowProposal; readonly setProposal: (value: TomorrowProposal) => void; readonly onBack: () => void; readonly onClose: () => void; readonly saving: boolean }) {
  const set = (field: keyof TomorrowProposal, value: string) => setProposal({ ...proposal, [field]: value })
  return <section aria-labelledby="tomorrow-heading" className="space-y-4"><h2 id="tomorrow-heading" className="text-[length:var(--text-xl)] font-semibold">Prepare tomorrow</h2><p className="text-[var(--color-text-secondary)]">This is an editable proposal. Closing the Review does not accept a new plan.</p><label className="block">Proposed Main outcome<input value={proposal.outcome} onChange={(event) => set('outcome', event.target.value)} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label><label className="block">Proposed first Task<input value={proposal.firstTask} onChange={(event) => set('firstTask', event.target.value)} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label><fieldset className="space-y-2"><legend>Expected capacity</legend>{(['high', 'normal', 'reduced'] as const).map((capacity) => <label key={capacity} className="mr-4 inline-flex items-center gap-2"><input type="radio" name="tomorrow-capacity" checked={proposal.capacity === capacity} onChange={() => setProposal({ ...proposal, capacity })} />{capacity}</label>)}</fieldset><label className="block">Fixed commitments<textarea value={proposal.fixedCommitments} onChange={(event) => set('fixedCommitments', event.target.value)} className="mt-1 min-h-[88px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] p-3" /></label><div className="flex flex-wrap gap-3"><button type="button" onClick={onBack} className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4">Back to open loops</button><button type="button" onClick={onClose} disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{saving ? 'Saving…' : 'Close day'}</button></div></section>
}

function ProposalCard({ proposal, onEdit }: { readonly proposal: TomorrowProposal; readonly onEdit: () => void }) {
  return <section aria-labelledby="proposal-heading" className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-5"><h2 id="proposal-heading" className="font-semibold">Tomorrow proposal</h2><dl className="mt-3 grid gap-3 text-[length:var(--text-sm)]"><div><dt className="text-[var(--color-text-muted)]">Main outcome</dt><dd>{proposal.outcome || 'Not set'}</dd></div><div><dt className="text-[var(--color-text-muted)]">First Task</dt><dd>{proposal.firstTask || 'Not set'}</dd></div><div><dt className="text-[var(--color-text-muted)]">Capacity</dt><dd>{proposal.capacity}</dd></div><div><dt className="text-[var(--color-text-muted)]">Fixed commitments</dt><dd>{proposal.fixedCommitments || 'None recorded'}</dd></div></dl><button type="button" onClick={onEdit} className="mt-4 min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4">Edit proposal</button></section>
}

function SummaryGroup({ title, children }: { readonly title: string; readonly children: React.ReactNode }) {
  return <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><h3 className="font-medium">{title}</h3><div className="mt-2 text-[var(--color-text-secondary)]">{children}</div></section>
}

function ListOrEmpty({ items, empty }: { readonly items: readonly string[]; readonly empty: string }) {
  return items.length > 0 ? <ul className="space-y-2">{items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul> : <p>{empty}</p>
}
