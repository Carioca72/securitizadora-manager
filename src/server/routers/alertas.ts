import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { alertasFraude } from '../../db/schema';
import { eq, desc, sql } from 'drizzle-orm';

export const alertasRouter = router({
  list: publicProcedure.query(async () => {
    return await db.select().from(alertasFraude).orderBy(desc(alertasFraude.createdAt)).limit(50);
  }),

  markResolved: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await db.update(alertasFraude).set({ resolvido: true }).where(eq(alertasFraude.id, input.id));
      return { success: true };
    }),

  getStats: publicProcedure.query(async () => {
    const active = await db.select({ count: sql<number>`count(*)` }).from(alertasFraude).where(eq(alertasFraude.resolvido, false)).get();
    return { active: active?.count || 0 };
  }),
});
