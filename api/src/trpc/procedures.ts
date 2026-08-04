import { initTRPC, TRPCError } from '@trpc/server'
import type { TRPCContext } from './context.ts'

export const t = initTRPC.context<TRPCContext>().create()

export const publicProcedure = t.procedure

/**
 * Every read or write of user content goes through this middleware so that
 * ownership always comes from the session, never from client-supplied data.
 */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.auth) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Not signed in.' })
  }
  return next({ ctx: { ...ctx, auth: ctx.auth } })
})
