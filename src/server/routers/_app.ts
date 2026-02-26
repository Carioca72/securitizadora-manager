import { router } from '../trpc';
import { dashboardRouter } from './dashboard';
import { sacadosRouter } from './sacados';
import { cnpjRouter } from './cnpj';
import { cpfRouter } from './cpf';
import { historicoRouter } from './historico';
import { configuracoesRouter } from './configuracoes';
import { alertasRouter } from './alertas';
import { monitorRouter } from './monitor';
import { consultationRouter } from './consultation';

export const appRouter = router({
  dashboard: dashboardRouter,
  sacados: sacadosRouter,
  cnpj: cnpjRouter,
  cpf: cpfRouter,
  historico: historicoRouter,
  configuracoes: configuracoesRouter,
  alertas: alertasRouter,
  monitor: monitorRouter,
  consultation: consultationRouter,
});

export type AppRouter = typeof appRouter;
