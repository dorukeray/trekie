import { useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '../components/app-shell.tsx'
import { queryClient, trpc, trpcClient } from '../main.tsx'

type ProgressView = Awaited<ReturnType<typeof trpcClient.progress.getProgress.query>>
type EvidenceType = 'project' | 'artifact' | 'focus' | 'decision' | 'review' | 'practice' | 'feedback'
type EvidenceStrength = 'observed' | 'repeated' | 'demonstrated'

function isEvidenceType(value: string): value is EvidenceType {
  return ['project', 'artifact', 'focus', 'decision', 'review', 'practice', 'feedback'].includes(value)
}

function isEvidenceStrength(value: string): value is EvidenceStrength {
  return ['observed', 'repeated', 'demonstrated'].includes(value)
}

export const Route = createFileRoute('/progress')({
  loader: async () => {
    const user = await queryClient.fetchQuery(trpc.auth.getCurrentUser.queryOptions())
    if (!user) throw redirect({ to: '/signin' })
    const [inboxCount, progress] = await Promise.all([
      queryClient.fetchQuery(trpc.captures.countInboxCaptures.queryOptions()),
      queryClient.fetchQuery(trpc.progress.getProgress.queryOptions()),
    ])
    return { user, inboxCount, progress: progress as ProgressView }
  },
  component: ProgressPage,
  pendingComponent: ProgressPending,
})

function ProgressPending() {
  return <div className="px-6 py-8 md:px-12" aria-busy="true"><p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading Progress…</p></div>
}

function ProgressPage() {
  const { user, inboxCount, progress: initialProgress } = Route.useLoaderData()
  const [progress, setProgress] = useState(initialProgress)
  const [skillId, setSkillId] = useState('')
  const [skillName, setSkillName] = useState('')
  const [description, setDescription] = useState('')
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('artifact')
  const [evidenceId, setEvidenceId] = useState('')
  const [summary, setSummary] = useState('')
  const [strength, setStrength] = useState<EvidenceStrength>('observed')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function saveEvidence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const selectedSkill = progress.skills.find((skill) => skill.id === skillId)
      const result = await trpcClient.progress.saveSkillEvidence.mutate({
        skillId: skillId || undefined,
        skillName: skillName.trim() || selectedSkill?.name || '',
        description: description.trim() || undefined,
        evidenceType,
        evidenceId: evidenceId.trim(),
        summary: summary.trim(),
        strength,
        expectedSkillRevision: selectedSkill?.revision,
      })
      setProgress(result.progress)
      setSkillId(result.progress.skills.find((skill) => skill.name === (skillName.trim() || selectedSkill?.name))?.id ?? '')
      setSkillName('')
      setDescription('')
      setEvidenceId('')
      setSummary('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Evidence could not be saved. Nothing was changed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell email={user.email} inboxCount={inboxCount}>
      <main aria-labelledby="progress-title" className="space-y-8">
        <header>
          <p className="text-[length:var(--text-xs)] uppercase tracking-[0.18em] text-[var(--color-text-muted)]">Progress</p>
          <h1 id="progress-title" className="mt-2 text-[length:var(--text-3xl)] font-semibold">A record of work that became real</h1>
          <p className="mt-2 max-w-2xl text-[var(--color-text-secondary)]">Completed work and its evidence come first. XP and Momentum describe the record; they do not judge your worth or unlock essential work.</p>
        </header>

        <section aria-labelledby="artifacts-heading" className="space-y-3">
          <h2 id="artifacts-heading" className="text-[length:var(--text-xl)] font-semibold">Artifacts</h2>
          {progress.artifacts.length === 0 ? <p className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4 text-[var(--color-text-secondary)]">No Artifacts yet. A completed Project can leave a tangible result here.</p> : <div className="grid gap-3 md:grid-cols-2">{progress.artifacts.map((artifact) => <article key={artifact.id} className="rounded-[var(--radius-card)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4"><p className="text-[length:var(--text-xs)] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">{artifact.type}</p><h3 className="mt-1 font-medium">{artifact.title}</h3><p className="mt-1 text-[var(--color-text-secondary)]">{artifact.projectName} · {new Date(artifact.completionDate).toLocaleDateString()}</p><p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">Evidence ID: {artifact.id}</p>{artifact.version ? <p className="mt-2 text-[length:var(--text-sm)]">Version {artifact.version}</p> : null}{artifact.lessons ? <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Lesson: {artifact.lessons}</p> : null}</article>)}</div>}
        </section>

        <section aria-labelledby="completed-projects-heading" className="space-y-3">
          <h2 id="completed-projects-heading" className="text-[length:var(--text-xl)] font-semibold">Completed Projects</h2>
          {progress.completedProjects.length === 0 ? <p className="text-[var(--color-text-secondary)]">No completed Projects yet.</p> : <ul className="space-y-2">{progress.completedProjects.map((project) => <li key={project.id} className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><p className="font-medium">{project.name}</p><p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{project.result ?? 'Completed with an inspectable record.'}{project.artifactId ? ' · Artifact attached' : ''}</p></li>)}</ul>}
        </section>

        <section aria-labelledby="momentum-heading" className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-5">
          <h2 id="momentum-heading" className="text-[length:var(--text-xl)] font-semibold">Momentum</h2>
          <p className="mt-2 text-3xl font-semibold">{progress.profile.momentum}<span className="text-base font-normal text-[var(--color-text-muted)]"> / 100</span></p>
          <p className="mt-2 max-w-xl text-[var(--color-text-secondary)]">Momentum changes gradually with meaningful work. A missed day does not erase it, and Recovery Mode can preserve or build it.</p>
        </section>

        <section aria-labelledby="skills-heading" className="space-y-4">
          <div><h2 id="skills-heading" className="text-[length:var(--text-xl)] font-semibold">Skills</h2><p className="mt-1 text-[var(--color-text-secondary)]">Every Skill detail is linked to concrete evidence you can inspect.</p></div>
          {progress.skills.length > 0 ? <div className="space-y-3">{progress.skills.map((skill) => <article key={skill.id} className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"><div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-medium">{skill.name}</h3><span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{skill.evidence.length} evidence record{skill.evidence.length === 1 ? '' : 's'}</span></div>{skill.description ? <p className="mt-1 text-[var(--color-text-secondary)]">{skill.description}</p> : null}<ul className="mt-3 space-y-2">{skill.evidence.map((item) => <li key={item.id} className="text-[length:var(--text-sm)]"><span className="font-medium">{item.evidenceType}:</span> {item.summary} <span className="text-[var(--color-text-muted)]">({item.evidenceId})</span></li>)}</ul></article>)}</div> : <p className="text-[var(--color-text-secondary)]">No Skills have evidence yet. Add one below when you can point to real work.</p>}
          <form onSubmit={(event) => void saveEvidence(event)} className="space-y-3 rounded-[var(--radius-card)] border border-[var(--color-border)] p-4" aria-label="Add Skill evidence">
            <h3 className="font-medium">Add concrete evidence</h3>
            {error ? <p role="alert" className="text-[var(--color-critical)]">{error}</p> : null}
            <label className="block text-[length:var(--text-sm)]">Existing Skill<select value={skillId} onChange={(event) => { setSkillId(event.target.value); const selected = progress.skills.find((skill) => skill.id === event.target.value); setSkillName(selected?.name ?? '') }} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3"><option value="">Create or name a Skill below</option>{progress.skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
            <label className="block text-[length:var(--text-sm)]">Skill name<input value={skillName} onChange={(event) => setSkillName(event.target.value)} required={!skillId} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label>
            <label className="block text-[length:var(--text-sm)]">Evidence type<select value={evidenceType} onChange={(event) => { if (isEvidenceType(event.target.value)) setEvidenceType(event.target.value) }} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3"><option value="artifact">Artifact</option><option value="project">Project</option><option value="focus">Focus</option><option value="decision">Decision</option><option value="review">Review</option><option value="practice">Practice</option><option value="feedback">Feedback</option></select></label>
            <label className="block text-[length:var(--text-sm)]">Evidence strength<select value={strength} onChange={(event) => { if (isEvidenceStrength(event.target.value)) setStrength(event.target.value) }} className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3"><option value="observed">Observed</option><option value="repeated">Repeated</option><option value="demonstrated">Demonstrated</option></select></label>
            <label className="block text-[length:var(--text-sm)]">Evidence ID or reference<input value={evidenceId} onChange={(event) => setEvidenceId(event.target.value)} placeholder="Artifact or Project identifier" required className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3" /></label>
            <label className="block text-[length:var(--text-sm)]">What does this show?<textarea value={summary} onChange={(event) => setSummary(event.target.value)} required rows={3} className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-2" /></label>
            <button type="submit" disabled={saving} className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 font-medium text-[var(--color-accent-contrast)]">{saving ? 'Saving…' : 'Save evidence'}</button>
          </form>
        </section>

        <section aria-labelledby="xp-heading" className="space-y-3">
          <h2 id="xp-heading" className="text-[length:var(--text-xl)] font-semibold">XP and level detail</h2>
          <p className="text-[var(--color-text-secondary)]">{progress.profile.xp} XP · Level {progress.profile.level}. XP is only recorded with an explanation tied to meaningful work, Projects, Artifacts, Decisions, or Reviews.</p>
          {progress.events.length > 0 ? <ul className="space-y-2">{progress.events.map((event) => <li key={event.id} className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-3 text-[length:var(--text-sm)]"><span className="font-medium">+{event.xp} XP</span> · {event.explanation}<span className="block text-[var(--color-text-muted)]">{event.eventType} · Momentum {event.momentumChange >= 0 ? '+' : ''}{event.momentumChange}</span></li>)}</ul> : <p className="text-[var(--color-text-secondary)]">No XP events yet. Opening Trekie or creating Tasks does not add one.</p>}
        </section>
      </main>
    </AppShell>
  )
}
