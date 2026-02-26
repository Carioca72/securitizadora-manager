import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { historicoConsultas } from '../../db/schema';
import { enrichCpf } from '../../services/dataAggregator';
import { calculateScoreCpf } from '../../services/scoringCpf';
import { generateScoreJustificationCpf } from '../../services/geminiService';
import { scoreParaRating } from '../../services/ratingScale';
import { assertRatingConsistency } from '../../utils/ratingConsistency';
import { eq, desc } from 'drizzle-orm';

export const cpfRouter = router({
  analyze: publicProcedure
    .input(z.object({ cpf: z.string() }))
    .mutation(async ({ input }) => {
      const { cpf } = input;
      const startTime = Date.now();
      
      const data = await enrichCpf(cpf);
      const scoreResult = await calculateScoreCpf(data);
      
      // Use dynamic projection from Score V2
      const projecaoDinamica = scoreResult.projecaoDivida?.map(p => ({
        ano: p.ano,
        valor: p.valor
      })) || [];

      // Generate AI Justification
      let justification = '';
      try {
        // Assert rating consistency before generating prompt
        const rating = scoreParaRating(scoreResult.score, scoreResult.blocked);
        assertRatingConsistency(scoreResult.ratingFinanceiro, rating.rating, `CPF Analyze ${cpf}`);

        const macro = (data as any).macro;
        justification = await generateScoreJustificationCpf(cpf, scoreResult, data, projecaoDinamica, macro);
      } catch (e) {
        console.error('Gemini Error:', e);
        justification = 'Análise de IA indisponível no momento.';
      }

      try {
        await db.insert(historicoConsultas).values({
          tipo: 'CPF',
          documento: cpf,
          razaoSocial: data.nome || 'PF Não Identificado',
          score: scoreResult.score,
          classificacao: scoreResult.classificacao,
          blocked: scoreResult.blocked,
          motivoBlock: scoreResult.motivoBlock,
          dadosCompletos: JSON.stringify(data),
          scoreDetalhes: JSON.stringify(scoreResult),
          duracaoMs: Date.now() - startTime,
          apisConsultadas: JSON.stringify([{ nome: 'BrasilAPI CPF', status: data.dadosDisponiveis ? 'ok' : 'erro', latenciaMs: 100 }]),
          rating: scoreResult.ratingFinanceiro,
          pDefault: scoreResult.pDefault,
          clusterId: scoreResult.clusterId,
          analiseRisco: JSON.stringify(scoreResult.analiseRisco),
          projecaoDivida: JSON.stringify(scoreResult.projecaoDivida),
          payloadBruto: JSON.stringify((data as any).fontesOriginais),
          origemDados: JSON.stringify((data as any).origemDados),
          origemConsulta: 'API_LEGACY_UPDATED'
        });
      } catch (dbErr) {
        console.error('[DB] Failed to persist CPF consultation:', dbErr);
        // Don't throw — return result even if persistence fails
      }

      const rating = scoreParaRating(scoreResult.score, scoreResult.blocked);
      return { data, score: scoreResult, justification, rating };
    }),

  getHistory: publicProcedure
    .input(z.object({ cpf: z.string() }))
    .query(async ({ input }) => {
      return await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.documento, input.cpf))
        .orderBy(desc(historicoConsultas.createdAt));
    }),

  generateReport: publicProcedure
    .input(z.object({ cpf: z.string() }))
    .mutation(async ({ input }) => {
      const history = await db
        .select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.documento, input.cpf))
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(1)
        .get();

      if (!history) throw new Error('CPF não encontrado no histórico. Realize uma análise primeiro.');

      const data = JSON.parse(history.dadosCompletos as string);
      const score = JSON.parse(history.scoreDetalhes as string);

      // Use stored projection from history
      const projecaoDinamica = score.projecaoDivida?.map((p: any) => ({
        ano: p.ano,
        valor: p.valor
      })) || [];

      const macro = (data as any).macro;
      const report = await generateScoreJustificationCpf(input.cpf, score, data, projecaoDinamica, macro);

      await db
        .update(historicoConsultas)
        .set({ relatorioGemini: report })
        .where(eq(historicoConsultas.id, history.id));

      return report;
    }),
});
