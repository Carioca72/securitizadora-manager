import { router, publicProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { db } from '../../db';
import { historicoConsultas, cnpjBlacklist } from '../../db/schema';
import { getCnpjData } from '../../services/cnpjService'; 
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

      try {
        const bloqueado = await db.select().from(cnpjBlacklist)
          .where(eq(cnpjBlacklist.cnpj, cnpj)).get();
        if (bloqueado) {
          return {
            data: { razaoSocial: 'CNPJ Bloqueado' },
            score: { score: 0, classificacao: 'BLOQUEAR', blocked: true, motivoBlock: 'CNPJ em blacklist manual' },
            justification: 'Este CNPJ está na blacklist e não deve ser analisado.',
            rating: { rating: 'F', pdEstimada: 100 }
          };
        }

        const data = await getCnpjData(cnpj);
        if ((data as any).erros && (data as any).erros.length > 0) {
            throw new Error(`Falha na coleta de dados: ${(data as any).erros.join(', ')}`)
        }

        const scoreResult = await calculateScore(cnpj, data);
        
        const rating = scoreResult.rating ? { rating: scoreResult.rating, pdEstimada: (scoreResult.pDefault || 0) * 100 } : scoreParaRating(scoreResult.score, scoreResult.blocked);
        
        if (scoreResult.rating) {
          assertRatingConsistency(scoreResult.rating, rating.rating, `CNPJ Analyze ${cnpj}`);
        }
        
        const justification = await generateScoreJustification(cnpj, scoreResult, data, rating as any);
        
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
            rating: rating.rating,
            clusterId: scoreResult.clusterId,
            pDefault: scoreResult.pDefault,
            analiseRisco: JSON.stringify(scoreResult.analiseRisco),
            projecaoDivida: JSON.stringify(scoreResult.projecaoDivida),
            origemDados: JSON.stringify((data as any).origemDados),
            tendenciaRisco: scoreResult.tendenciaRisco,
            indiceEstabilidade: scoreResult.indiceEstabilidade,
            nivelConfiancaScore: scoreResult.nivelConfiancaScore,
            impactoMacroScore: scoreResult.impactoMacroNoScore,
            sensibilidadeJuros: scoreResult.sensibilidadeJuros
          });
        } catch (dbErr) {
          console.error('[DB] Failed to persist CNPJ consultation:', dbErr);
        }

        return { data, score: scoreResult, justification, rating };

      } catch (e: any) {
        console.error(`[CRITICAL_FAILURE] Análise do CNPJ ${cnpj} falhou:`, e.message);
        throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: `A análise do CNPJ falhou. Motivo: ${e.message}`,
            cause: e,
        });
      }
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
      try {
        const history = await db.select()
          .from(historicoConsultas)
          .where(eq(historicoConsultas.documento, input.cnpj))
          .orderBy(desc(historicoConsultas.createdAt))
          .limit(1)
          .get();

        if (!history) {
            throw new TRPCError({
                code: 'NOT_FOUND',
                message: 'CNPJ não encontrado no histórico. Realize uma análise primeiro.'
            });
        }

        const data = JSON.parse(history.dadosCompletos as string);
        const score = JSON.parse(history.scoreDetalhes as string);

        const report = await generateDetailedReport(input.cnpj, data, score);

        await db.update(historicoConsultas)
          .set({ relatorioGemini: report })
          .where(eq(historicoConsultas.id, history.id));

        return report;
      } catch (e: any) {
          if (e instanceof TRPCError) throw e;
          console.error(`[CRITICAL_FAILURE] Geração de relatório para o CNPJ ${input.cnpj} falhou:`, e.message);
          throw new TRPCError({
              code: 'INTERNAL_SERVER_ERROR',
              message: `Falha ao gerar relatório: ${e.message}`
          });
      }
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
