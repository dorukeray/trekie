import { TRPCError } from '@trpc/server'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/client.ts'
import {
  checkoutSessions,
  commercialEntitlements,
} from '../../db/schema.ts'
import {
  calculateTrialEnd,
  commercialAccess,
  daysRemaining,
  TRIAL_DAYS,
} from '../../domain/commercial.ts'
import { protectedProcedure, t } from '../procedures.ts'

const PLAN_PRICES = {
  monthly: { amountCents: 1800, label: '$18 per month' },
  annual: { amountCents: 18000, label: '$180 per year' },
} as const

const checkoutOutcome = z.enum(['success', 'failure', 'cancelled'])
const planInterval = z.enum(['monthly', 'annual'])
const returnPath = z
  .string()
  .max(240)
  .refine((value) => value.startsWith('/') && !value.startsWith('//'), 'Use an internal return path.')

function now(): Date {
  return new Date()
}

function plusPeriod(from: Date, interval: 'monthly' | 'annual'): Date {
  const result = new Date(from)
  result.setUTCMonth(result.getUTCMonth() + (interval === 'monthly' ? 1 : 12))
  return result
}

async function findEntitlement(ownerId: string) {
  return db.query.commercialEntitlements.findFirst({
    where: (row, { eq: equals }) => equals(row.ownerId, ownerId),
  })
}

/** Trial creation is idempotent and owner-scoped. */
export async function ensureEntitlement(ownerId: string, at = now()) {
  const existing = await findEntitlement(ownerId)
  if (existing) return existing

  const trialEndsAt = calculateTrialEnd(at)
  try {
    const [created] = await db
      .insert(commercialEntitlements)
      .values({
        ownerId,
        eligible: 1,
        status: 'trial_active',
        trialStartedAt: at,
        trialEndsAt,
      })
      .returning()
    if (created) return created
  } catch {
    // A concurrent first request may have won the unique owner insert.
  }

  const concurrent = await findEntitlement(ownerId)
  if (!concurrent) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Trial access could not be initialized. Please retry.',
    })
  }
  return concurrent
}

async function refreshEntitlement(ownerId: string, at = now()) {
  const entitlement = await ensureEntitlement(ownerId, at)
  const subscriptionPeriodEnded =
    entitlement.currentPeriodEndsAt !== null && entitlement.currentPeriodEndsAt <= at
  const trialEnded = entitlement.trialEndsAt !== null && entitlement.trialEndsAt <= at
  const shouldExpire =
    (entitlement.status === 'trial_active' && trialEnded) ||
    (entitlement.status === 'subscription_cancelled' && subscriptionPeriodEnded)

  if (!shouldExpire) return entitlement
  const [updated] = await db
    .update(commercialEntitlements)
    .set({ status: 'trial_expired', revision: entitlement.revision + 1, updatedAt: at })
    .where(
      and(
        eq(commercialEntitlements.id, entitlement.id),
        eq(commercialEntitlements.revision, entitlement.revision),
      ),
    )
    .returning()
  return updated ?? (await ensureEntitlement(ownerId, at))
}

function view(entitlement: Awaited<ReturnType<typeof refreshEntitlement>>, at = now()) {
  const subscriptionActive =
    (entitlement.status === 'subscription_active' || entitlement.status === 'subscription_cancelled') &&
    entitlement.currentPeriodEndsAt !== null &&
    entitlement.currentPeriodEndsAt > at
  const access = commercialAccess({
    eligible: entitlement.eligible === 1,
    trialEndsAt: entitlement.trialEndsAt,
    now: at,
    subscriptionActive,
  })
  const trialDaysRemaining =
    entitlement.trialStartedAt && entitlement.trialEndsAt
      ? daysRemaining(entitlement.trialStartedAt, entitlement.trialEndsAt, at)
      : 0

  return {
    id: entitlement.id,
    revision: entitlement.revision,
    eligible: entitlement.eligible === 1,
    state: entitlement.status,
    access,
    trialStartedAt: entitlement.trialStartedAt?.toISOString() ?? null,
    trialEndsAt: entitlement.trialEndsAt?.toISOString() ?? null,
    trialDaysRemaining,
    planInterval: entitlement.planInterval,
    amountCents: entitlement.amountCents,
    currency: entitlement.currency,
    currentPeriodEndsAt: entitlement.currentPeriodEndsAt?.toISOString() ?? null,
    cancelAtPeriodEnd: entitlement.cancelAtPeriodEnd === 1,
    cancelledAt: entitlement.cancelledAt?.toISOString() ?? null,
    renewalAmount:
      entitlement.amountCents === null ? null : `$${(entitlement.amountCents / 100).toFixed(0)}`,
    renewalInterval: entitlement.planInterval,
    renewalDate: subscriptionActive ? entitlement.currentPeriodEndsAt?.toISOString() ?? null : null,
    testMode: true,
    providerMessage: 'Test checkout only: no payment provider is connected and no charge is made.',
  }
}

async function ownedCheckout(ownerId: string, checkoutId: string) {
  const checkout = await db.query.checkoutSessions.findFirst({
    where: (row, { and: all, eq: equals }) =>
      all(equals(row.id, checkoutId), equals(row.ownerId, ownerId)),
  })
  if (!checkout) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'That checkout session is not available.' })
  }
  return checkout
}

export const commercialRouter = t.router({
  getEntitlement: protectedProcedure.query(async ({ ctx }) => {
    return view(await refreshEntitlement(ctx.auth.user.id))
  }),

  startCheckout: protectedProcedure
    .input(
      z.object({
        planInterval,
        idempotencyKey: z.string().trim().min(12).max(120),
        returnTo: returnPath.default('/today'),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const at = now()
      const entitlement = await refreshEntitlement(ctx.auth.user.id, at)
      if (
        (entitlement.status === 'subscription_active' || entitlement.status === 'subscription_cancelled') &&
        entitlement.currentPeriodEndsAt !== null &&
        entitlement.currentPeriodEndsAt > at
      ) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Your test subscription is already active.' })
      }

      const existing = await db.query.checkoutSessions.findFirst({
        where: (row, { and: all, eq: equals }) =>
          all(equals(row.ownerId, ctx.auth.user.id), equals(row.idempotencyKey, input.idempotencyKey)),
      })
      if (existing) return existing

      const [created] = await db
        .insert(checkoutSessions)
        .values({
          ownerId: ctx.auth.user.id,
          entitlementId: entitlement.id,
          planInterval: input.planInterval,
          amountCents: PLAN_PRICES[input.planInterval].amountCents,
          idempotencyKey: input.idempotencyKey,
          returnTo: input.returnTo,
        })
        .returning()
      if (!created) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Checkout could not start. Please retry.' })
      return created
    }),

  finishCheckout: protectedProcedure
    .input(z.object({ checkoutId: z.string().uuid(), outcome: checkoutOutcome }))
    .mutation(async ({ ctx, input }) => {
      const checkout = await ownedCheckout(ctx.auth.user.id, input.checkoutId)
      if (checkout.status === 'succeeded') {
        return { checkout, entitlement: view(await refreshEntitlement(ctx.auth.user.id)), duplicate: true }
      }
      if (checkout.status !== 'created') {
        return { checkout, entitlement: view(await refreshEntitlement(ctx.auth.user.id)), duplicate: false }
      }

      const at = now()
      if (input.outcome !== 'success') {
        const [updated] = await db
          .update(checkoutSessions)
          .set({
            status: input.outcome === 'failure' ? 'failed' : 'cancelled',
            failureMessage: input.outcome === 'failure' ? 'The test payment was declined. Your data and trial state were preserved.' : null,
            completedAt: at,
          })
          .where(and(eq(checkoutSessions.id, checkout.id), eq(checkoutSessions.ownerId, ctx.auth.user.id)))
          .returning()
        return { checkout: updated ?? checkout, entitlement: view(await refreshEntitlement(ctx.auth.user.id, at)), duplicate: false }
      }

      const receiptNumber = `TRK-TEST-${checkout.id.slice(0, 8).toUpperCase()}`
      const entitlement = await db.transaction(async (tx) => {
        const current = await tx.query.commercialEntitlements.findFirst({
          where: (row, { eq: equals }) => equals(row.id, checkout.entitlementId),
        })
        if (!current) throw new TRPCError({ code: 'NOT_FOUND', message: 'The subscription record is unavailable.' })
        if (
          (current.status === 'subscription_active' || current.status === 'subscription_cancelled') &&
          current.currentPeriodEndsAt !== null &&
          current.currentPeriodEndsAt > at
        ) {
          return current
        }
        const [updated] = await tx
          .update(commercialEntitlements)
          .set({
            status: 'subscription_active',
            planInterval: checkout.planInterval,
            amountCents: checkout.amountCents,
            subscriptionStartedAt: current.subscriptionStartedAt ?? at,
            currentPeriodEndsAt: plusPeriod(at, checkout.planInterval),
            cancelAtPeriodEnd: 0,
            cancelledAt: null,
            revision: current.revision + 1,
            updatedAt: at,
          })
          .where(and(eq(commercialEntitlements.id, current.id), eq(commercialEntitlements.revision, current.revision)))
          .returning()
        return updated ?? current
      })
      const [updatedCheckout] = await db
        .update(checkoutSessions)
        .set({ status: 'succeeded', receiptNumber, completedAt: at })
        .where(and(eq(checkoutSessions.id, checkout.id), eq(checkoutSessions.ownerId, ctx.auth.user.id)))
        .returning()
      return { checkout: updatedCheckout ?? checkout, entitlement: view(entitlement, at), duplicate: false }
    }),

  cancelCheckout: protectedProcedure
    .input(z.object({ checkoutId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const checkout = await ownedCheckout(ctx.auth.user.id, input.checkoutId)
      if (checkout.status === 'created') {
        const [updated] = await db
          .update(checkoutSessions)
          .set({ status: 'cancelled', completedAt: now() })
          .where(eq(checkoutSessions.id, checkout.id))
          .returning()
        return updated ?? checkout
      }
      return checkout
    }),

  listReceipts: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db.query.checkoutSessions.findMany({
      where: (row, { and: all, eq: equals }) =>
        all(equals(row.ownerId, ctx.auth.user.id), equals(row.status, 'succeeded')),
      orderBy: (row) => [asc(row.completedAt)],
    })
    return rows.map((row) => ({
      id: row.id,
      receiptNumber: row.receiptNumber,
      planInterval: row.planInterval,
      amountCents: row.amountCents,
      currency: row.currency,
      completedAt: row.completedAt?.toISOString() ?? null,
      testMode: true,
    }))
  }),

  cancelSubscription: protectedProcedure
    .input(z.object({ expectedRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const at = now()
      const entitlement = await refreshEntitlement(ctx.auth.user.id, at)
      if (entitlement.status === 'subscription_cancelled') return view(entitlement, at)
      if (entitlement.status !== 'subscription_active' || !entitlement.currentPeriodEndsAt || entitlement.currentPeriodEndsAt <= at) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'There is no active test subscription to cancel.' })
      }
      if (entitlement.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Subscription settings changed. Reload before cancelling.' })
      }
      const [updated] = await db
        .update(commercialEntitlements)
        .set({ status: 'subscription_cancelled', cancelAtPeriodEnd: 1, cancelledAt: at, revision: entitlement.revision + 1, updatedAt: at })
        .where(and(eq(commercialEntitlements.id, entitlement.id), eq(commercialEntitlements.revision, input.expectedRevision)))
        .returning()
      if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'Subscription settings changed. Reload before cancelling.' })
      return view(updated, at)
    }),

  restoreSubscription: protectedProcedure
    .input(z.object({ expectedRevision: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const at = now()
      const entitlement = await refreshEntitlement(ctx.auth.user.id, at)
      if (entitlement.status !== 'subscription_cancelled' || !entitlement.currentPeriodEndsAt || entitlement.currentPeriodEndsAt <= at) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'There is no cancellable subscription to restore.' })
      }
      if (entitlement.revision !== input.expectedRevision) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Subscription settings changed. Reload before restoring.' })
      }
      const [updated] = await db
        .update(commercialEntitlements)
        .set({ status: 'subscription_active', cancelAtPeriodEnd: 0, cancelledAt: null, revision: entitlement.revision + 1, updatedAt: at })
        .where(and(eq(commercialEntitlements.id, entitlement.id), eq(commercialEntitlements.revision, input.expectedRevision)))
        .returning()
      if (!updated) throw new TRPCError({ code: 'CONFLICT', message: 'Subscription settings changed. Reload before restoring.' })
      return view(updated, at)
    }),

  /** Deliberately available only to the local E2E process; never a product control. */
  testExpireTrial: protectedProcedure.mutation(async ({ ctx }) => {
    if (process.env.TREKIE_TEST_MODE !== 'true') {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'That test operation is not available.' })
    }
    const entitlement = await refreshEntitlement(ctx.auth.user.id)
    const at = new Date(0)
    const [updated] = await db
      .update(commercialEntitlements)
      .set({ status: 'trial_expired', trialEndsAt: at, revision: entitlement.revision + 1, updatedAt: now() })
      .where(and(eq(commercialEntitlements.id, entitlement.id), eq(commercialEntitlements.revision, entitlement.revision)))
      .returning()
    return view(updated ?? entitlement)
  }),

  exportCommercialData: protectedProcedure.query(async ({ ctx }) => {
    const entitlement = await refreshEntitlement(ctx.auth.user.id)
    const receipts = await db.query.checkoutSessions.findMany({
      where: (row, { and: all, eq: equals }) => all(equals(row.ownerId, ctx.auth.user.id)),
      orderBy: (row) => [asc(row.createdAt)],
    })
    return {
      format: 'trekie-json-v1',
      exportedAt: now().toISOString(),
      includedObjectTypes: ['commercial entitlement', 'checkout attempt', 'receipt'],
      commercial: view(entitlement),
      checkoutAttempts: receipts.map((row) => ({
        id: row.id,
        planInterval: row.planInterval,
        amountCents: row.amountCents,
        currency: row.currency,
        status: row.status,
        returnTo: row.returnTo,
        receiptNumber: row.receiptNumber,
        createdAt: row.createdAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null,
        failureMessage: row.failureMessage,
      })),
    }
  }),
})

export { PLAN_PRICES, TRIAL_DAYS }
