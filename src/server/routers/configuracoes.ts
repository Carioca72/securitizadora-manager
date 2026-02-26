import { router, publicProcedure } from '../trpc';
import { z } from 'zod';
import { db } from '../../db';
import { cnpjBlacklist, cnpjWhitelist, configuracoesSistema } from '../../db/schema';
import { eq } from 'drizzle-orm';

export const configuracoesRouter = router({
  getBlacklist: publicProcedure.query(async () => {
    return await db.select().from(cnpjBlacklist);
  }),

  addToBlacklist: publicProcedure
    .input(z.object({ cnpj: z.string(), motivo: z.string() }))
    .mutation(async ({ input }) => {
      await db.insert(cnpjBlacklist).values({
        cnpj: input.cnpj,
        motivo: input.motivo,
      }).onConflictDoUpdate({ target: cnpjBlacklist.cnpj, set: { motivo: input.motivo } });
      return { success: true };
    }),

  removeFromBlacklist: publicProcedure
    .input(z.object({ cnpj: z.string() }))
    .mutation(async ({ input }) => {
      await db.delete(cnpjBlacklist).where(eq(cnpjBlacklist.cnpj, input.cnpj));
      return { success: true };
    }),

  getWhitelist: publicProcedure.query(async () => {
    return await db.select().from(cnpjWhitelist);
  }),

  addToWhitelist: publicProcedure
    .input(z.object({ cnpj: z.string(), motivo: z.string(), limite: z.number().optional() }))
    .mutation(async ({ input }) => {
      await db.insert(cnpjWhitelist).values({
        cnpj: input.cnpj,
        motivo: input.motivo,
        limiteEspecial: input.limite,
        adicionadoPor: 'Admin', // Placeholder
      }).onConflictDoUpdate({ target: cnpjWhitelist.cnpj, set: { motivo: input.motivo, limiteEspecial: input.limite } });
      return { success: true };
    }),

  removeFromWhitelist: publicProcedure
    .input(z.object({ cnpj: z.string() }))
    .mutation(async ({ input }) => {
      await db.delete(cnpjWhitelist).where(eq(cnpjWhitelist.cnpj, input.cnpj));
      return { success: true };
    }),

  saveApiKey: publicProcedure
    .input(z.object({ service: z.string(), key: z.string() }))
    .mutation(async ({ input }) => {
      const serviceNormalized = input.service.toUpperCase().trim();
      const chave = `API_KEY_${serviceNormalized}`;
      await db.insert(configuracoesSistema)
        .values({ chave, valor: input.key, updatedAt: new Date() })
        .onConflictDoUpdate({ target: configuracoesSistema.chave, set: { valor: input.key, updatedAt: new Date() } });
      
      // Também injeta no processo atual
      process.env[`${serviceNormalized}_API_KEY`] = input.key;
      return { success: true };
    }),
});
