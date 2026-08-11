import { useRef, useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '../../components/app-shell.tsx'
import {
  AVAILABILITY_LABELS,
  ORIGIN_LABELS,
  SOURCE_INTEGRITY_LABELS,
  STATUS_LABELS,
} from '../../components/status-labels.ts'
import { DecisionFormDialog } from '../../components/decision-form-dialog.tsx'
import { ContextualNotes } from '../../components/contextual-notes.tsx'
import { ProjectCompletionDialog } from '../../components/project-completion-dialog.tsx'
import { ProjectReviewDialog } from '../../components/project-review-dialog.tsx'
import { ProjectHierarchyPanel } from '../../components/project-hierarchy-panel.tsx'
import { ProjectCoordinationPanel } from '../../components/project-coordination-panel.tsx'
import { ProjectAgentReports } from '../../components/project-agent-reports.tsx'
import { trpcClient, queryClient, trpc } from '../../main.tsx'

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

type OriginCaptureView = {
  content: string
  receivedAt: string
  captureType: string
  source: string
  extractionStatus: string
  attachment: {
    kind: string
    name: string
    mediaType: string
    size: number
    reference: string
    dataUrl?: string
  } | null
}

function CaptureProvenance({ capture }: { capture: OriginCaptureView }) {
  return (
    <div className="mt-3 flex flex-col gap-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
      <p>
        Capture type: {CAPTURE_TYPE_LABELS[capture.captureType] ?? capture.captureType}
      </p>
      {capture.attachment?.kind === 'link' ? (
        <p>Original reference: {capture.attachment.reference}</p>
      ) : capture.attachment ? (
        <p>
          Original attachment: {capture.attachment.name} · {capture.attachment.mediaType} ·{' '}
          {capture.attachment.size} bytes
        </p>
      ) : null}
      {EXTRACTION_STATUS_LABELS[capture.extractionStatus] ? (
        <p>{EXTRACTION_STATUS_LABELS[capture.extractionStatus]}</p>
      ) : null}
      <p>Source: {capture.source}</p>
    </div>
  )
}

export const Route = createFileRoute('/projects/$projectId')({
  loader: async ({ params }) => {
    const user = await queryClient.fetchQuery(
      trpc.auth.getCurrentUser.queryOptions(),
    )
    if (!user) throw redirect({ to: '/signin' })

    const [project, accessState] = await Promise.all([
      queryClient.fetchQuery(
        trpc.projects.getProject.queryOptions(params.projectId),
      ),
      queryClient.fetchQuery(
        trpc.sharedProject.getProjectAccessState.queryOptions(params.projectId),
      ),
    ])

    const [goals, areas] =
      project?.sharing.role === 'owner'
        ? await Promise.all([
            queryClient.fetchQuery(trpc.goalsAreas.listGoals.queryOptions()),
            queryClient.fetchQuery(trpc.goalsAreas.listAreas.queryOptions()),
          ])
        : [[], []]

    return { user, project, accessState, goals, areas }
  },
  component: ProjectPage,
  pendingComponent: ProjectPending,
})

function ProjectPending() {
  return (
    <div className="px-6 py-8 md:px-12" aria-busy="true">
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
        Loading the project…
      </p>
    </div>
  )
}

type TabId =
  | 'definition'
  | 'work'
  | 'questions'
  | 'decisions'
  | 'notesFiles'
  | 'dependencies'
  | 'coordination'
  | 'agentReports'
  | 'activity'

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'definition', label: 'Definition' },
  { id: 'work', label: 'Work' },
  { id: 'questions', label: 'Questions' },
  { id: 'decisions', label: 'Decisions' },
  { id: 'notesFiles', label: 'Notes & files' },
  { id: 'dependencies', label: 'Dependencies' },
  { id: 'coordination', label: 'Coordination' },
  { id: 'agentReports', label: 'Agent reports' },
  { id: 'activity', label: 'Activity' },
]

function ProjectPage() {
  const { projectId } = Route.useParams()
  const { user, project, accessState, goals, areas } = Route.useLoaderData()
  const [activeTab, setActiveTab] = useState<TabId>('work')
  const [showCompletion, setShowCompletion] = useState(false)
  const [showReview, setShowReview] = useState(false)
  const [reviewEndPending, setReviewEndPending] = useState<{
    reviewId: string
    reviewRevision: number
    projectRevision: number
  } | null>(null)
  const router = useRouter()
  const completionTriggerRef = useRef<HTMLButtonElement>(null)
  const reviewTriggerRef = useRef<HTMLButtonElement>(null)

  function closeCompletion() {
    setShowCompletion(false)
    setReviewEndPending(null)
    window.requestAnimationFrame(() => completionTriggerRef.current?.focus())
  }

  function closeReview() {
    setShowReview(false)
    window.requestAnimationFrame(() => reviewTriggerRef.current?.focus())
  }

  if (!project) {
    const message =
      accessState.state === 'pending'
        ? 'This Project is waiting for your acceptance.'
        : accessState.state === 'revoked'
          ? 'This shared Project is no longer available to you.'
          : 'This project could not be found.'
    return (
      <AppShell email={user.email} inboxCount={0}>
        <p className="text-[length:var(--text-base)] text-[var(--color-text-secondary)]">{message}</p>
        <ProjectCoordinationPanel projectId={projectId} />
      </AppShell>
    )
  }

  return (
    <AppShell email={user.email} inboxCount={0}>
      <nav aria-label="Breadcrumb">
        <Link
          to="/projects"
          className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          Projects
        </Link>
        <span className="mx-2 text-[var(--color-text-muted)]">/</span>
        <span className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
          {project.name}
        </span>
      </nav>

      {/* M05 §4.12: status + name + primary action */}
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h1 className="text-[length:var(--text-xl)] font-semibold tracking-tight">
          {project.name}
        </h1>
        <span className="shrink-0 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
          {STATUS_LABELS[project.status] ?? project.status}
          {project.statusReason ? ` — ${project.statusReason}` : ''}
        </span>
      </div>

      {/* M05 §4.12 main column: Current state before anything else */}
      <section aria-label="Current state" className="mt-6">
        <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Current state
        </h2>

        <dl className="mt-3 flex flex-col gap-4">
          {/* Desired result as current summary */}
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Desired result
            </dt>
            <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {project.desiredResult}
            </dd>
          </div>

          {/* Purpose — why this project matters */}
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Why it matters
            </dt>
            <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {project.purpose}
            </dd>
          </div>

          {/* Definition of done */}
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Definition of done
            </dt>
            <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
              {project.definitionOfDone}
            </dd>
          </div>

          {/* Next action — prominent, in a card */}
          {project.nextAction ? (
            <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Next action
              </dt>
              <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {project.nextAction}
              </dd>
            </div>
          ) : (
            <div
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              role="status"
            >
              <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                {project.status === 'active'
                  ? 'This project needs a next action before it can appear as Active work.'
                  : 'No next action yet. This project is not ready to appear as Active work.'}
              </p>
            </div>
          )}

          {/* Blockers: when status is blocked */}
          {project.status === 'blocked' && project.statusReason ? (
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Blocker
              </dt>
              <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {project.statusReason}
              </dd>
            </div>
          ) : null}

          {/* Last Focus session from last session close */}
          {project.lastSessionClose ? (
            <div>
              <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
                Last Focus session
              </h3>
              <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {project.lastSessionClose.progressSummary}
              </dd>
            </div>
          ) : null}

          {/* Restart summary if present */}
          {project.lastSessionClose?.restartSummary ? (
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Restart summary
              </dt>
              <dd className="mt-1 text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                {project.lastSessionClose.restartSummary}
              </dd>
            </div>
          ) : null}

          {project.lastProgressSummary ? (
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                Last progress
              </dt>
              <dd className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
                {project.lastProgressSummary}
              </dd>
              {project.lastProgressAt ? (
                <time dateTime={project.lastProgressAt} className="mt-1 block text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  Recorded {new Date(project.lastProgressAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </time>
              ) : null}
            </div>
          ) : null}
        </dl>

        {/* Provenance: origin capture */}
        {project.originCapture ? (
          <section aria-label="From your Inbox" className="mt-4">
            <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
              Source Capture
            </h3>
            <blockquote className="mt-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <p className="whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                {project.originCapture.content}
              </p>
              <footer className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                Captured{' '}
                <time dateTime={project.originCapture.receivedAt}>
                  {new Date(project.originCapture.receivedAt).toLocaleString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
                , kept exactly as written.
              </footer>
              <CaptureProvenance capture={project.originCapture} />
            </blockquote>
          </section>
        ) : null}

        {project.sourceNoteId ? (
          <p className="mt-4 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            Source Note backlink preserved.{' '}
            <Link
              to="/notes/$noteId"
              params={{ noteId: project.sourceNoteId }}
              className="text-[var(--color-accent)] underline"
            >
              Inspect the source Note
            </Link>
          </p>
        ) : null}

        {project.sharing.role === 'owner' ? (
          <ContextualNotes projectId={project.id} />
        ) : null}

        {/* Ticket 12: completion is explicit and unavailable after the Project is terminal. */}
        {project.sharing.role === 'owner' && project.status !== 'completed' && project.status !== 'abandoned' ? (
          <div className="mt-4">
            <button
              ref={reviewTriggerRef}
              type="button"
              onClick={() => setShowReview(true)}
              className="mr-2 inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-canvas)]"
            >
              Review Project
            </button>
            <button
              ref={completionTriggerRef}
              type="button"
              onClick={() => setShowCompletion(true)}
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-border-strong)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-canvas)]"
            >
              Complete Project
            </button>
          </div>
        ) : null}

        {/* M05 §4.12 primary action: Prepare Focus for the current next action */}
        {project.sharing.role === 'owner' && project.hasValidNextAction && project.status === 'active' ? (
          <div className="mt-4">
            <Link
              to="/focus"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
            >
              Prepare Focus
            </Link>
          </div>
        ) : null}
      </section>

      <ProjectHierarchyPanel
        projectId={project.id}
        expectedProjectRevision={project.revision}
        currentGoalId={project.goalId}
        currentAreaId={project.areaId}
        goals={goals}
        areas={areas}
        sharingRole={project.sharing.role}
        onSaved={async () => {
          await router.invalidate()
        }}
      />

      {project.completion ? (
        <section
          aria-label="Completion record"
          className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
              Final record
            </h2>
            <time
              dateTime={project.completion.completedAt}
              className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]"
            >
              {new Date(project.completion.completedAt).toLocaleDateString('en-GB')}
            </time>
          </div>
          <dl className="mt-4 flex flex-col gap-3">
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Definition of done</dt>
              <dd className="mt-1 text-[length:var(--text-sm)] leading-[var(--leading-reading)]">
                {project.completion.definitionCheck === 'yes' ? 'Met' : 'Partially met'}
              </dd>
            </div>
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Result</dt>
              <dd className="mt-1 whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)]">{project.completion.result}</dd>
            </div>
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Final summary</dt>
              <dd className="mt-1 whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)]">{project.completion.finalSummary}</dd>
            </div>
            <div>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">Lessons</dt>
              <dd className="mt-1 whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)]">{project.completion.lessons}</dd>
            </div>
          </dl>
          {project.taskDispositions.length > 0 ? (
            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              <h3 className="text-[length:var(--text-sm)] font-semibold">Remaining work disposition</h3>
              <ul className="mt-2 flex flex-col gap-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                {project.taskDispositions.map((disposition) => {
                  const task = project.tasks.find((candidate) => candidate.id === disposition.taskId)
                  return (
                    <li key={disposition.id}>
                      <span>{task?.action ?? 'Unfinished Task'}: {disposition.disposition}</span>
                      {disposition.followOnWork ? ` — ${disposition.followOnWork}` : ''}
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}
          {project.artifact ? (
            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              <h3 className="text-[length:var(--text-sm)] font-semibold">Artifact: {project.artifact.title}</h3>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{project.artifact.type}</p>
              {project.artifact.description ? (
                <p className="mt-2 whitespace-pre-wrap text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">{project.artifact.description}</p>
              ) : null}
              {project.artifact.version ? (
                <p className="mt-2 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">Version: {project.artifact.version}</p>
              ) : null}
              {project.artifact.file ? (
                <p className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">File: {project.artifact.file}</p>
              ) : null}
              {project.artifact.link ? (
                <a href={project.artifact.link} className="mt-2 inline-block text-[length:var(--text-sm)] text-[var(--color-accent)] underline">Open Artifact link</a>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* M05 §4.12: secondary tab strip */}
      <nav aria-label="Project sections" className="mt-8 max-w-full">
        <ul className="flex flex-wrap gap-1 border-b border-[var(--color-border)]">
          {TABS.map((tab) => (
            <li key={tab.id}>
              <button
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] rounded-t-[var(--radius-control)] px-4 text-center text-[length:var(--text-sm)] font-medium whitespace-normal ${
                  activeTab === tab.id
                    ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-text-primary)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                }`}
                aria-selected={activeTab === tab.id}
                role="tab"
              >
                {tab.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6">
        {activeTab === 'definition' && (
          <DefinitionTab
            purpose={project.purpose}
            definitionOfDone={project.definitionOfDone}
            originCapture={project.originCapture}
          />
        )}
        {activeTab === 'work' && (
          <WorkTab
            projectId={project.id}
            tasks={project.tasks}
            workstreams={project.workstreams}
          />
        )}
        {activeTab === 'questions' && (
          <QuestionsTab projectId={project.id} />
        )}
        {activeTab === 'decisions' && (
          <DecisionsTab projectId={project.id} />
        )}
        {activeTab === 'notesFiles' && (
          <NotesFilesTab projectId={project.id} />
        )}
        {activeTab === 'dependencies' && (
          <DependenciesTab projectId={project.id} tasks={project.tasks} />
        )}
        {activeTab === 'coordination' && (
          <ProjectCoordinationPanel projectId={project.id} />
        )}
        {activeTab === 'agentReports' && (
          <ProjectAgentReports projectId={project.id} />
        )}
        {activeTab === 'activity' && (
          <ActivityTab activity={project.activity} />
        )}
      </div>
      {showCompletion ? (
        <ProjectCompletionDialog
          projectId={project.id}
          tasks={project.tasks}
          projectReview={reviewEndPending ?? undefined}
          onClose={closeCompletion}
          onCompleted={async () => {
            setShowCompletion(false)
            setReviewEndPending(null)
            await router.invalidate()
          }}
        />
      ) : null}
      {showReview ? (
        <ProjectReviewDialog
          projectId={project.id}
          projectRevision={project.revision}
          onClose={closeReview}
          onCompleted={async () => {
            setShowReview(false)
            await router.invalidate()
          }}
          onEndPending={(pending) => {
            setShowReview(false)
            setReviewEndPending(pending)
            setShowCompletion(true)
          }}
        />
      ) : null}
    </AppShell>
  )
}

/* ── Definition tab (M05 §4.12 Definition section) ────────────────────── */

function DefinitionTab({
  purpose,
  definitionOfDone,
  originCapture,
}: {
  purpose: string
  definitionOfDone: string
  originCapture: OriginCaptureView | null
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Why it matters
        </h3>
        <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
          {purpose}
        </p>
      </div>
      <div>
        <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
          Definition of done
        </h3>
        <p className="mt-1 text-[length:var(--text-base)] leading-[var(--leading-reading)]">
          {definitionOfDone}
        </p>
      </div>
      {originCapture ? (
        <section aria-label="From your Inbox">
          <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
            Source Capture
          </h3>
          <blockquote className="mt-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="whitespace-pre-wrap text-[length:var(--text-sm)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
              {originCapture.content}
            </p>
            <footer className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              Captured{' '}
              <time dateTime={originCapture.receivedAt}>
                {new Date(originCapture.receivedAt).toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
              , kept exactly as written.
            </footer>
            <CaptureProvenance capture={originCapture} />
          </blockquote>
        </section>
      ) : null}
    </div>
  )
}

/* ── Work tab (M05 §4.14) ─────────────────────────────────────────────── */

type TaskView = {
  id: string
  action: string
  definitionOfDone: string
  status: string
  workstreamId: string | null
  position: number
  sourceNoteId: string | null
  createdAt: string
}

type WorkstreamView = {
  id: string
  name: string
  status: string
  position: number
}

function WorkTab({
  projectId,
  tasks,
  workstreams,
}: {
  projectId: string
  tasks: Array<TaskView>
  workstreams: Array<WorkstreamView>
}) {
  const router = useRouter()
  const [showCreateTask, setShowCreateTask] = useState(false)
  const [showCreateWorkstream, setShowCreateWorkstream] = useState(false)
  const [newWorkstreamName, setNewWorkstreamName] = useState('')
  const [newTaskAction, setNewTaskAction] = useState('')
  const [newTaskDod, setNewTaskDod] = useState('')
  const [newTaskWorkstreamId, setNewTaskWorkstreamId] = useState<string>('')
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null)
  const [newNextAction, setNewNextAction] = useState('')

  const hasContent = tasks.length > 0 || workstreams.length > 0

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setShowCreateTask(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Create task
        </button>
        <button
          type="button"
          onClick={() => setShowCreateWorkstream(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          Create workstream
        </button>
      </div>

      {!hasContent && !showCreateTask && !showCreateWorkstream ? (
        <div className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            No tasks yet. Create a task to start breaking down the work.
          </p>
        </div>
      ) : null}

      {/* Create workstream form */}
      {showCreateWorkstream ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!newWorkstreamName.trim()) return
            await trpcClient.projects.createWorkstream.mutate({
              projectId,
              name: newWorkstreamName.trim(),
            })
            setNewWorkstreamName('')
            setShowCreateWorkstream(false)
            await queryClient.invalidateQueries({
              queryKey: trpc.projects.getProject.queryKey(projectId),
            })
            await router.invalidate()
          }}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
        >
          <label htmlFor="workstream-name" className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
            Workstream name
          </label>
          <input
            id="workstream-name"
            type="text"
            value={newWorkstreamName}
            onChange={(e) => setNewWorkstreamName(e.target.value)}
            className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
            autoFocus
          />
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowCreateWorkstream(false)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* Create task form */}
      {showCreateTask ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!newTaskAction.trim() || !newTaskDod.trim()) return
            await trpcClient.projects.createTask.mutate({
              projectId,
              action: newTaskAction.trim(),
              definitionOfDone: newTaskDod.trim(),
              workstreamId: newTaskWorkstreamId || undefined,
            })
            setNewTaskAction('')
            setNewTaskDod('')
            setNewTaskWorkstreamId('')
            setShowCreateTask(false)
            await queryClient.invalidateQueries({
              queryKey: trpc.projects.getProject.queryKey(projectId),
            })
            await router.invalidate()
          }}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
        >
          <div className="flex flex-col gap-3">
            <div>
              <label htmlFor="task-action" className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
                Action
              </label>
              <input
                id="task-action"
                type="text"
                value={newTaskAction}
                onChange={(e) => setNewTaskAction(e.target.value)}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="task-dod" className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
                Definition of done
              </label>
              <input
                id="task-dod"
                type="text"
                value={newTaskDod}
                onChange={(e) => setNewTaskDod(e.target.value)}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
            {workstreams.length > 0 ? (
              <div>
                <label htmlFor="task-workstream" className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
                  Workstream (optional)
                </label>
                <select
                  id="task-workstream"
                  value={newTaskWorkstreamId}
                  onChange={(e) => setNewTaskWorkstreamId(e.target.value)}
                  className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                >
                  <option value="">None (directly in project)</option>
                  {workstreams.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowCreateTask(false)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* Workstream groups */}
      {workstreams.map((ws) => {
        const wsTasks = tasks.filter((t) => t.workstreamId === ws.id)
        return (
          <section key={ws.id} aria-label={`Workstream: ${ws.name}`}>
            <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
              {ws.name}
            </h3>
            {wsTasks.length === 0 ? (
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                No tasks in this workstream yet.
              </p>
            ) : (
              <TaskGroup
                tasks={wsTasks}
                projectId={projectId}
                completingTaskId={completingTaskId}
                setCompletingTaskId={setCompletingTaskId}
                newNextAction={newNextAction}
                setNewNextAction={setNewNextAction}
              />
            )}
          </section>
        )
      })}

      {/* Ungrouped tasks */}
      {(() => {
        const ungrouped = tasks.filter((t) => !t.workstreamId)
        if (ungrouped.length === 0) return null
        return (
          <section aria-label="Tasks">
            <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
              Tasks
            </h3>
            <TaskGroup
              tasks={ungrouped}
              projectId={projectId}
              completingTaskId={completingTaskId}
              setCompletingTaskId={setCompletingTaskId}
              newNextAction={newNextAction}
              setNewNextAction={setNewNextAction}
            />
          </section>
        )
      })()}
    </div>
  )
}

function TaskGroup({
  tasks,
  projectId,
  completingTaskId,
  setCompletingTaskId,
  newNextAction,
  setNewNextAction,
}: {
  tasks: Array<TaskView>
  projectId: string
  completingTaskId: string | null
  setCompletingTaskId: (id: string | null) => void
  newNextAction: string
  setNewNextAction: (v: string) => void
}) {
  const router = useRouter()
  const statusOrder = [
    'in_progress',
    'ready',
    'waiting',
    'blocked',
    'planned',
    'completed',
  ]
  const sorted = [...tasks].sort(
    (a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status),
  )

  return (
    <ul className="mt-2 flex flex-col gap-2" role="list">
      {sorted.map((task) => (
        <li
          key={task.id}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
                {task.action}
              </p>
              {task.sourceNoteId ? (
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  From a Note ·{' '}
                  <Link
                    to="/notes/$noteId"
                    params={{ noteId: task.sourceNoteId }}
                    className="text-[var(--color-accent)] underline"
                  >
                    inspect source
                  </Link>
                </p>
              ) : null}
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                {task.definitionOfDone}
              </p>
            </div>
            <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
              {STATUS_LABELS[task.status] ?? task.status}
            </span>
          </div>
          {task.status !== 'completed' && task.status !== 'cancelled' ? (
            <div className="mt-2 flex gap-2">
              {completingTaskId === task.id ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    await trpcClient.projects.completeTask.mutate({
                      taskId: task.id,
                      newNextAction: newNextAction.trim() || undefined,
                    })
                    setCompletingTaskId(null)
                    setNewNextAction('')
                    await queryClient.invalidateQueries({
                      queryKey: trpc.projects.getProject.queryKey(projectId),
                    })
                    await router.invalidate()
                  }}
                  className="flex flex-1 flex-col gap-2"
                >
                  <input
                    type="text"
                    placeholder="New next action (required if this is the current next action)"
                    value={newNextAction}
                    onChange={(e) => setNewNextAction(e.target.value)}
                    className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--color-accent-contrast)]"
                    >
                      Confirm complete
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompletingTaskId(null)
                        setNewNextAction('')
                      }}
                      className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setCompletingTaskId(task.id)}
                  className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                >
                  Complete
                </button>
              )}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

/* ── Questions tab (M05 §4.15, US-29) ────────────────────────────────── */

type DecisionView = {
  id: string
  projectId: string
  statement: string
  context: string
  rationale: string
  alternatives: string | null
  evidence: string | null
  assumptions: string | null
  consequences: string | null
  reversalConditions: string | null
  status: string
  supersedesId: string | null
  sourceNoteId: string | null
  createdAt: string
}

function QuestionsTab({ projectId }: { projectId: string }) {
  const router = useRouter()
  const [showCreateQuestion, setShowCreateQuestion] = useState(false)
  const [newQuestionText, setNewQuestionText] = useState('')
  const [newQuestionWhy, setNewQuestionWhy] = useState('')
  const [resolvingQuestionId, setResolvingQuestionId] = useState<string | null>(null)

  const questionsQuery = useQuery(
    trpc.questions.listProjectQuestions.queryOptions(projectId),
  )

  const questions = questionsQuery.data ?? []
  const openQuestions = questions.filter(
    (q) => q.status === 'open' || q.status === 'researching',
  )
  const answeredQuestions = questions.filter((q) => q.status === 'answered')

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setShowCreateQuestion(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Record question
        </button>
      </div>

      {questions.length === 0 && !showCreateQuestion ? (
        <div className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            No open questions. Record uncertainty here — it stays separate from
            your Tasks until it becomes a Decision.
          </p>
        </div>
      ) : null}

      {/* Record question form */}
      {showCreateQuestion ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!newQuestionText.trim() || !newQuestionWhy.trim()) return
            await trpcClient.questions.createQuestion.mutate({
              projectId,
              text: newQuestionText.trim(),
              whyItMatters: newQuestionWhy.trim(),
            })
            setNewQuestionText('')
            setNewQuestionWhy('')
            setShowCreateQuestion(false)
            // The tRPC proxy keys are [pathSegments, input]; the path prefix
            // invalidates every question/decision query for this Project.
            await queryClient.invalidateQueries({ queryKey: [['questions']] })
            await router.invalidate()
          }}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
        >
          <div className="flex flex-col gap-3">
            <div>
              <label
                htmlFor="question-text"
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                Question
              </label>
              <textarea
                id="question-text"
                value={newQuestionText}
                onChange={(e) => setNewQuestionText(e.target.value)}
                rows={2}
                autoFocus
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
            <div>
              <label
                htmlFor="question-why"
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                Why it matters
              </label>
              <textarea
                id="question-why"
                value={newQuestionWhy}
                onChange={(e) => setNewQuestionWhy(e.target.value)}
                rows={2}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)]"
            >
              Record question
            </button>
            <button
              type="button"
              onClick={() => setShowCreateQuestion(false)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* Open questions */}
      {openQuestions.length > 0 ? (
        <section aria-label="Open questions">
          <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
            Open questions
          </h3>
          <ul className="mt-2 flex flex-col gap-2" role="list">
            {openQuestions.map((question) => (
              <li
                key={question.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
                  {question.text}
                </p>
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  Why it matters: {question.whyItMatters}
                </p>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => setResolvingQuestionId(question.id)}
                    className="min-h-[36px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--color-accent-contrast)]"
                  >
                    Resolve as Decision
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Answered questions, linked to the Decision that answered them */}
      {answeredQuestions.length > 0 ? (
        <section aria-label="Answered questions">
          <h3 className="text-[length:var(--text-sm)] font-semibold text-[var(--color-text-muted)]">
            Answered questions
          </h3>
          <ul className="mt-2 flex flex-col gap-2" role="list">
            {answeredQuestions.map((question) => (
              <li
                key={question.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
                  {question.text}
                </p>
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  Why it matters: {question.whyItMatters}
                </p>
                <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
                  Answered by a Decision — see the Decisions tab.
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {resolvingQuestionId ? (
        <DecisionFormDialog
          projectId={projectId}
          questionId={resolvingQuestionId}
          onClose={() => setResolvingQuestionId(null)}
        />
      ) : null}
    </div>
  )
}

/* ── Decisions tab (M05 §4.16, US-28; PROJECT-09 immutable history) ──── */

function DecisionsTab({ projectId }: { projectId: string }) {
  const [dialog, setDialog] = useState<
    | { mode: 'record'; questionId?: string }
    | { mode: 'correct' | 'reverse'; decisionId: string }
    | null
  >(null)

  const decisionsQuery = useQuery(
    trpc.questions.listProjectDecisions.queryOptions(projectId),
  )
  const decisions = decisionsQuery.data ?? []

  // Chain roots: Decisions no other Decision supersedes.
  const referencedIds = new Set(
    decisions.map((d) => d.supersedesId).filter((id): id is string => id !== null),
  )
  const roots = decisions.filter((d) => !referencedIds.has(d.id))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setDialog({ mode: 'record' })}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Record decision
        </button>
      </div>

      {decisions.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            No decisions recorded yet. Decisions are durable: correcting,
            superseding, or reversing one never rewrites it — the change becomes
            a new linked record.
          </p>
        </div>
      ) : null}

      {roots.map((root) => (
        <DecisionChain
          key={root.id}
          rootId={root.id}
          onCorrect={(decisionId) =>
            setDialog({ mode: 'correct', decisionId })
          }
          onReverse={(decisionId) =>
            setDialog({ mode: 'reverse', decisionId })
          }
        />
      ))}

      {dialog ? (
        <DecisionFormDialog
          projectId={projectId}
          questionId={dialog.mode === 'record' ? dialog.questionId : undefined}
          priorDecisionId={dialog.mode === 'record' ? undefined : dialog.decisionId}
          relationship={dialog.mode === 'reverse' ? 'reverses' : 'supersedes'}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  )
}

/** One immutable Decision chain, oldest record first (PROJECT-09). */
function DecisionChain({
  rootId,
  onCorrect,
  onReverse,
}: {
  rootId: string
  onCorrect: (decisionId: string) => void
  onReverse: (decisionId: string) => void
}) {
  const historyQuery = useQuery(
    trpc.questions.getDecisionHistory.queryOptions(rootId),
  )
  const history = historyQuery.data ?? []
  const latest = history[history.length - 1]

  return (
    <section
      aria-label="Decision history"
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <ol className="flex flex-col gap-3" role="list">
        {history.map((decision, index) => (
          <li key={decision.id}>
            <DecisionCard
              decision={decision}
              isLatest={index === history.length - 1}
            />
          </li>
        ))}
      </ol>
      {latest && latest.status === 'recorded' ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => onCorrect(latest.id)}
            className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Correct decision
          </button>
          <button
            type="button"
            onClick={() => onReverse(latest.id)}
            className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Reverse decision
          </button>
        </div>
      ) : null}
    </section>
  )
}

function DecisionCard({
  decision,
  isLatest,
}: {
  decision: DecisionView
  isLatest: boolean
}) {
  const fields: Array<[string, string | null]> = [
    ['Context', decision.context],
    ['Rationale', decision.rationale],
    ['Alternatives', decision.alternatives],
    ['Evidence', decision.evidence],
    ['Assumptions', decision.assumptions],
    ['Consequences', decision.consequences],
    ['Reversal conditions', decision.reversalConditions],
  ]

  return (
    <div className="rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
          {decision.statement}
        </p>
        <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          {STATUS_LABELS[decision.status] ?? decision.status}
          {decision.supersedesId ? ' — linked' : ''}
        </span>
      </div>
      {decision.sourceNoteId ? (
        <p className="mt-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          From a Note ·{' '}
          <Link
            to="/notes/$noteId"
            params={{ noteId: decision.sourceNoteId }}
            className="text-[var(--color-accent)] underline"
          >
            inspect source
          </Link>
        </p>
      ) : null}
      {isLatest && decision.status === 'recorded' ? (
        <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          This is the current Decision.
        </p>
      ) : null}
      <dl className="mt-2 flex flex-col gap-2">
        {fields.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
                {label}
              </dt>
              <dd className="mt-0.5 whitespace-pre-wrap text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                {value}
              </dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  )
}

/* ── Notes & files tab (M05 §4.12, M13 §12.4, US-38/US-42) ──────────── */

function NotesFilesTab({ projectId }: { projectId: string }) {
  const router = useRouter()
  const [showNewNote, setShowNewNote] = useState(false)
  const [showLinkNote, setShowLinkNote] = useState(false)
  const [newNoteTitle, setNewNoteTitle] = useState('')
  const [newNoteContent, setNewNoteContent] = useState('')
  const [newNoteIntegrity, setNewNoteIntegrity] = useState('')
  const [linkNoteId, setLinkNoteId] = useState('')
  const [showNewFile, setShowNewFile] = useState(false)
  const [showLinkFile, setShowLinkFile] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [newFileSource, setNewFileSource] = useState('')
  const [linkFileId, setLinkFileId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const linkedNotesQuery = useQuery(
    trpc.notes.listProjectNotes.queryOptions(projectId),
  )
  const allNotesQuery = useQuery(trpc.notes.listNotes.queryOptions())
  const linkedFilesQuery = useQuery(
    trpc.notes.listProjectFiles.queryOptions(projectId),
  )
  const allFilesQuery = useQuery(
    trpc.notes.listFileReferences.queryOptions(),
  )

  const linkedNotes = linkedNotesQuery.data ?? []
  const linkedFiles = linkedFilesQuery.data ?? []
  const linkedNoteIds = new Set(linkedNotes.map((n) => n.id))
  const linkedFileIds = new Set(linkedFiles.map((f) => f.id))
  const linkableNotes = (allNotesQuery.data ?? []).filter(
    (n) => !linkedNoteIds.has(n.id),
  )
  const linkableFiles = (allFilesQuery.data ?? []).filter(
    (f) => !linkedFileIds.has(f.id),
  )

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: [['notes']] })
    await router.invalidate()
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await refresh()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Nothing was changed.',
      )
    } finally {
      setBusy(false)
    }
  }

  const resetNoteForm = () => {
    setNewNoteTitle('')
    setNewNoteContent('')
    setNewNoteIntegrity('')
    setShowNewNote(false)
  }
  const resetFileForm = () => {
    setNewFileName('')
    setNewFileSource('')
    setShowNewFile(false)
  }

  return (
    <div className="flex flex-col gap-8">
      {error ? (
        <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}

      {/* Notes (M06 §5.2: standalone objects, many-to-many with Projects) */}
      <section aria-label="Linked notes">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowNewNote((v) => !v)}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
          >
            New note
          </button>
          <button
            type="button"
            onClick={() => setShowLinkNote((v) => !v)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Link a note
          </button>
        </div>

        {linkedNotes.length === 0 &&
        !showNewNote &&
        !showLinkNote ? (
          <div className="mt-4 flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              No linked notes. Notes stay your own records — linking one to
              this Project only makes it part of the work context here.
            </p>
          </div>
        ) : null}

        {/* New note: created here and linked to this Project in one action */}
        {showNewNote ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newNoteContent.trim()) return
              void run(async () => {
                const created = await trpcClient.notes.createNote.mutate({
                  title: newNoteTitle.trim() || undefined,
                  content: newNoteContent.trim(),
                  sourceIntegrity: newNoteIntegrity || undefined,
                })
                await trpcClient.notes.linkNoteToProject.mutate({
                  projectId,
                  noteId: created.noteId,
                })
              }).then(() => resetNoteForm())
            }}
            aria-busy={busy}
            className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <div className="flex flex-col gap-3">
              <div>
                <label
                  htmlFor="note-title"
                  className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
                >
                  Title (optional)
                </label>
                <input
                  id="note-title"
                  type="text"
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                  autoFocus
                />
              </div>
              <div>
                <label
                  htmlFor="note-content"
                  className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
                >
                  Content
                </label>
                <textarea
                  id="note-content"
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  rows={3}
                  className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                />
              </div>
              <div>
                <label
                  htmlFor="note-integrity"
                  className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
                >
                  Source type (optional)
                </label>
                <select
                  id="note-integrity"
                  value={newNoteIntegrity}
                  onChange={(e) => setNewNoteIntegrity(e.target.value)}
                  className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                >
                  <option value="">Unclassified</option>
                  {Object.entries(SOURCE_INTEGRITY_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                disabled={busy || !newNoteContent.trim()}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
              >
                Save and link note
              </button>
              <button
                type="button"
                onClick={() => setShowNewNote(false)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {/* Link an existing Note (many-to-many: it may be linked elsewhere) */}
        {showLinkNote ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!linkNoteId) return
              void run(() =>
                trpcClient.notes.linkNoteToProject.mutate({
                  projectId,
                  noteId: linkNoteId,
                }),
              ).then(() => {
                setLinkNoteId('')
                setShowLinkNote(false)
              })
            }}
            aria-busy={busy}
            className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <label
              htmlFor="link-note"
              className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
            >
              Note to link
            </label>
            {linkableNotes.length === 0 ? (
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                No other notes to link. Create a new note to start one.
              </p>
            ) : (
              <select
                id="link-note"
                value={linkNoteId}
                onChange={(e) => setLinkNoteId(e.target.value)}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              >
                <option value="">Choose a note</option>
                {linkableNotes.map((note) => (
                  <option key={note.id} value={note.id}>
                    {note.title ?? note.content.slice(0, 80)}
                  </option>
                ))}
              </select>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                disabled={busy || !linkNoteId || linkableNotes.length === 0}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
              >
                Link note
              </button>
              <button
                type="button"
                onClick={() => setShowLinkNote(false)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {/* Linked Notes with source and origin visible (US-38, NOTE-02) */}
        {linkedNotes.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-2" role="list">
            {linkedNotes.map((note) => (
              <li
                key={note.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
                  {note.title ?? note.content.slice(0, 120)}
                </p>
                {note.title ? (
                  <p className="mt-1 whitespace-pre-wrap text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                    {note.content}
                  </p>
                ) : null}
                <dl className="mt-2 flex flex-col gap-1">
                  <div className="flex gap-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    <dt className="sr-only">Source</dt>
                    <dd>
                      {note.sourceIntegrity
                        ? SOURCE_INTEGRITY_LABELS[note.sourceIntegrity] ??
                          note.sourceIntegrity
                        : 'Unclassified source'}
                    </dd>
                    <dt className="sr-only">Origin</dt>
                    <dd>· {ORIGIN_LABELS[note.origin] ?? note.origin}</dd>
                    <dt className="sr-only">Status</dt>
                    <dd>· {STATUS_LABELS[note.status] ?? note.status}</dd>
                  </div>
                </dl>
                <div className="mt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        trpcClient.notes.unlinkNoteFromProject.mutate({
                          projectId,
                          noteId: note.id,
                        }),
                      )
                    }
                    className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
                  >
                    Unlink note
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Files (Ticket 11: references, not uploads; availability is recoverable) */}
      <section aria-label="Linked files">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowNewFile((v) => !v)}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
          >
            Add file reference
          </button>
          <button
            type="button"
            onClick={() => setShowLinkFile((v) => !v)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Link a file
          </button>
        </div>

        {linkedFiles.length === 0 && !showNewFile && !showLinkFile ? (
          <div className="mt-4 flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
              No linked files. Add a reference to a file you need for this
              work — a missing file shows as unavailable, never deleted.
            </p>
          </div>
        ) : null}

        {/* New file reference: created and linked in one action */}
        {showNewFile ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newFileName.trim()) return
              void run(async () => {
                const created = await trpcClient.notes.createFileReference.mutate({
                  name: newFileName.trim(),
                  source: newFileSource.trim() || undefined,
                })
                await trpcClient.notes.linkFileToProject.mutate({
                  projectId,
                  fileId: created.fileId,
                })
              }).then(() => resetFileForm())
            }}
            aria-busy={busy}
            className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <div className="flex flex-col gap-3">
              <div>
                <label
                  htmlFor="file-name"
                  className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
                >
                  Name
                </label>
                <input
                  id="file-name"
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                  autoFocus
                />
              </div>
              <div>
                <label
                  htmlFor="file-source"
                  className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
                >
                  Where it lives (optional)
                </label>
                <input
                  id="file-source"
                  type="text"
                  value={newFileSource}
                  onChange={(e) => setNewFileSource(e.target.value)}
                  className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
                />
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                disabled={busy || !newFileName.trim()}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
              >
                Save and link file
              </button>
              <button
                type="button"
                onClick={() => setShowNewFile(false)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {/* Link an existing File reference */}
        {showLinkFile ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!linkFileId) return
              void run(() =>
                trpcClient.notes.linkFileToProject.mutate({
                  projectId,
                  fileId: linkFileId,
                }),
              ).then(() => {
                setLinkFileId('')
                setShowLinkFile(false)
              })
            }}
            aria-busy={busy}
            className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <label
              htmlFor="link-file"
              className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
            >
              File reference to link
            </label>
            {linkableFiles.length === 0 ? (
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                No other file references to link.
              </p>
            ) : (
              <select
                id="link-file"
                value={linkFileId}
                onChange={(e) => setLinkFileId(e.target.value)}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              >
                <option value="">Choose a file reference</option>
                {linkableFiles.map((file) => (
                  <option key={file.id} value={file.id}>
                    {file.name}
                  </option>
                ))}
              </select>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                disabled={busy || !linkFileId || linkableFiles.length === 0}
                className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
              >
                Link file
              </button>
              <button
                type="button"
                onClick={() => setShowLinkFile(false)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {/* Linked File references: availability is a recoverable state */}
        {linkedFiles.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-2" role="list">
            {linkedFiles.map((file) => (
              <li
                key={file.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
                    {file.name}
                  </p>
                  <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {AVAILABILITY_LABELS[file.availability] ?? file.availability}
                  </span>
                </div>
                <dl className="mt-1 flex gap-2 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  {file.source ? (
                    <>
                      <dt className="sr-only">Where it lives</dt>
                      <dd>{file.source}</dd>
                    </>
                  ) : null}
                  <dt className="sr-only">Origin</dt>
                  <dd>· {ORIGIN_LABELS[file.origin] ?? file.origin}</dd>
                </dl>

                {file.availability === 'unavailable' ? (
                  <p
                    role="status"
                    className="mt-2 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]"
                  >
                    This file can’t be reached right now. The reference is kept
                    — mark it available again when it returns.
                  </p>
                ) : null}

                <div className="mt-2 flex gap-2">
                  {file.availability === 'available' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          trpcClient.notes.setFileAvailability.mutate({
                            fileId: file.id,
                            availability: 'unavailable',
                          }),
                        )
                      }
                      className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
                    >
                      Mark unavailable
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          trpcClient.notes.setFileAvailability.mutate({
                            fileId: file.id,
                            availability: 'available',
                          }),
                        )
                      }
                      className="min-h-[36px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
                    >
                      Mark available
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        trpcClient.notes.unlinkFileFromProject.mutate({
                          projectId,
                          fileId: file.id,
                        }),
                      )
                    }
                    className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
                  >
                    Unlink file
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  )
}

/* ── Dependencies tab (M05 §4.17, US-18/US-30; PROJECT-10) ───────────── */

type DependencyView = {
  id: string
  projectId: string
  whatIsRequired: string
  ownerOrSource: string | null
  followUp: string | null
  alternativeWork: string | null
  affectedTaskStatus: string
  status: string
  createdAt: string
  affectedTasks: Array<{ taskId: string; action: string; status: string }>
  unblockProposals: Array<{
    id: string
    taskId: string
    action: string
    fromStatus: string
    toStatus: string
    reason: string
    effect: string
    reversal: string
    status: string
  }>
}

function DependenciesTab({
  projectId,
  tasks,
}: {
  projectId: string
  tasks: Array<TaskView>
}) {
  const router = useRouter()
  const [showCreate, setShowCreate] = useState(false)
  const [whatIsRequired, setWhatIsRequired] = useState('')
  const [ownerOrSource, setOwnerOrSource] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [alternativeWork, setAlternativeWork] = useState('')
  const [affectedTaskStatus, setAffectedTaskStatus] = useState<
    'blocked' | 'waiting'
  >('blocked')
  const [affectedTaskIds, setAffectedTaskIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dependenciesQuery = useQuery(
    trpc.dependencies.listProjectDependencies.queryOptions(projectId),
  )
  const dependencies = dependenciesQuery.data ?? []

  // Only executable Tasks can be affected by a Dependency (M05 §4.17).
  const selectableTasks = tasks.filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled',
  )

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: [['dependencies']] })
    await queryClient.invalidateQueries({
      queryKey: trpc.projects.getProject.queryKey(projectId),
    })
    await router.invalidate()
  }

  const toggleAffectedTask = (taskId: string) => {
    setAffectedTaskIds((current) =>
      current.includes(taskId)
        ? current.filter((id) => id !== taskId)
        : [...current, taskId],
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] hover:bg-[var(--color-accent-hover)]"
        >
          Record dependency
        </button>
      </div>

      {dependencies.length === 0 && !showCreate ? (
        <div className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            No dependencies recorded. Record what is blocking work here — it
            stays honest about what is required and what can still proceed.
          </p>
        </div>
      ) : null}

      {/* Record dependency form */}
      {showCreate ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!whatIsRequired.trim() || affectedTaskIds.length === 0) return
            setBusy(true)
            setError(null)
            try {
              await trpcClient.dependencies.createDependency.mutate({
                projectId,
                whatIsRequired: whatIsRequired.trim(),
                ownerOrSource: ownerOrSource.trim() || undefined,
                followUp: followUp.trim() || undefined,
                alternativeWork: alternativeWork.trim() || undefined,
                affectedTaskStatus,
                affectedTaskIds,
              })
              setWhatIsRequired('')
              setOwnerOrSource('')
              setFollowUp('')
              setAlternativeWork('')
              setAffectedTaskIds([])
              setShowCreate(false)
              await refresh()
            } catch (err) {
              setError(
                err instanceof Error ? err.message : 'Could not record the dependency.',
              )
            } finally {
              setBusy(false)
            }
          }}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
        >
          <div className="flex flex-col gap-3">
            <div>
              <label
                htmlFor="dependency-required"
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                What is required
              </label>
              <textarea
                id="dependency-required"
                value={whatIsRequired}
                onChange={(e) => setWhatIsRequired(e.target.value)}
                rows={2}
                autoFocus
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
            <div>
              <label
                htmlFor="dependency-owner"
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                Owner or source (optional)
              </label>
              <input
                id="dependency-owner"
                type="text"
                value={ownerOrSource}
                onChange={(e) => setOwnerOrSource(e.target.value)}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
            <div>
              <label
                htmlFor="dependency-followup"
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                Follow-up (optional)
              </label>
              <input
                id="dependency-followup"
                type="text"
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
            <div>
              <label
                htmlFor="dependency-alternative"
                className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]"
              >
                Alternative work (optional)
              </label>
              <textarea
                id="dependency-alternative"
                value={alternativeWork}
                onChange={(e) => setAlternativeWork(e.target.value)}
                rows={2}
                className="mt-1 block w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-[length:var(--text-sm)]"
              />
            </div>
            <div>
              <span className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
                Affected work status
              </span>
              <div className="mt-1 flex gap-4">
                {(['blocked', 'waiting'] as const).map((status) => (
                  <label key={status} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="dependency-affected-status"
                      checked={affectedTaskStatus === status}
                      onChange={() => setAffectedTaskStatus(status)}
                      className="h-4 w-4"
                    />
                    <span className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                      {STATUS_LABELS[status] ?? status}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <span className="text-[length:var(--text-sm)] font-medium text-[var(--color-text-muted)]">
                Affected tasks
              </span>
              {selectableTasks.length === 0 ? (
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  No executable tasks to affect yet. Create a task in the Work
                  tab first.
                </p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1" role="list">
                  {selectableTasks.map((task) => (
                    <li key={task.id}>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={affectedTaskIds.includes(task.id)}
                          onChange={() => toggleAffectedTask(task.id)}
                          className="h-4 w-4"
                        />
                        <span className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
                          {task.action}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-[length:var(--text-sm)] text-[var(--color-critical)]">
              {error}
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={busy || !whatIsRequired.trim() || affectedTaskIds.length === 0}
              className="min-h-[44px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 text-[length:var(--text-sm)] font-medium text-[var(--color-accent-contrast)] disabled:opacity-50"
            >
              Save dependency
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* Dependency list */}
      {dependencies.map((dependency) => (
        <DependencyCard
          key={dependency.id}
          dependency={dependency}
          onResolve={async (id) => {
            await trpcClient.dependencies.resolveDependency.mutate({
              dependencyId: id,
            })
            await refresh()
          }}
          onCancel={async (id) => {
            await trpcClient.dependencies.cancelDependency.mutate({
              dependencyId: id,
            })
            await refresh()
          }}
          onReopen={async (id) => {
            await trpcClient.dependencies.reopenDependency.mutate({
              dependencyId: id,
            })
            await refresh()
          }}
          onDecide={async (proposalId, accept) => {
            await trpcClient.dependencies.decideUnblockProposal.mutate({
              proposalId,
              accept,
            })
            await refresh()
          }}
        />
      ))}
    </div>
  )
}

function DependencyCard({
  dependency,
  onResolve,
  onCancel,
  onReopen,
  onDecide,
}: {
  dependency: DependencyView
  onResolve: (id: string) => Promise<void>
  onCancel: (id: string) => Promise<void>
  onReopen: (id: string) => Promise<void>
  onDecide: (proposalId: string, accept: boolean) => Promise<void>
}) {
  const openProposals = dependency.unblockProposals.filter(
    (p) => p.status === 'proposed',
  )
  const decidedProposals = dependency.unblockProposals.filter(
    (p) => p.status !== 'proposed',
  )

  return (
    <section
      aria-label="Dependency"
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[length:var(--text-sm)] font-medium leading-[var(--leading-reading)]">
          {dependency.whatIsRequired}
        </p>
        <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
          {STATUS_LABELS[dependency.status] ?? dependency.status}
        </span>
      </div>

      <dl className="mt-2 flex flex-col gap-2">
        {dependency.ownerOrSource ? (
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Owner or source
            </dt>
            <dd className="mt-0.5 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
              {dependency.ownerOrSource}
            </dd>
          </div>
        ) : null}
        {dependency.followUp ? (
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Follow-up
            </dt>
            <dd className="mt-0.5 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
              {dependency.followUp}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Affected work
          </dt>
          <dd className="mt-0.5">
            <ul className="flex flex-col gap-1" role="list">
              {dependency.affectedTasks.map((task) => (
                <li key={task.taskId} className="flex items-baseline justify-between gap-2">
                  <span className="text-[length:var(--text-xs)] text-[var(--color-text-secondary)]">
                    {task.action}
                  </span>
                  <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                    {STATUS_LABELS[task.status] ?? task.status}
                  </span>
                </li>
              ))}
            </ul>
          </dd>
        </div>
        {dependency.alternativeWork ? (
          <div>
            <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
              Alternative work
            </dt>
            <dd className="mt-0.5 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
              {dependency.alternativeWork}
            </dd>
          </div>
        ) : null}
      </dl>

      {/* Open Dependency: resolve or cancel */}
      {dependency.status === 'open' ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => onResolve(dependency.id)}
            className="min-h-[36px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--color-accent-contrast)]"
          >
            Mark resolved
          </button>
          <button
            type="button"
            onClick={() => onCancel(dependency.id)}
            className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Cancel dependency
          </button>
        </div>
      ) : null}

      {/* Cancelled Dependency: reopen preserves relationships */}
      {dependency.status === 'cancelled' ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => onReopen(dependency.id)}
            className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Reopen dependency
          </button>
        </div>
      ) : null}

      {/* Pending unblock proposals (PROJECT-10: decided explicitly) */}
      {openProposals.length > 0 ? (
        <div className="mt-3 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
          <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Unblock proposals awaiting your decision
          </p>
          <ul className="mt-2 flex flex-col gap-2" role="list">
            {openProposals.map((proposal) => (
              <li key={proposal.id} className="rounded-[var(--radius-control)] bg-[var(--color-canvas)] p-2">
                <p className="text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-secondary)]">
                  {proposal.reason}
                </p>
                <p className="mt-1 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                  {proposal.effect}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onDecide(proposal.id, true)}
                    className="min-h-[36px] rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--color-accent-contrast)]"
                  >
                    Accept unblock
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecide(proposal.id, false)}
                    className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-[length:var(--text-xs)] text-[var(--color-text-secondary)]"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Decided proposals stay as history */}
      {decidedProposals.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1" role="list">
          {decidedProposals.map((proposal) => (
            <li key={proposal.id} className="flex items-baseline justify-between gap-2">
              <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                {proposal.effect}
              </span>
              <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
                {STATUS_LABELS[proposal.status] ?? proposal.status}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function ActivityTab({
  activity,
}: {
  activity: Array<{
    id: string
    actorName: string
    actorEmail: string
    type: string
    description: string
    sourceSessionId: string | null
    createdAt: string
  }>
}) {
  if (activity.length === 0) {
    return (
      <p className="text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
        No activity yet. Activity appears here as you work on this project.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-2" role="list" aria-label="Project activity">
      {activity.map((entry) => (
        <li
          key={entry.id}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[length:var(--text-sm)] leading-[var(--leading-reading)]">
              {entry.description}
            </p>
            <time
              dateTime={entry.createdAt}
              className="shrink-0 text-[length:var(--text-xs)] text-[var(--color-text-muted)]"
            >
              {new Date(entry.createdAt).toLocaleString('en-GB', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          </div>
          <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">
            By {entry.actorName} · {entry.actorEmail} · {entry.type.replace(/_/g, ' ')}
          </span>
        </li>
      ))}
    </ul>
  )
}
