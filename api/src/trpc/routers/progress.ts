import { TRPCError } from '@trpc/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import { skillEvidence, skills } from '../../db/schema.ts'
import { currentMomentum } from '../progress-store.ts'
import { protectedProcedure, t } from '../procedures.ts'

const evidenceType = z.enum(['project', 'artifact', 'focus', 'decision', 'review', 'practice', 'feedback'])
const strength = z.enum(['observed', 'repeated', 'demonstrated'])

type EvidenceView = {
  readonly id: string
  readonly evidenceType: string
  readonly evidenceId: string
  readonly summary: string
  readonly strength: string
  readonly occurredAt: string
}

async function progressView(ownerId: string) {
  const [profile, artifactRows, projectRows, eventRows, skillRows] = await Promise.all([
    db.query.progressProfiles.findFirst({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
    }),
    db.query.artifacts.findMany({
      where: (row, { and: all, eq, inArray, isNull }) =>
        all(eq(row.ownerId, ownerId), inArray(row.status, ['complete', 'published']), isNull(row.deletedAt)),
      orderBy: (row, { desc }) => [desc(row.completionDate), desc(row.id)],
    }),
    db.query.projects.findMany({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), eq(row.status, 'completed'), isNull(row.deletedAt)),
      orderBy: (row, { desc }) => [desc(row.completedAt), desc(row.id)],
    }),
    db.query.progressEvents.findMany({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), isNull(row.deletedAt)),
      orderBy: (row, { desc }) => [desc(row.occurredAt), desc(row.id)],
      limit: 50,
    }),
    db.query.skills.findMany({
      where: (row, { and: all, eq, isNull }) => all(eq(row.ownerId, ownerId), eq(row.status, 'active'), isNull(row.deletedAt)),
      orderBy: (row, { asc }) => [asc(row.name), asc(row.id)],
    }),
  ])
  const projectNames = new Map(projectRows.map((project) => [project.id, project.name]))
  const evidenceBySkill = await Promise.all(skillRows.map(async (skill) => ({
    skill,
    evidence: await db.query.skillEvidence.findMany({
      where: (row, { and: all, eq }) => all(eq(row.ownerId, ownerId), eq(row.skillId, skill.id)),
      orderBy: (row, { desc }) => [desc(row.occurredAt), desc(row.id)],
    }),
  })))
  const momentum = currentMomentum(profile?.momentum ?? 50, profile?.lastMeaningfulAt ?? null)
  return {
    profile: {
      xp: profile?.xp ?? 0,
      momentum,
      level: Math.floor((profile?.xp ?? 0) / 100) + 1,
      lastMeaningfulAt: profile?.lastMeaningfulAt?.toISOString() ?? null,
    },
    artifacts: artifactRows.map((artifact) => ({
      id: artifact.id,
      title: artifact.title,
      type: artifact.type,
      projectId: artifact.projectId,
      projectName: projectNames.get(artifact.projectId) ?? 'Completed Project',
      completionDate: artifact.completionDate.toISOString(),
      version: artifact.version,
      link: artifact.link,
      file: artifact.file,
      lessons: artifact.lessons,
      status: artifact.status,
    })),
    completedProjects: projectRows.map((project) => ({
      id: project.id,
      name: project.name,
      result: project.completionResult,
      completedAt: project.completedAt?.toISOString() ?? project.updatedAt.toISOString(),
      artifactId: artifactRows.find((artifact) => artifact.projectId === project.id)?.id ?? null,
    })),
    events: eventRows.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      sourceType: event.sourceType,
      sourceId: event.sourceId,
      explanation: event.explanation,
      xp: event.xp,
      momentumChange: event.momentumChange,
      occurredAt: event.occurredAt.toISOString(),
    })),
    skills: evidenceBySkill.map(({ skill, evidence }) => ({
      id: skill.id,
      revision: skill.revision,
      name: skill.name,
      description: skill.description,
      evidenceSummary: skill.evidenceSummary,
      evidence: evidence.map((item): EvidenceView => ({
        id: item.id,
        evidenceType: item.evidenceType,
        evidenceId: item.evidenceId,
        summary: item.summary,
        strength: item.strength,
        occurredAt: item.occurredAt.toISOString(),
      })),
    })),
  }
}

export const progressRouter = t.router({
  getProgress: protectedProcedure.query(({ ctx }) => progressView(ctx.auth.user.id)),

  saveSkillEvidence: protectedProcedure
    .input(z.object({
      skillId: z.string().optional(),
      skillName: z.string().min(1),
      description: z.string().optional(),
      evidenceType,
      evidenceId: z.string().min(1),
      summary: z.string().min(1),
      strength,
      expectedSkillRevision: z.number().int().nonnegative().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const now = new Date()
      const skillId = input.skillId
      const result = await db.transaction(async (tx) => {
        const existing = skillId
          ? await tx.query.skills.findFirst({ where: (row, { and, eq, isNull }) => and(eq(row.id, skillId), eq(row.ownerId, ctx.auth.user.id), isNull(row.deletedAt)) })
          : await tx.query.skills.findFirst({ where: (row, { and, eq, isNull }) => and(eq(row.ownerId, ctx.auth.user.id), eq(row.name, input.skillName.trim()), isNull(row.deletedAt)) })
        if (skillId && !existing) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'That Skill is unavailable. Reload before adding evidence.' })
        }
        if (existing && input.expectedSkillRevision !== undefined && existing.revision !== input.expectedSkillRevision) {
          throw new TRPCError({ code: 'CONFLICT', message: 'This Skill changed. Reload before adding evidence.' })
        }
        const skill = existing
          ? (await tx.update(skills).set({ description: input.description?.trim() || existing.description, revision: existing.revision + 1, updatedAt: now }).where(and(eq(skills.id, existing.id), eq(skills.revision, existing.revision))).returning({ id: skills.id }))[0]
          : (await tx.insert(skills).values({ ownerId: ctx.auth.user.id, name: input.skillName.trim(), description: input.description?.trim() || null, updatedAt: now }).returning({ id: skills.id }))[0]
        if (!skill) throw new TRPCError({ code: 'CONFLICT', message: 'This Skill changed. Reload before adding evidence.' })
        await tx.insert(skillEvidence).values({ ownerId: ctx.auth.user.id, skillId: skill.id, evidenceType: input.evidenceType, evidenceId: input.evidenceId.trim(), summary: input.summary.trim(), strength: input.strength, occurredAt: now }).onConflictDoNothing()
        return skill.id
      })
      return { ok: true, skillId: result, progress: await progressView(ctx.auth.user.id) }
    }),
})
