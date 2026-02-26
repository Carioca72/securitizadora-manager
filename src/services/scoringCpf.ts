import { CpfData } from './dataAggregator';
import { calculateScoreV2, ScoreV2Input } from './scoringML';
import { fetchBacenSGS } from './economicIndicators';

export interface ScoreResultCpf {
  score: number;
  classificacao: 'APROVAR' | 'ANALISE_MANUAL' | 'REJEITAR';
  blocked: boolean;
  motivoBlock?: string;
  detalhes: {
    blocoA: { pontos: number; itens: { validacao: number; dadosDisponiveis: number; rendaPresumida: number; capacidadePagamento: number; comprometimentoRenda: number } };
    blocoB: { pontos: number; itens: { processos: number; ceis: number; protestos: number; pontualidadePagamento: number } };
    blocoC: { pontos: number; itens: { inadimplencia: number; tendencia: number; scrAgregado: number } };
    blocoD: { pontos: number; itens: { historico: number; projEndividamento: number } };
  };
  fatoresPositivos: string[];
  fatoresNegativos: string[];
  percentilEstimado: string;
  ratingFinanceiro: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC' | 'CC' | 'C' | 'D';
  limiteSugerido?: number;
  // Novos campos V2
  pDefault?: number;
  clusterId?: number;
  projecaoDivida?: { ano: number; valor: number; cenario: 'OTIMISTA' | 'REALISTA' | 'PESSIMISTA' }[];
  analiseRisco?: { nivel: string; fatores: string[] };
  fluxoCaixaEstimado?: number;
  comprometimentoPercentual?: number;
  perfilFinanceiro?: string;
  classeApetiteRisco?: string;
  acaoSugerida?: string;
}

export async function calculateScoreV1(data: CpfData): Promise<{ score: number, detalhes: any, fatoresPositivos: string[], fatoresNegativos: string[], blocked: boolean, motivoBlock?: string }> {
  const fatoresPositivos: string[] = [];
  const fatoresNegativos: string[] = [];
  let blocked = false;
  let motivoBlock: string | undefined;
  
  // --- CAMADA 1: BLOQUEIOS AUTOMÁTICOS ---
  if (!data.valido) {
    blocked = true;
    motivoBlock = 'CPF Inválido ou Irregular';
    fatoresNegativos.push(motivoBlock);
  }
  
  if (data.ceis?.sancionado) {
    blocked = true;
    motivoBlock = 'CPF consta no CEIS — pessoa sancionada';
    fatoresNegativos.push(motivoBlock);
  }

  // --- CAMADA 2: SCORE PONDERADO (V1) ---
  let totalPontos = 0;
  const detalhes = {
    blocoA: { pontos: 0, itens: { validacao: 0, dadosDisponiveis: 0, rendaPresumida: 0, capacidadePagamento: 0, comprometimentoRenda: 0 } },
    blocoB: { pontos: 0, itens: { processos: 0, ceis: 0, protestos: 0, pontualidadePagamento: 0 } },
    blocoC: { pontos: 0, itens: { inadimplencia: 0, tendencia: 0, scrAgregado: 0 } },
    blocoD: { pontos: 0, itens: { historico: 0, projEndividamento: 0 } },
  };

  // BLOCO A: Cadastral e Renda (Max 250)
  if (data.valido) detalhes.blocoA.itens.validacao = 50;
  if (data.dadosDisponiveis) detalhes.blocoA.itens.dadosDisponiveis = 50;
  
  if (data.rendaPresumida && data.rendaPresumida > 5000) {
    detalhes.blocoA.itens.rendaPresumida = 50;
    fatoresPositivos.push('Renda presumida acima da média');
  } else if (data.rendaPresumida && data.rendaPresumida > 2500) {
    detalhes.blocoA.itens.rendaPresumida = 25;
  }

  if (data.capacidadePagamento && data.capacidadePagamento > 1500) {
    detalhes.blocoA.itens.capacidadePagamento = 50;
    fatoresPositivos.push('Alta capacidade de pagamento estimada');
  } else if (data.capacidadePagamento && data.capacidadePagamento > 750) {
    detalhes.blocoA.itens.capacidadePagamento = 25;
  }

  if (data.comprometimentoRenda && data.comprometimentoRenda > 0 && data.comprometimentoRenda < 0.30) {
    detalhes.blocoA.itens.comprometimentoRenda = 50;
    fatoresPositivos.push('Baixo comprometimento de renda estimado');
  } else if (data.comprometimentoRenda && data.comprometimentoRenda > 0.50) {
    detalhes.blocoA.itens.comprometimentoRenda = -50;
    fatoresNegativos.push('Alto comprometimento de renda estimado');
  } else {
    detalhes.blocoA.itens.comprometimentoRenda = 0;
  }

  detalhes.blocoA.pontos = Object.values(detalhes.blocoA.itens).reduce((a, b) => a + b, 0);
  totalPontos += detalhes.blocoA.pontos;

  // BLOCO B: Comportamental e Jurídico (Max 350)
  const processos = data.judiciario?.totalProcessos || 0;
  if (processos === 0) {
    detalhes.blocoB.itens.processos = 100;
    fatoresPositivos.push('Sem processos judiciais');
  } else if (processos <= 2) {
    detalhes.blocoB.itens.processos = 0;
  } else {
    detalhes.blocoB.itens.processos = -100;
    fatoresNegativos.push('Alto volume de processos judiciais');
  }

  if (!data.ceis?.sancionado) detalhes.blocoB.itens.ceis = 50;

  if (data.protestos?.existe) {
    detalhes.blocoB.itens.protestos = -100;
    fatoresNegativos.push(`Constam ${data.protestos.quantidade} protestos`);
  } else if (data.protestos?.fonte === 'INDISPONIVEL' || data.protestos?.fonte === 'INDISPONIVEL_PUBLICAMENTE') {
    detalhes.blocoB.itens.protestos = 0;
  } else {
    detalhes.blocoB.itens.protestos = 100;
    fatoresPositivos.push('Sem protestos em cartório');
  }

  if (data.pontualidadePagamento && data.pontualidadePagamento >= 90) {
    detalhes.blocoB.itens.pontualidadePagamento = 100;
    fatoresPositivos.push('Excelente pontualidade no histórico interno');
  } else if (data.pontualidadePagamento && data.pontualidadePagamento >= 70) {
    detalhes.blocoB.itens.pontualidadePagamento = 60;
  } else if (data.pontualidadePagamento && data.pontualidadePagamento >= 50) {
    detalhes.blocoB.itens.pontualidadePagamento = 20;
  } else if (data.pontualidadePagamento !== undefined && data.pontualidadePagamento < 50 && data.pontualidadePagamento > 0) {
    detalhes.blocoB.itens.pontualidadePagamento = -40;
    fatoresNegativos.push('Baixa pontualidade no histórico interno');
  } else {
    detalhes.blocoB.itens.pontualidadePagamento = 0;
  }

  detalhes.blocoB.pontos = Object.values(detalhes.blocoB.itens).reduce((a, b) => a + b, 0);
  totalPontos += detalhes.blocoB.pontos;

  // BLOCO C: Macroeconômico e Risco (Max 200)
  const inadimplencia = data.inadimplenciaPf?.valor || 0;
  if (inadimplencia < 3.0) detalhes.blocoC.itens.inadimplencia = 50;
  else if (inadimplencia > 5.0) detalhes.blocoC.itens.inadimplencia = -20;

  const tendencia = data.inadimplenciaPf?.tendencia;
  if (tendencia === 'CAINDO') detalhes.blocoC.itens.tendencia = 50;
  else if (tendencia === 'SUBINDO') detalhes.blocoC.itens.tendencia = -20;

  if (data.scr?.dadosDisponiveis && data.scr.scoreSCR > 800) {
    detalhes.blocoC.itens.scrAgregado = 100;
    fatoresPositivos.push('Score SCR Agregado Alto');
  } else if (data.scr?.dadosDisponiveis && data.scr.scoreSCR > 600) {
    detalhes.blocoC.itens.scrAgregado = 25;
  } else {
    detalhes.blocoC.itens.scrAgregado = 0;
  }

  detalhes.blocoC.pontos = Object.values(detalhes.blocoC.itens).reduce((a, b) => a + b, 0);
  totalPontos += detalhes.blocoC.pontos;

  // BLOCO D: Histórico Interno e Projeções (Max 200)
  const { db } = await import('../db');
  const { historicoConsultas } = await import('../db/schema');
  const { eq, desc, and, gte, sql } = await import('drizzle-orm');

  const seissMesesAtras = new Date();
  seissMesesAtras.setMonth(seissMesesAtras.getMonth() - 6);

  const historicos = await db
    .select()
    .from(historicoConsultas)
    .where(and(
      eq(historicoConsultas.documento, data.cpf.replace(/\D/g, '')),
      gte(historicoConsultas.createdAt, seissMesesAtras)
    ))
    .orderBy(desc(historicoConsultas.createdAt))
    .limit(20);

  if (historicos.length === 0) {
    detalhes.blocoD.itens.historico = 0;
  } else {
    const total = historicos.length;
    const aprovados = historicos.filter(h => h.classificacao === 'APROVAR').length;
    const bloqueados = historicos.filter(h => h.blocked).length;
    const taxa = aprovados / total;
    detalhes.blocoD.itens.historico = taxa >= 0.8 ? 150 : taxa >= 0.5 ? 75 : -50;
    if (bloqueados > 0) detalhes.blocoD.itens.historico -= bloqueados * 30;
  }

  const comp = data.comprometimentoRenda || 0.35;
  detalhes.blocoD.itens.projEndividamento = comp < 0.30 ? 50 : comp < 0.50 ? 25 : -25;

  detalhes.blocoD.pontos = Object.values(detalhes.blocoD.itens).reduce((a, b) => a + b, 0);
  totalPontos += detalhes.blocoD.pontos;

  const finalScore = Math.max(0, Math.min(1000, totalPontos));

  return { score: finalScore, detalhes, fatoresPositivos, fatoresNegativos, blocked, motivoBlock };
}

export async function calculateScoreCpf(data: CpfData): Promise<ScoreResultCpf> {
  const v1 = await calculateScoreV1(data);
  
  // --- CAMADA 3: ML & V2 SCORING ---
  let scoreV2Result;
  try {
    const macro = await fetchBacenSGS();
    const scoreInput: ScoreV2Input = {
      scoreV1: v1.score,
      renda: data.rendaPresumida || 0,
      capacidadePagamento: data.capacidadePagamento || 0,
      comprometimentoRenda: data.comprometimentoRenda || 0,
      uf: 'SP', // TODO: Extract UF from data
      macro: {
        selic: macro.selic.value,
        inadimplencia: macro.inadimplenciaPf.value,
        ipca: macro.ipca.value
      }
    };
    scoreV2Result = await calculateScoreV2(scoreInput);
  } catch (e) {
    console.error('Error calculating Score V2:', e);
    // Fallback to V1 values if V2 fails
    scoreV2Result = {
      score: v1.score,
      rating: 'N/A',
      pDefault: 0,
      clusterId: 0,
      projecaoDivida: [],
      percentil: 50,
      analiseRisco: { nivel: 'DESCONHECIDO', fatores: [] },
      fluxoCaixaEstimado: 0,
      comprometimentoPercentual: 0,
      perfilFinanceiro: 'N/A',
      classeApetiteRisco: 'N/A',
      acaoSugerida: 'N/A'
    };
  }

  const finalScore = scoreV2Result.score;

  let classificacao: ScoreResultCpf['classificacao'] = 'ANALISE_MANUAL';
  if (finalScore >= 750) classificacao = 'APROVAR';
  if (finalScore < 500) classificacao = 'REJEITAR';

  // Map Score to Rating (Use V2 Rating)
  const ratingFinanceiro = scoreV2Result.rating as ScoreResultCpf['ratingFinanceiro'];

  // Percentil real (Use V2 Percentil)
  const percentilEstimado = `Top ${100 - scoreV2Result.percentil}%`;

  return {
    score: finalScore,
    classificacao,
    blocked: v1.blocked,
    motivoBlock: v1.motivoBlock,
    detalhes: v1.detalhes,
    fatoresPositivos: [...v1.fatoresPositivos, ...scoreV2Result.analiseRisco.fatores],
    fatoresNegativos: v1.fatoresNegativos,
    percentilEstimado,
    ratingFinanceiro,
    limiteSugerido:
      finalScore >= 900 ? 500000 :
      finalScore >= 850 ? 300000 :
      finalScore >= 800 ? 200000 :
      finalScore >= 750 ? 150000 :
      finalScore >= 700 ?  80000 :
      finalScore >= 600 ?  40000 :
      finalScore >= 500 ?  15000 : 0,
    // V2 Fields
    pDefault: scoreV2Result.pDefault,
    clusterId: scoreV2Result.clusterId,
    projecaoDivida: scoreV2Result.projecaoDivida,
    analiseRisco: scoreV2Result.analiseRisco,
    fluxoCaixaEstimado: scoreV2Result.fluxoCaixaEstimado,
    comprometimentoPercentual: scoreV2Result.comprometimentoPercentual,
    perfilFinanceiro: scoreV2Result.perfilFinanceiro,
    classeApetiteRisco: scoreV2Result.classeApetiteRisco,
    acaoSugerida: scoreV2Result.acaoSugerida
  };
}
