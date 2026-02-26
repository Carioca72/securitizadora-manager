import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { historicoConsultas } from '../../db/schema';
import { eq, desc, sql, and, like, gte, lte, ne } from 'drizzle-orm';

export const historicoRouter = router({
  list: publicProcedure
    .input(z.object({
      limit: z.number().default(20),
      offset: z.number().default(0),
      tipo: z.enum(['CNPJ', 'CPF']).optional(),
      search: z.string().optional(),
      classificacao: z.enum(['APROVAR', 'ANALISE_MANUAL', 'REJEITAR']).optional(),
      dataInicio: z.string().optional(),
      dataFim: z.string().optional(),
      scoreMin: z.number().optional(),
      scoreMax: z.number().optional(),
      origemConsulta: z.enum(['MANUAL', 'MONITOR_24H']).optional(),
    }))
    .query(async ({ input }) => {
      let conditions = [];

      if (input.tipo) conditions.push(eq(historicoConsultas.tipo, input.tipo));
      if (input.classificacao) conditions.push(eq(historicoConsultas.classificacao, input.classificacao));
      if (input.origemConsulta) conditions.push(eq(historicoConsultas.origemConsulta, input.origemConsulta));
      if (input.scoreMin !== undefined) conditions.push(gte(historicoConsultas.score, input.scoreMin));
      if (input.scoreMax !== undefined) conditions.push(lte(historicoConsultas.score, input.scoreMax));
      
      if (input.dataInicio) {
        conditions.push(gte(historicoConsultas.createdAt, new Date(input.dataInicio)));
      }
      if (input.dataFim) {
        conditions.push(lte(historicoConsultas.createdAt, new Date(input.dataFim)));
      }

      if (input.search) {
        conditions.push(sql`(${historicoConsultas.documento} LIKE ${`%${input.search}%`} OR ${historicoConsultas.razaoSocial} LIKE ${`%${input.search}%`})`);
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const items = await db.select()
        .from(historicoConsultas)
        .where(whereClause)
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      const total = await db.select({ count: sql<number>`count(*)` })
        .from(historicoConsultas)
        .where(whereClause)
        .get();

      return { items, totalCount: total?.count || 0 };
    }),

  exportData: publicProcedure
    .input(z.object({
      tipo: z.enum(['CNPJ', 'CPF']).optional(),
      search: z.string().optional(),
      classificacao: z.enum(['APROVAR', 'ANALISE_MANUAL', 'REJEITAR']).optional(),
      dataInicio: z.string().optional(),
      dataFim: z.string().optional(),
      scoreMin: z.number().optional(),
      scoreMax: z.number().optional(),
      origemConsulta: z.enum(['MANUAL', 'MONITOR_24H']).optional(),
      formato: z.enum(['json', 'csv']),
    }))
    .mutation(async ({ input }) => {
      let conditions = [];

      if (input.tipo) conditions.push(eq(historicoConsultas.tipo, input.tipo));
      if (input.classificacao) conditions.push(eq(historicoConsultas.classificacao, input.classificacao));
      if (input.origemConsulta) conditions.push(eq(historicoConsultas.origemConsulta, input.origemConsulta));
      if (input.scoreMin !== undefined) conditions.push(gte(historicoConsultas.score, input.scoreMin));
      if (input.scoreMax !== undefined) conditions.push(lte(historicoConsultas.score, input.scoreMax));
      
      if (input.dataInicio) conditions.push(gte(historicoConsultas.createdAt, new Date(input.dataInicio)));
      if (input.dataFim) conditions.push(lte(historicoConsultas.createdAt, new Date(input.dataFim)));

      if (input.search) {
        conditions.push(sql`(${historicoConsultas.documento} LIKE ${`%${input.search}%`} OR ${historicoConsultas.razaoSocial} LIKE ${`%${input.search}%`})`);
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const items = await db.select({
        id: historicoConsultas.id,
        data: historicoConsultas.createdAt,
        tipo: historicoConsultas.tipo,
        documento: historicoConsultas.documento,
        razaoSocial: historicoConsultas.razaoSocial,
        score: historicoConsultas.score,
        classificacao: historicoConsultas.classificacao,
        origem: historicoConsultas.origemConsulta,
      })
      .from(historicoConsultas)
      .where(whereClause)
      .orderBy(desc(historicoConsultas.createdAt));

      if (input.formato === 'json') {
        return JSON.stringify(items, null, 2);
      } else {
        const header = 'ID,Data,Tipo,Documento,Razao Social,Score,Classificacao,Origem\n';
        const rows = items.map(i => 
          `${i.id},${i.data?.toISOString()},${i.tipo},${i.documento},"${i.razaoSocial}",${i.score},${i.classificacao},${i.origem}`
        ).join('\n');
        return header + rows;
      }
    }),

  getChanges: publicProcedure
    .query(async () => {
      // Returns consultations where classification changed compared to previous analysis of same document
      // This is a simplified version. In a real scenario, we'd join with self.
      // For now, returning items from MONITOR_24H which implies a re-check.
      return await db.select()
        .from(historicoConsultas)
        .where(eq(historicoConsultas.origemConsulta, 'MONITOR_24H'))
        .orderBy(desc(historicoConsultas.createdAt))
        .limit(50);
    }),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const result = await db.select().from(historicoConsultas).where(eq(historicoConsultas.id, input.id)).get();
      if (!result) return null;
      return {
        ...result,
        dadosCompletos: JSON.parse(result.dadosCompletos as string),
        scoreDetalhes: JSON.parse(result.scoreDetalhes as string),
        apisConsultadas: JSON.parse(result.apisConsultadas as string),
      };
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await db.delete(historicoConsultas).where(eq(historicoConsultas.id, input.id));
      return { success: true };
    }),

  getStats: publicProcedure.query(async () => {
    const total = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).get();
    const approved = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).where(eq(historicoConsultas.classificacao, 'APROVAR')).get();
    
    return {
      total: total?.count || 0,
      approved: approved?.count || 0,
    };
  }),
});
