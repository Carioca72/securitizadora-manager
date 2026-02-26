import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { monitoramentoJobs } from '../../db/schema';
import { runMonitorJob } from '../../services/monitor';
import { desc, eq } from 'drizzle-orm';

export const monitorRouter = router({
  triggerJob: publicProcedure
    .mutation(async () => {
      // Run in background (don't await)
      runMonitorJob('MANUAL').catch(err => console.error('Manual job failed', err));
      return { message: 'Job iniciado em segundo plano' };
    }),

  getStatus: publicProcedure
    .query(async () => {
      const lastJob = await db.select()
        .from(monitoramentoJobs)
        .orderBy(desc(monitoramentoJobs.iniciadoEm))
        .limit(1)
        .get();
      
      return lastJob;
    }),
});
