import { db } from '../db';
import { historicoConsultas, monitoramentoJobs } from '../db/schema';
import { enrichCnpj, enrichCpf } from './dataAggregator';
import { calculateScore } from './scoring';
import { calculateScoreCpf } from './scoringCpf';
import { eq, desc, sql } from 'drizzle-orm';

export async function runMonitorJob(tipoExecucao: 'CICLO_24H' | 'MANUAL' = 'CICLO_24H') {
  console.log(`[MONITOR] Iniciando job de monitoramento (${tipoExecucao})...`);
  
  // 1. Create Job Record
  const [job] = await db.insert(monitoramentoJobs).values({
    tipo: tipoExecucao,
    status: 'EXECUTANDO',
    totalDocs: 0,
    processados: 0,
    alteracoes: 0,
    erros: 0,
  }).returning();

  try {
    // 2. Fetch unique documents (latest entry for each)
    // Using a subquery to get the latest ID for each document
    const documents = await db.all<{
      documento: string;
      tipo: 'CNPJ' | 'CPF';
      lastScore: number;
      lastClassificacao: string;
      lastBlocked: boolean;
      dadosCompletos: string;
    }>(sql`
      SELECT documento, tipo, score as lastScore, classificacao as lastClassificacao, blocked as lastBlocked, dados_completos as dadosCompletos
      FROM historico_consultas
      WHERE id IN (
        SELECT MAX(id) FROM historico_consultas GROUP BY documento
      )
      ORDER BY created_at DESC
    `);

    // Update job total
    await db.update(monitoramentoJobs)
      .set({ totalDocs: documents.length })
      .where(eq(monitoramentoJobs.id, job.id));

    let processados = 0;
    let alteracoes = 0;
    let erros = 0;

    // 3. Process each document
    for (const doc of documents) {
      try {
        let newScore = 0;
        let newClassificacao = '';
        let newBlocked = false;
        let newData: any = {};
        let newDetails: any = {};

        if (doc.tipo === 'CNPJ') {
          newData = await enrichCnpj(doc.documento);
          const scoreResult = await calculateScore(newData);
          newScore = scoreResult.score;
          newClassificacao = scoreResult.classificacao;
          newBlocked = scoreResult.blocked;
          newDetails = scoreResult.detalhes;
        } else {
          newData = await enrichCpf(doc.documento);
          const scoreResult = await calculateScoreCpf(newData);
          newScore = scoreResult.score;
          newClassificacao = scoreResult.classificacao;
          newBlocked = scoreResult.blocked;
          newDetails = scoreResult.detalhes;
        }

        // 4. Compare
        const hasChanged = 
          newClassificacao !== doc.lastClassificacao || 
          newBlocked !== doc.lastBlocked ||
          Math.abs(newScore - (doc.lastScore || 0)) > 50; // Significant score change

        if (hasChanged) {
          alteracoes++;
          
          // Insert new history record
          await db.insert(historicoConsultas).values({
            tipo: doc.tipo,
            documento: doc.documento,
            razaoSocial: newData.razaoSocial || newData.nome,
            score: newScore,
            classificacao: newClassificacao,
            blocked: newBlocked,
            motivoBlock: newBlocked ? 'Bloqueio automático pelo Monitor 24h' : null,
            dadosCompletos: JSON.stringify(newData),
            scoreDetalhes: JSON.stringify(newDetails),
            origemConsulta: 'MONITOR_24H',
            dadosAnteriores: doc.dadosCompletos, // Save snapshot of previous state
            apisConsultadas: JSON.stringify([{ nome: 'Monitor 24h', status: 'ok' }]),
            duracaoMs: 0,
          });
        }

        processados++;
        
        // Update job progress every 10 items
        if (processados % 10 === 0) {
           await db.update(monitoramentoJobs)
            .set({ processados, alteracoes, erros })
            .where(eq(monitoramentoJobs.id, job.id));
        }

      } catch (e) {
        console.error(`[MONITOR] Erro ao processar ${doc.documento}:`, e);
        erros++;
      }
    }

    // 5. Finish Job
    await db.update(monitoramentoJobs)
      .set({ 
        status: 'CONCLUIDO', 
        concluidoEm: new Date(),
        processados,
        alteracoes,
        erros
      })
      .where(eq(monitoramentoJobs.id, job.id));

    console.log(`[MONITOR] Job finalizado. Processados: ${processados}, Alterações: ${alteracoes}, Erros: ${erros}`);
    return { success: true, job: { ...job, processados, alteracoes, erros, status: 'CONCLUIDO' } };

  } catch (e) {
    console.error('[MONITOR] Erro fatal no job:', e);
    await db.update(monitoramentoJobs)
      .set({ status: 'ERRO', concluidoEm: new Date() })
      .where(eq(monitoramentoJobs.id, job.id));
    return { success: false, error: e };
  }
}
