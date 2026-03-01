import { router, publicProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { db } from '../../db';
import { historicoConsultas } from '../../db/schema';
import { enrichCpf } from '../../services/dataAggregator';
import { calculateScoreCpf } from '../../services/scoringCpf';
import { generateScoreJustificationCpf } from '../../services/geminiService';
import { scoreParaRating } from '../../services/ratingScale';
import { assertRatingConsistency, assertAnalysisCompleteness } from '../../utils/ratingConsistency';
import { eq, desc } from 'drizzle-orm';

export const cpfRouter = router({
  analyze: publicProcedure
    .input(z.object({ cpf: z.string() }))
    .mutation(async ({ input }) => {
      const { cpf } = input;
      
      try {
        const data = await enrichCpf(cpf);
        // If data enrichment itself returns an error message, throw it to be caught below
        if (data.erro) {
            throw new Error(data.erro);
        }

        const scoreResult = await calculateScoreCpf(cpf, data);
        
        const projecaoDinamica = scoreResult.projecaoDivida?.map(p => ({ ano: p.ano, valor: p.valor })) || [];

        let justification = '';
        const rating = scoreParaRating(scoreResult.score, scoreResult.blocked);

        const finalResult = { data, score: scoreResult, justification: '', rating };

        // These functions can throw errors, which will be caught by the main try-catch block
        assertRatingConsistency(scoreResult.rating, rating.rating, `CPF Analyze ${cpf}`);
        assertAnalysisCompleteness(finalResult, `CPF Analyze ${cpf}`);

        const macro = (data as any).macro;
        justification = await generateScoreJustificationCpf(cpf, scoreResult, data, projecaoDinamica, macro);
        finalResult.justification = justification;
        
        // Persist the results, but don't let a DB error crash the entire request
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
            relatorioGemini: justification,
            duracaoMs: data.duracaoMs,
            apisConsultadas: JSON.stringify((data as any).apisConsultadas),
            rating: rating.rating,
            pDefault: rating.pdEstimada / 100,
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
          console.error('[DB] Failed to persist CPF consultation:', dbErr);
        }

        return finalResult;

      } catch (e: any) {
        console.error(`[CRITICAL_FAILURE] Análise do CPF ${cpf} falhou:`, e.message);
        // Return a proper tRPC error instead of a generic one
        throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: `A análise do CPF falhou. Motivo: ${e.message}`,
            cause: e,
        });
      }
    }),

  getFromHistory: publicProcedure
    .input(z.object({ cpf: z.string() }))
    .query(async ({ input }) => {
      const result = await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.documento, input.cpf))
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

  list: publicProcedure
    .input(z.object({ limit: z.number().default(20), offset: z.number().default(0) }))
    .query(async ({ input }) => {
      return await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.tipo, 'CPF'))
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(input.limit)
        .offset(input.offset);
    }),
});
