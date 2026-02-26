import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { historicoConsultas, cnpjBlacklist } from '../../db/schema';
import { enrichCnpj } from '../../services/dataAggregator';
import { calculateScore } from '../../services/scoring';
import { generateScoreJustification, generateDetailedReport } from '../../services/geminiService';
import { scoreParaRating } from '../../services/ratingScale';
import { assertRatingConsistency } from '../../utils/ratingConsistency';
import { eq, desc } from 'drizzle-orm';

export const cnpjRouter = router({
  analyze: publicProcedure
    .input(z.object({ cnpj: z.string() }))
    .mutation(async ({ input }) => {
      const { cnpj } = input;
      
      // Checar blacklist
      const bloqueado = await db.select().from(cnpjBlacklist)
        .where(eq(cnpjBlacklist.cnpj, cnpj)).get();
      if (bloqueado) {
        const scoreBlock = {
          score: 0, classificacao: 'REJEITAR' as const,
          blocked: true, motivoBlock: `Na blacklist interna: ${bloqueado.motivo}`,
          detalhes: { blocoA: {pontos:0,itens:{idadeEmpresa:0,capitalSocial:0,porte:0,regime:0}}, blocoB:{pontos:0,itens:{execucoesFiscais:0,sociosSancionados:0}}, blocoC:{pontos:0,itens:{inadimplencia:0,selic:0}}, blocoD:{pontos:0,itens:{pontualidade:0,operacoes:0,atraso:0}}, blocoE:{pontos:0,itens:{endividamento:0,margem:0},aplicavel:false} },
          fatoresPositivos: [], fatoresNegativos: [`Blacklist: ${bloqueado.motivo}`],
          percentilEstimado: 'N/A', limiteSugerido: 0,
          rating: 'D', clusterId: -1, pDefault: 1.0, analiseRisco: { nivel: 'CRITICO', fatores: ['Blacklist'] }
        };
        return { data: { cnpj, razaoSocial: 'BLOQUEADO', apisConsultadas: [], erros: [], ...({} as any) }, score: scoreBlock, justification: 'CNPJ na blacklist interna.' };
      }

      // 1. Enrich
      const data = await enrichCnpj(cnpj);
      
      // 2. Score V2 (ML + Heuristic)
      const scoreResult = await calculateScore(data);
      
      // 3. Justification (Gemini)
      // scoreParaRating might be redundant if scoreResult.rating is already populated by V2
      const rating = scoreResult.rating ? { rating: scoreResult.rating, pdEstimada: (scoreResult.pDefault || 0) * 100, taxaSugerida: 0, prazoMaximoDias: 0, descricao: 'Calculado via ML' } : scoreParaRating(scoreResult.score, scoreResult.blocked);
      
      if (scoreResult.rating) {
        assertRatingConsistency(scoreResult.rating, rating.rating, `CNPJ Analyze ${cnpj}`);
      }
      
      const justification = await generateScoreJustification(cnpj, scoreResult, data, rating as any);
      
      // 4. Save History
      try {
        await db.insert(historicoConsultas).values({
          tipo: 'CNPJ',
          documento: cnpj,
          razaoSocial: data.razaoSocial,
          score: scoreResult.score,
          classificacao: scoreResult.classificacao,
          blocked: scoreResult.blocked,
          motivoBlock: scoreResult.motivoBlock,
          dadosCompletos: JSON.stringify(data),
          scoreDetalhes: JSON.stringify(scoreResult),
          relatorioGemini: justification,
          duracaoMs: data.duracaoMs,
          apisConsultadas: JSON.stringify(data.apisConsultadas),
          rating: scoreResult.rating,
          clusterId: scoreResult.clusterId,
          pDefault: scoreResult.pDefault,
          analiseRisco: JSON.stringify(scoreResult.analiseRisco),
          projecaoDivida: JSON.stringify(scoreResult.projecaoDivida),
          origemDados: JSON.stringify((data as any).origemDados)
        });
      } catch (dbErr) {
        console.error('[DB] Failed to persist CNPJ consultation:', dbErr);
        // Don't throw — return result even if persistence fails
      }

      return { data, score: scoreResult, justification, rating };
    }),


  getFromHistory: publicProcedure
    .input(z.object({ cnpj: z.string() }))
    .query(async ({ input }) => {
      const result = await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.documento, input.cnpj))
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(1)
        .get();
        
      if (!result) return null;
      
      return {
        ...result,
        dadosCompletos: JSON.parse(result.dadosCompletos as string),
        scoreDetalhes: JSON.parse(result.scoreDetalhes as string),
        apisConsultadas: JSON.parse(result.apisConsultadas as string),
      };
    }),

  generateReport: publicProcedure
    .input(z.object({ cnpj: z.string() }))
    .mutation(async ({ input }) => {
      // Fetch latest data from history to avoid re-fetching APIs
      const history = await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.documento, input.cnpj))
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(1)
        .get();

      if (!history) throw new Error('CNPJ não encontrado no histórico. Realize uma análise primeiro.');

      const data = JSON.parse(history.dadosCompletos as string);
      const score = JSON.parse(history.scoreDetalhes as string);

      const report = await generateDetailedReport(input.cnpj, data, score);

      // Update history with full report
      await db.update(historicoConsultas)
        .set({ relatorioGemini: report })
        .where(eq(historicoConsultas.id, history.id));

      return report;
    }),

  list: publicProcedure
    .input(z.object({ limit: z.number().default(20), offset: z.number().default(0) }))
    .query(async ({ input }) => {
      return await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.tipo, 'CNPJ'))
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(input.limit)
        .offset(input.offset);
    }),
});
