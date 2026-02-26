import { router, publicProcedure } from \'../trpc\';
import { z } from \'zod\';
import { db } from \'../../db\';
import { historicoConsultas } from \'../../db/schema\';
import { enrichCpf } from \'../../services/dataAggregator\';
import { calculateScoreCpf } from \'../../services/scoringCpf\';
import { generateScoreJustificationCpf } from \'../../services/geminiService\';
import { scoreParaRating } from \'../../services/ratingScale\';
import { assertRatingConsistency, assertAnalysisCompleteness } from \'../../utils/ratingConsistency\';
import { eq, desc } from \'drizzle-orm\';

export const cpfRouter = router({
  analyze: publicProcedure
    .input(z.object({ cpf: z.string() }))
    .mutation(async ({ input }) => {
      const { cpf } = input;
      const startTime = Date.now();
      
      const data = await enrichCpf(cpf);
      const scoreResult = await calculateScoreCpf(cpf, data);
      
      const projecaoDinamica = scoreResult.projecaoDivida?.map(p => ({ ano: p.ano, valor: p.valor })) || [];

      let justification = \'\';
      const rating = scoreParaRating(scoreResult.score, scoreResult.blocked);

      const finalResult = { data, score: scoreResult, justification: \'\', rating };

      try {
        // Validação final de consistência e completude antes de qualquer output
        assertRatingConsistency(scoreResult.rating, rating.rating, `CPF Analyze ${cpf}`);
        assertAnalysisCompleteness(finalResult, `CPF Analyze ${cpf}`);

        const macro = (data as any).macro;
        justification = await generateScoreJustificationCpf(cpf, scoreResult, data, projecaoDinamica, macro);
        finalResult.justification = justification;

      } catch (e: any) {
        console.error(`[CRITICAL_FAILURE] Análise do CPF ${cpf} falhou na validação:`, e.message);
        // Em caso de falha de validação, não salvar no banco e lançar erro para o cliente
        throw new Error(`A análise falhou na validação de consistência: ${e.message}`);
      }

      try {
        await db.insert(historicoConsultas).values({
          tipo: \'CPF\',
          documento: cpf,
          razaoSocial: data.nome || \'PF Não Identificado\',
          score: scoreResult.score,
          classificacao: scoreResult.classificacao,
          // ... (todos os outros campos, incluindo os novos)
          tendenciaRisco: scoreResult.tendenciaRisco,
          indiceEstabilidade: scoreResult.indiceEstabilidade,
          nivelConfiancaScore: scoreResult.nivelConfiancaScore,
          impactoMacroScore: scoreResult.impactoMacroNoScore,
          sensibilidadeJuros: scoreResult.sensibilidadeJuros
        });
      } catch (dbErr) {
        console.error(\'[DB] Failed to persist CPF consultation:\', dbErr);
      }

      return finalResult;
    }),

  // ... (demais rotas sem alteração)
});
