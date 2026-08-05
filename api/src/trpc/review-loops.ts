import { db } from '../db/client.ts'

export type DailyReviewSource = {
  readonly id: string
  readonly projectId: string | null
  readonly projectName: string | null
  readonly kind: string
  readonly title: string
  readonly detail: string
  readonly sourceId: string
  readonly disposition: 'resolve' | 'carry_forward' | null
  readonly resolution: string | null
}

type SessionCloseCandidate = {
  readonly session: { readonly id: string; readonly projectId: string }
  readonly close: { readonly remainingIssue: string | null } | null
}

type QuestionCandidate = {
  readonly id: string
  readonly projectId: string
  readonly text: string
}

type PersistedLoop = {
  readonly id: string
  readonly sourceId: string
  readonly projectId: string | null
  readonly kind: string
  readonly title: string
  readonly detail: string
  readonly disposition: 'resolve' | 'carry_forward' | null
  readonly resolution: string | null
}

export async function buildDailyReviewOpenLoops(input: {
  readonly projectNames: ReadonlyMap<string, string>
  readonly reviewId: string | null
  readonly sessionCloses: readonly SessionCloseCandidate[]
  readonly questions: readonly QuestionCandidate[]
}): Promise<DailyReviewSource[]> {
  const sessionLoops: DailyReviewSource[] = input.sessionCloses.flatMap(
    ({ session, close }) => {
      if (!close?.remainingIssue?.trim()) return []
      const sourceId = `session:${session.id}`
      return [{
        id: sourceId,
        sourceId,
        projectId: session.projectId,
        projectName: input.projectNames.get(session.projectId) ?? null,
        kind: 'session_issue',
        title: 'Unresolved session issue',
        detail: close.remainingIssue,
        disposition: null,
        resolution: null,
      }]
    },
  )
  const questionLoops: DailyReviewSource[] = input.questions.map((question) => {
    const sourceId = `question:${question.id}`
    return {
      id: sourceId,
      sourceId,
      projectId: question.projectId,
      projectName: input.projectNames.get(question.projectId) ?? null,
      kind: 'project_question',
      title: 'Open Project question',
      detail: question.text,
      disposition: null,
      resolution: null,
    }
  })

  const reviewId = input.reviewId
  const persistedLoops: readonly PersistedLoop[] = reviewId
    ? await db.query.dailyReviewOpenLoops.findMany({
        where: (row, { eq }) => eq(row.reviewId, reviewId),
        orderBy: (row, { desc }) => [desc(row.createdAt), desc(row.id)],
      })
    : []
  const persistedBySource = new Map(
    persistedLoops.map((loop) => [loop.sourceId, loop]),
  )
  const currentLoops = [...sessionLoops, ...questionLoops]
  const openLoops = currentLoops.map((loop) => {
    const saved = persistedBySource.get(loop.sourceId)
    return {
      ...loop,
      id: saved?.id ?? loop.id,
      disposition: saved?.disposition ?? null,
      resolution: saved?.resolution ?? null,
    }
  })
  const currentSourceIds = new Set(currentLoops.map((loop) => loop.sourceId))
  for (const saved of persistedLoops) {
    if (currentSourceIds.has(saved.sourceId)) continue
    openLoops.push({
      id: saved.id,
      sourceId: saved.sourceId,
      projectId: saved.projectId,
      projectName: saved.projectId ? input.projectNames.get(saved.projectId) ?? null : null,
      kind: saved.kind,
      title: saved.title,
      detail: saved.detail,
      disposition: saved.disposition,
      resolution: saved.resolution,
    })
  }
  return openLoops
}
