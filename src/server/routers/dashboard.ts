import { router, publicProcedure } from '../trpc';
import { db } from '../../db';
import { historicoConsultas, alertasFraude, monitoramentoJobs } from '../../db/schema';
import { getMacroIndicators } from '../../services/dataAggregator';
import { sql, desc, eq } from 'drizzle-orm';

export const dashboardRouter = router({
  getStats: publicProcedure.query(async () => {
    const total = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).get();
    const approved = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).where(sql`classificacao = 'APROVAR'`).get();
    const rejected = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).where(sql`classificacao = 'REJEITAR'`).get();
    const avgScore = await db.select({ avg: sql<number>`avg(score)` }).from(historicoConsultas).get();
    
    // Consultas hoje
    const today = new Date().toISOString().split('T')[0];
    const todayCount = await db.select({ count: sql<number>`count(*)` })
      .from(historicoConsultas)
      .where(sql`date(created_at, 'unixepoch') = ${today}`).get();

    return {
      totalConsultas: total?.count || 0,
      aprovacoes: approved?.count || 0,
      rejeicoes: rejected?.count || 0,
      scoreMedio: Math.round(avgScore?.avg || 0),
      consultasHoje: todayCount?.count || 0,
      taxaAprovacao: total?.count ? Math.round(((approved?.count || 0) / total.count) * 100) : 0
    };
  }),

  getStatsBySeparado: publicProcedure.query(async () => {
    const cnpjStats = await db.select({
      count: sql<number>`count(*)`,
      aprovados: sql<number>`sum(case when classificacao='APROVAR' then 1 else 0 end)`,
      rejeitados: sql<number>`sum(case when classificacao='REJEITAR' then 1 else 0 end)`,
      scoreMedia: sql<number>`avg(score)`,
    })
    .from(historicoConsultas)
    .where(eq(historicoConsultas.tipo, 'CNPJ'))
    .get();

    const cpfStats = await db.select({
      count: sql<number>`count(*)`,
      aprovados: sql<number>`sum(case when classificacao='APROVAR' then 1 else 0 end)`,
      rejeitados: sql<number>`sum(case when classificacao='REJEITAR' then 1 else 0 end)`,
      scoreMedia: sql<number>`avg(score)`,
    })
    .from(historicoConsultas)
    .where(eq(historicoConsultas.tipo, 'CPF'))
    .get();

    return {
      cnpj: {
        total: cnpjStats?.count || 0,
        aprovados: cnpjStats?.aprovados || 0,
        rejeitados: cnpjStats?.rejeitados || 0,
        scoreMedio: Math.round(cnpjStats?.scoreMedia || 0),
      },
      cpf: {
        total: cpfStats?.count || 0,
        aprovados: cpfStats?.aprovados || 0,
        rejeitados: cpfStats?.rejeitados || 0,
        scoreMedio: Math.round(cpfStats?.scoreMedia || 0),
      },
    };
  }),

  getMacro: publicProcedure.query(async () => {
    return await getMacroIndicators();
  }),

  getMacroHistory: publicProcedure.query(async () => {
    try {
      const [selicRes, ipcaRes] = await Promise.allSettled([
        fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/12').then(r => r.json()),
        fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/12').then(r => r.json()),
      ]);
      const selic = selicRes.status === 'fulfilled' ? selicRes.value : [];
      const ipca  = ipcaRes.status  === 'fulfilled' ? ipcaRes.value  : [];
      return selic.map((s: any, i: number) => ({
        name: s.data?.slice(3) || '',
        selic: parseFloat(s.valor),
        ipca: parseFloat(ipca[i]?.valor || '0'),
      }));
    } catch { return []; }
  }),

  getChartData: publicProcedure.query(async () => {
    // Group by date (last 30 days)
    const raw = db.all(sql`
      SELECT date(created_at, 'unixepoch') as date, count(*) as count 
      FROM historico_consultas 
      WHERE created_at > unixepoch('now', '-30 days')
      GROUP BY date
      ORDER BY date ASC
    `);
    return raw;
  }),

  getDistribution: publicProcedure.query(async () => {
    const approved = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).where(sql`classificacao = 'APROVAR'`).get();
    const manual = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).where(sql`classificacao = 'ANALISE_MANUAL'`).get();
    const rejected = await db.select({ count: sql<number>`count(*)` }).from(historicoConsultas).where(sql`classificacao = 'REJEITAR'`).get();

    return [
      { name: 'Aprovados', value: approved?.count || 0 },
      { name: 'Análise Manual', value: manual?.count || 0 },
      { name: 'Rejeitados', value: rejected?.count || 0 },
    ];
  }),

  getRecentAlerts: publicProcedure.query(async () => {
    // Combine alerts from fraud table and monitor jobs errors
    const alerts = await db.select().from(alertasFraude).orderBy(desc(alertasFraude.createdAt)).limit(5);
    const jobs = await db.select().from(monitoramentoJobs).where(eq(monitoramentoJobs.status, 'ERRO')).orderBy(desc(monitoramentoJobs.iniciadoEm)).limit(5);
    
    // Map to common format
    const mappedAlerts = alerts.map(a => ({
      id: a.id,
      tipo: a.tipo,
      descricao: a.descricao,
      timestamp: a.createdAt?.getTime() || 0,
      source: 'FRAUDE'
    }));

    const mappedJobs = jobs.map(j => ({
      id: j.id,
      tipo: 'ERRO_JOB',
      descricao: `Falha no job de monitoramento (${j.tipo})`,
      timestamp: j.iniciadoEm?.getTime() || 0,
      source: 'SYSTEM'
    }));

    return [...mappedAlerts, ...mappedJobs].sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
  }),
});
