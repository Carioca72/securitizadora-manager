import { z } from 'zod';
import { router, publicProcedure } from '../trpc';
import { ConsultationOrchestrator, OrchestrationMode } from '../../core/ConsultationOrchestrator';
import { db } from '../../db';
import { historicoConsultas } from '../../db/schema';

const orchestrator = new ConsultationOrchestrator(OrchestrationMode.PRIORITY);

export const consultationRouter = router({
  analyze: publicProcedure
    .input(z.object({
      document: z.string(),
      type: z.enum(['CPF', 'CNPJ']),
      mode: z.enum(['AGGRESSIVE', 'PRIORITY']).optional(),
    }))
    .mutation(async ({ input }) => {
      const mode = input.mode === 'AGGRESSIVE' ? OrchestrationMode.AGGRESSIVE : OrchestrationMode.PRIORITY;
      // Re-instantiate if mode changes, or just set it (if we exposed a setter)
      // For simplicity, we use a new instance or the shared one if mode matches.
      const runner = new ConsultationOrchestrator(mode);

      const result = await runner.execute(input.document, input.type);

      // Persist to DB
      await db.insert(historicoConsultas).values({
        tipo: input.type,
        documento: input.document,
        razaoSocial: result.nomeCompleto,
        statusConsulta: result.status,
        duracaoMs: result.tempoTotalProcessamento,
        apisConsultadas: result.fontesUtilizadas,
        scoreConfiabilidade: result.scoreConfiabilidade,
        payloadBruto: result.payloadBruto,
        dadosCompletos: result,
        origemConsulta: 'API_V2',
        // New ML Fields
        rating: result.rating,
        clusterId: result.clusterId,
        pDefault: result.pDefault,
        analiseRisco: result.analiseRisco,
        projecaoDivida: result.projecaoDivida,
        macroIndicadores: result.macroIndicadores,
        origemDados: result.origemDados
      });

      return result;
    }),
});
