import { and, eq } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { progressEvents, progressProfiles } from '../db/schema.ts'
import {
  applyMomentumEvent,
  decayMomentum,
  explainableXpFor,
  type ProgressEventType,
} from '../domain/progress.ts'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type ProgressEventInput = {
  readonly ownerId: string
  readonly eventType: ProgressEventType
  readonly sourceType: string
  readonly sourceId: string
  readonly occurredAt?: Date
}

function inactiveDays(lastMeaningfulAt: Date | null, now: Date): number {
  if (!lastMeaningfulAt) return 0
  return Math.floor((now.getTime() - lastMeaningfulAt.getTime()) / 86_400_000)
}

export async function recordProgressEvent(
  tx: Transaction,
  input: ProgressEventInput,
): Promise<void> {
  const now = input.occurredAt ?? new Date()
  const xpRule = explainableXpFor(input.eventType)
  if (!xpRule) return

  const profile = await tx.query.progressProfiles.findFirst({
    where: (row, { and: all, eq, isNull }) =>
      all(eq(row.ownerId, input.ownerId), isNull(row.deletedAt)),
  })
  const before = decayMomentum(profile?.momentum ?? 50, inactiveDays(profile?.lastMeaningfulAt ?? null, now))
  const momentum = applyMomentumEvent(before, input.eventType)
  const idempotencyKey = `${input.eventType}:${input.sourceType}:${input.sourceId}`
  const [created] = await tx
    .insert(progressEvents)
    .values({
      ownerId: input.ownerId,
      eventType: input.eventType,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      idempotencyKey,
      explanation: xpRule.explanation,
      xp: xpRule.xp,
      momentumBefore: before,
      momentumAfter: momentum.momentum,
      momentumChange: momentum.change,
      occurredAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({
      target: [progressEvents.ownerId, progressEvents.idempotencyKey],
    })
    .returning({ id: progressEvents.id })

  if (!created) return

  if (profile) {
    await tx
      .update(progressProfiles)
      .set({
        xp: profile.xp + xpRule.xp,
        momentum: momentum.momentum,
        lastMeaningfulAt: now,
        revision: profile.revision + 1,
        updatedAt: now,
      })
      .where(
        and(
          eq(progressProfiles.id, profile.id),
          eq(progressProfiles.revision, profile.revision),
        ),
      )
  } else {
    await tx.insert(progressProfiles).values({
      ownerId: input.ownerId,
      xp: xpRule.xp,
      momentum: momentum.momentum,
      lastMeaningfulAt: now,
      updatedAt: now,
    })
  }
}

export function currentMomentum(
  momentum: number,
  lastMeaningfulAt: Date | null,
  now = new Date(),
): number {
  return decayMomentum(momentum, inactiveDays(lastMeaningfulAt, now))
}
