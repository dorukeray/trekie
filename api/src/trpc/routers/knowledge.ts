import { TRPCError } from '@trpc/server'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  contextSuggestionDismissals,
  notes,
  projects,
  questions,
  sourceRecords,
  topics,
} from '../../db/schema.ts'
import type { NoteContentBlockMetadata } from '../../db/schema.ts'
import {
  buildTopicBundle,
  contextualNoteSuggestions,
  searchKnowledge,
} from '../../domain/knowledge.ts'
import type {
  DismissalFeedback,
  KnowledgeItem,
  KnowledgeMatch,
  TopicBundle,
} from '../../domain/knowledge.ts'
import { protectedProcedure, t } from '../procedures.ts'

export type TopicView = {
  id: string
  name: string
  summary: string | null
  status: string
  createdAt: string
}

export type SearchView = {
  query: string
  exactMatches: readonly KnowledgeMatch[]
  semanticMatches: readonly KnowledgeMatch[]
}

function noteBlocks(row: typeof notes.$inferSelect): Array<NoteContentBlockMetadata> {
  if (row.contentBlocks.length > 0) return row.contentBlocks
  return [
    {
      id: 'legacy',
      text: row.content,
      integrity: row.sourceIntegrity,
      sourceRecordId: null,
    },
  ]
}

function integrityLabels(row: typeof notes.$inferSelect): readonly string[] {
  const labels = new Set<string>()
  for (const block of noteBlocks(row)) {
    if (block.integrity) labels.add(block.integrity)
  }
  return [...labels]
}

function toTopicView(row: typeof topics.$inferSelect): TopicView {
  return {
    id: row.id,
    name: row.name,
    summary: row.summary,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  }
}

async function loadOwnedProject(projectId: string, ownerId: string) {
  const project = await db.query.projects.findFirst({
    where: (row, { eq, and: all, isNull: none }) =>
      all(eq(row.id, projectId), eq(row.ownerId, ownerId), none(row.deletedAt)),
  })
  if (!project) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'That Project could not be found.',
    })
  }
  return project
}

async function currentNextAction(projectId: string) {
  const row = await db.query.nextActions.findFirst({
    where: (nextAction, { eq }) => eq(nextAction.projectId, projectId),
    orderBy: (nextAction, { desc }) => [desc(nextAction.createdAt), desc(nextAction.id)],
  })
  return row?.action ?? null
}

async function noteItems(ownerId: string): Promise<readonly KnowledgeItem[]> {
  const rows = await db
    .select()
    .from(notes)
    .where(and(eq(notes.ownerId, ownerId), isNull(notes.deletedAt)))
    .orderBy(desc(notes.createdAt), desc(notes.id))
  const records = await db
    .select()
    .from(sourceRecords)
    .where(and(eq(sourceRecords.ownerId, ownerId), isNull(sourceRecords.deletedAt)))

  return rows.map((note) => ({
    id: note.id,
    type: 'note',
    title: note.title ?? note.content.slice(0, 80),
    body: noteBlocks(note).map((block) => block.text).join('\n\n'),
    integrityLabels: integrityLabels(note),
    status: note.status,
    sourceReferences: records
      .filter((record) => record.noteId === note.id)
      .map((record) => record.reference),
  }))
}

async function projectItems(ownerId: string): Promise<readonly KnowledgeItem[]> {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.createdAt), desc(projects.id))
  return rows.map((project) => ({
    id: project.id,
    type: 'project',
    title: project.name,
    body: [
      project.purpose,
      project.desiredResult,
      project.definitionOfDone,
      project.statusReason ?? '',
    ].join(' '),
  }))
}

async function questionItems(ownerId: string): Promise<readonly KnowledgeItem[]> {
  const rows = await db
    .select()
    .from(questions)
    .where(and(eq(questions.ownerId, ownerId), isNull(questions.deletedAt)))
    .orderBy(desc(questions.createdAt), desc(questions.id))
  return rows.map((question) => ({
    id: question.id,
    type: 'question',
    title: question.text,
    body: question.whyItMatters,
    status: question.status,
  }))
}

async function topicItems(ownerId: string): Promise<readonly KnowledgeItem[]> {
  const rows = await db
    .select()
    .from(topics)
    .where(and(eq(topics.ownerId, ownerId), isNull(topics.deletedAt)))
    .orderBy(desc(topics.createdAt), desc(topics.id))
  return rows.map((topic) => ({
    id: topic.id,
    type: 'topic',
    title: topic.name,
    body: topic.summary ?? '',
    status: topic.status,
  }))
}

async function allItems(ownerId: string): Promise<{
  notes: readonly KnowledgeItem[]
  projects: readonly KnowledgeItem[]
  questions: readonly KnowledgeItem[]
  topics: readonly KnowledgeItem[]
}> {
  const [noteRows, projectRows, questionRows, topicRows] = await Promise.all([
    noteItems(ownerId),
    projectItems(ownerId),
    questionItems(ownerId),
    topicItems(ownerId),
  ])
  return { notes: noteRows, projects: projectRows, questions: questionRows, topics: topicRows }
}

async function projectDismissals(
  ownerId: string,
  projectId: string,
): Promise<readonly DismissalFeedback[]> {
  const rows = await db
    .select()
    .from(contextSuggestionDismissals)
    .where(
      and(
        eq(contextSuggestionDismissals.ownerId, ownerId),
        eq(contextSuggestionDismissals.projectId, projectId),
      ),
    )
  return rows.map((row) => ({ itemId: row.noteId, terms: row.contextTerms }))
}

function claimsForTopic(
  bundle: TopicBundle,
  ownerId: string,
): Promise<TopicBundle> {
  return db
    .select()
    .from(notes)
    .where(and(eq(notes.ownerId, ownerId), isNull(notes.deletedAt)))
    .then((rows) => {
      const noteIds = new Set(bundle.importantNotes.map((match) => match.itemId))
      const claims = rows
        .filter((note) => noteIds.has(note.id))
        .flatMap((note) =>
          noteBlocks(note)
            .filter((block) => block.integrity === 'user_claim')
            .map((block) => ({
              noteId: note.id,
              noteTitle: note.title ?? note.content.slice(0, 80),
              text: block.text,
            })),
        )
      return { ...bundle, claims }
    })
}

export const knowledgeRouter = t.router({
  createTopic: protectedProcedure
    .input(z.object({ name: z.string(), summary: z.string().optional() }))
    .mutation(async ({ ctx, input }): Promise<{ ok: true; topicId: string }> => {
      const name = input.name.trim()
      if (name.length === 0) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Name the Topic.' })
      }
      const [created] = await db
        .insert(topics)
        .values({
          ownerId: ctx.auth.user.id,
          name,
          summary: input.summary?.trim() || null,
        })
        .returning({ id: topics.id })
      return { ok: true, topicId: created.id }
    }),

  listTopics: protectedProcedure.query(async ({ ctx }): Promise<readonly TopicView[]> => {
    const rows = await db
      .select()
      .from(topics)
      .where(and(eq(topics.ownerId, ctx.auth.user.id), isNull(topics.deletedAt)))
      .orderBy(desc(topics.createdAt), desc(topics.id))
    return rows.map(toTopicView)
  }),

  getTopic: protectedProcedure
    .input(z.string())
    .query(async ({ ctx, input }): Promise<TopicBundle> => {
      const topic = await db.query.topics.findFirst({
        where: (row, { eq, and: all, isNull: none }) =>
          all(eq(row.id, input), eq(row.ownerId, ctx.auth.user.id), none(row.deletedAt)),
      })
      if (!topic) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Topic could not be found.' })
      }
      const items = await allItems(ctx.auth.user.id)
      const bundle = buildTopicBundle(
        { id: topic.id, name: topic.name, summary: topic.summary },
        items,
      )
      return claimsForTopic(bundle, ctx.auth.user.id)
    }),

  search: protectedProcedure
    .input(z.object({ query: z.string() }))
    .query(async ({ ctx, input }): Promise<SearchView> => {
      const items = await allItems(ctx.auth.user.id)
      return searchKnowledge(input.query, [
        ...items.notes,
        ...items.questions,
        ...items.projects,
        ...items.topics,
      ])
    }),

  listProjectContextSuggestions: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        intendedOutput: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input }): Promise<readonly KnowledgeMatch[]> => {
      const project = await loadOwnedProject(input.projectId, ctx.auth.user.id)
      const notes = await noteItems(ctx.auth.user.id)
      return contextualNoteSuggestions(
        {
          projectName: project.name,
          projectPurpose: project.purpose,
          nextAction: await currentNextAction(project.id),
          intendedOutput: input.intendedOutput,
        },
        notes,
        await projectDismissals(ctx.auth.user.id, project.id),
      )
    }),

  dismissContextSuggestion: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        noteId: z.string(),
        matchedTerms: z.array(z.string()),
        reason: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }): Promise<{ ok: true }> => {
      await loadOwnedProject(input.projectId, ctx.auth.user.id)
      const note = await db.query.notes.findFirst({
        where: (row, { eq, and: all, isNull: none }) =>
          all(eq(row.id, input.noteId), eq(row.ownerId, ctx.auth.user.id), none(row.deletedAt)),
      })
      if (!note) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Note could not be found.' })
      }
      await db.insert(contextSuggestionDismissals).values({
        ownerId: ctx.auth.user.id,
        projectId: input.projectId,
        noteId: note.id,
        contextTerms: input.matchedTerms,
        reason: input.reason?.trim() || null,
      })
      return { ok: true }
    }),
})
