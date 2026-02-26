import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { sacados, empresas } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { enrichCnpj } from '../../services/dataAggregator';
import { calculateScore } from '../../services/scoring';

export const sacadosRouter = router({
  list: publicProcedure.query(async () => {
    return await db.select().from(sacados).leftJoin(empresas, eq(sacados.empresaId, empresas.id));
  }),
  
  analyze: publicProcedure
    .input(z.object({ cnpj: z.string() }))
    .mutation(async ({ input }) => {
      // 1. Enrich Data
      const data = await enrichCnpj(input.cnpj);
      
      // 2. Calculate Score
      const scoreResult = await calculateScore(data);

      const riscoMapeado: 'BAIXO' | 'MEDIO' | 'ALTO' | 'CRITICO' =
        scoreResult.score >= 750 ? 'BAIXO' :
        scoreResult.score >= 600 ? 'MEDIO' :
        scoreResult.score >= 400 ? 'ALTO' : 'CRITICO';
      
      // 3. Upsert Empresa
      const [empresa] = await db.insert(empresas).values({
        cnpj: input.cnpj,
        razaoSocial: data.razaoSocial || 'N/A',
        nomeFantasia: data.nomeFantasia,
        uf: data.uf,
        cidade: data.municipio,
        situacaoCadastral: data.situacao,
        updatedAt: new Date(),
      }).onConflictDoUpdate({
        target: empresas.cnpj,
        set: { 
          razaoSocial: data.razaoSocial || 'N/A',
          updatedAt: new Date()
        }
      }).returning();

      // 4. Upsert Sacado
      const existingSacado = await db.select().from(sacados).where(eq(sacados.empresaId, empresa.id)).get();
      
      if (existingSacado) {
        await db.update(sacados).set({
          score: scoreResult.score,
          risco: riscoMapeado,
          ultimaConsulta: new Date(),
          limiteExposicao: scoreResult.limiteSugerido,
          totalConsultas: (existingSacado.totalConsultas || 0) + 1,
        }).where(eq(sacados.id, existingSacado.id));
      } else {
        await db.insert(sacados).values({
          empresaId: empresa.id,
          score: scoreResult.score,
          risco: riscoMapeado,
          ultimaConsulta: new Date(),
          limiteExposicao: scoreResult.limiteSugerido,
          totalConsultas: 1,
        });
      }
      
      return {
        data,
        score: scoreResult
      };
    }),
});
