
import { differenceInYears, parseISO } from 'date-fns';
import { EnrichedCnpjData } from './dataAggregator';
import { calculateScoreV2, ScoreV2Input } from './scoringML';
import { fetchBacenSGS } from './economicIndicators';

export interface ScoreDetalhes {
  blocoA: { pontos: number; itens: { idadeEmpresa: number; capitalSocial: number; porte: number; regime: number } };
  blocoB: { pontos: number; itens: { execucoesFiscais: number; sociosSancionados: number } };
  blocoC: { pontos: number; itens: { inadimplencia: number; selic: number } };
  blocoD: { pontos: number; itens: { pontualidade: number; operacoes: number; atraso: number } };
  blocoE: { pontos: number; itens: { endividamento: number; margem: number }; aplicavel: boolean };
}

export interface ScoreResult {
  score: number;
  classificacao: 'APROVAR' | 'ANALISE_MANUAL' | 'REJEITAR';
  blocked: boolean;
  motivoBlock?: string;
  detalhes: ScoreDetalhes;
  fatoresPositivos: string[];
  fatoresNegativos: string[];
  percentilEstimado: string;
  limiteSugerido: number;
  // Novos campos V2
  rating?: string;
  pDefault?: number;
  clusterId?: number;
  projecaoDivida?: { ano: number; valor: number; cenario: 'OTIMISTA' | 'REALISTA' | 'PESSIMISTA' }[];
  analiseRisco?: { nivel: string; fatores: string[] };
  // Campos do F-26 (tendencia e estabilidade)
  tendenciaRisco?: 'MELHORANDO' | 'ESTAVEL' | 'PIORANDO';
  indiceEstabilidade?: number; 
}

export async function calculateScoreV1(data: EnrichedCnpjData): Promise<{ score: number, detalhes: ScoreDetalhes, fatoresPositivos: string[], fatoresNegativos: string[], blocked: boolean, motivoBlock?: string }> {
  const fatoresPositivos: string[] = [];
  const fatoresNegativos: string[] = [];
  let blocked = false;
  let motivoBlock: string | undefined;
  
  // --- CAMADA 1: BLOQUEIOS AUTOMÁTICOS ---
  if (data.situacao !== 'ATIVA') {
    blocked = true;
    motivoBlock = 'CNPJ com situação cadastral inativa na Receita Federal';
    fatoresNegativos.push(motivoBlock);
  }
  
  if (data.transparencia?.ceis?.sancionado) {
    blocked = true;
    motivoBlock = 'CNPJ consta no CEIS — empresa inidônea perante governo federal';
    fatoresNegativos.push(motivoBlock);
  }

  if (data.transparencia?.cnep?.sancionado) {
    blocked = true;
    motivoBlock = 'CNPJ consta no CNEP — empresa punida perante governo federal';
    fatoresNegativos.push(motivoBlock);
  }

  // Check DataJud for bankruptcy (simplified check based on keywords in types)
  const hasFalencia = data.judiciario?.tipos.some(t => t.toLowerCase().includes('falência'));
  if (hasFalencia) {
    blocked = true;
    motivoBlock = 'Processo de falência ativo identificado no DataJud/CNJ';
    fatoresNegativos.push(motivoBlock);
  }

  const yearsActive = differenceInYears(new Date(), parseISO(data.dataAbertura));
  if (yearsActive < 0.5) {
    blocked = true;
    motivoBlock = `Empresa com menos de 6 meses de abertura (desde ${data.dataAbertura})`;
    fatoresNegativos.push(motivoBlock);
  }

  // --- CAMADA 2: SCORE PONDERADO ---
  let totalPontos = 0;
  const detalhes: ScoreDetalhes = {
    blocoA: { pontos: 0, itens: { idadeEmpresa: 0, capitalSocial: 0, porte: 0, regime: 0 } },
    blocoB: { pontos: 0, itens: { execucoesFiscais: 0, sociosSancionados: 0 } },
    blocoC: { pontos: 0, itens: { inadimplencia: 0, selic: 0 } },
    blocoD: { pontos: 0, itens: { pontualidade: 0, operacoes: 0, atraso: 0 } },
    blocoE: { pontos: 0, itens: { endividamento: 0, margem: 0 }, aplicavel: false },
  };

  // BLOCO A: Dados Cadastrais (Max 250)
  // Idade
  if (yearsActive < 1) { detalhes.blocoA.itens.idadeEmpresa = -80; fatoresNegativos.push('Empresa recente (< 1 ano)'); }
  else if (yearsActive <= 3) { detalhes.blocoA.itens.idadeEmpresa = 20; }
  else if (yearsActive <= 5) { detalhes.blocoA.itens.idadeEmpresa = 50; }
  else { detalhes.blocoA.itens.idadeEmpresa = 80; fatoresPositivos.push('Empresa consolidada (> 5 anos)'); }

  // Capital
  const capital = data.capitalSocial;
  if (capital < 10000) { detalhes.blocoA.itens.capitalSocial = -70; fatoresNegativos.push('Capital social baixo (< 10k)'); }
  else if (capital <= 500000) { detalhes.blocoA.itens.capitalSocial = 20; }
  else { detalhes.blocoA.itens.capitalSocial = 70; fatoresPositivos.push('Capital social sólido (> 500k)'); }

  // Porte
  const porte = data.porte;
  if (porte === 'MEI') detalhes.blocoA.itens.porte = -30;
  else if (porte === 'ME') detalhes.blocoA.itens.porte = 0;
  else if (porte === 'EPP') detalhes.blocoA.itens.porte = 20;
  else detalhes.blocoA.itens.porte = 35; // Demais

  // Regime (Simples/MEI inferred)
  if (data.mei?.optante) detalhes.blocoA.itens.regime = -10;
  else if (data.simples?.optante) detalhes.blocoA.itens.regime = 0;
  else detalhes.blocoA.itens.regime = 30; // Presumido/Real inferred

  detalhes.blocoA.pontos = sumValues(detalhes.blocoA.itens);
  totalPontos += detalhes.blocoA.pontos;

  // BLOCO B: Risco Jurídico (Max 200)
  // Execuções Fiscais (DataJud proxy)
  const execucoes = data.judiciario?.totalProcessos || 0;
  const dataJudStatus = data.apisConsultadas.find(a => a.nome.includes('DataJud'))?.status;

  if (dataJudStatus === 'erro' || dataJudStatus === 'indisponivel') {
    // Falha na consulta -> Neutro
    detalhes.blocoB.itens.execucoesFiscais = 0;
    // Não adiciona fator positivo
  } else if (execucoes === 0) { 
    detalhes.blocoB.itens.execucoesFiscais = 100; 
    fatoresPositivos.push('Sem processos judiciais encontrados'); 
  } else if (execucoes <= 2) { 
    detalhes.blocoB.itens.execucoesFiscais = -50; 
    fatoresNegativos.push('Processos judiciais ativos'); 
  } else { 
    detalhes.blocoB.itens.execucoesFiscais = -150; 
    fatoresNegativos.push('Alto volume de processos judiciais'); 
  }

  detalhes.blocoB.pontos = sumValues(detalhes.blocoB.itens);
  totalPontos += detalhes.blocoB.pontos;

  // BLOCO C: Macro (Max 150)
  // Inadimplencia PJ
  const trendInadimp = data.bacen?.inadimplenciaPjTendencia;
  if (trendInadimp === 'CAINDO') { detalhes.blocoC.itens.inadimplencia = 100; fatoresPositivos.push('Cenário macro: Inadimplência PJ caindo'); }
  else if (trendInadimp === 'ESTAVEL') detalhes.blocoC.itens.inadimplencia = 50;
  else if (trendInadimp === 'SUBINDO') { detalhes.blocoC.itens.inadimplencia = -50; fatoresNegativos.push('Cenário macro: Inadimplência PJ subindo'); }
  else detalhes.blocoC.itens.inadimplencia = 0;

  // Selic
  const trendSelic = data.bacen?.selicTendencia;
  if (trendSelic === 'CAINDO') detalhes.blocoC.itens.selic = 50;
  else if (trendSelic === 'SUBINDO') detalhes.blocoC.itens.selic = -50;
  else detalhes.blocoC.itens.selic = 0;

  detalhes.blocoC.pontos = sumValues(detalhes.blocoC.itens);
  totalPontos += detalhes.blocoC.pontos;

  // BLOCO D: Histórico Interno (Max 300)
  // Busca real no banco de dados pelo documento
  const { db } = await import('../db');
  const { historicoConsultas } = await import('../db/schema');
  const { eq, desc, and, gte, sql } = await import('drizzle-orm');

  const seissMesesAtras = new Date();
  seissMesesAtras.setMonth(seissMesesAtras.getMonth() - 6);

  const historicos = await db
    .select()
    .from(historicoConsultas)
    .where(
      and(
        eq(historicoConsultas.documento, data.cnpj),
        gte(historicoConsultas.createdAt, seissMesesAtras)
      )
    )
    .orderBy(desc(historicoConsultas.createdAt))
    .limit(20);

  if (historicos.length === 0) {
    // Cliente novo: neutro
    detalhes.blocoD.itens.pontualidade = 0;
    detalhes.blocoD.itens.operacoes = 0;
    detalhes.blocoD.itens.atraso = 0;
  } else {
    const totalOps = historicos.length;
    const aprovados = historicos.filter(h => h.classificacao === 'APROVAR').length;
    const rejeitados = historicos.filter(h => h.classificacao === 'REJEITAR').length;
    const bloqueados = historicos.filter(h => h.blocked).length;

    // Pontualidade: proporção de aprovações
    const taxaAprovacao = aprovados / totalOps;
    const taxaRejeicao = rejeitados / totalOps;

    if (taxaAprovacao >= 0.8) {
      detalhes.blocoD.itens.pontualidade = 150;
      fatoresPositivos.push('Excelente histórico de aprovações internas');
    } else if (taxaAprovacao >= 0.5) {
      detalhes.blocoD.itens.pontualidade = 75;
    } else if (taxaRejeicao >= 0.5) {
      // Maioria das operações anteriores foram rejeitadas
      detalhes.blocoD.itens.pontualidade = -100;
      fatoresNegativos.push(`Histórico interno crítico: ${Math.round(taxaRejeicao * 100)}% de rejeições`);
    } else {
      detalhes.blocoD.itens.pontualidade = -50;
      fatoresNegativos.push('Histórico interno com alta taxa de rejeição');
    }

    // Volume de operações
    if (totalOps >= 10) {
      detalhes.blocoD.itens.operacoes = 100;
      fatoresPositivos.push(`Relacionamento ativo (${totalOps} consultas no período)`);
    } else if (totalOps >= 3) {
      detalhes.blocoD.itens.operacoes = 50;
    } else {
      detalhes.blocoD.itens.operacoes = 10;
    }

    // Penalidade por bloqueios recentes
    if (bloqueados > 0) {
      detalhes.blocoD.itens.atraso = -bloqueados * 30;
      fatoresNegativos.push(`${bloqueados} bloqueio(s) automático(s) no histórico`);
    } else {
      detalhes.blocoD.itens.atraso = 50;
    }
  }

  detalhes.blocoD.pontos = sumValues(detalhes.blocoD.itens);
  totalPontos += detalhes.blocoD.pontos;

  const finalScore = Math.max(0, Math.min(1000, totalPontos + 500));

  return { score: finalScore, detalhes, fatoresPositivos, fatoresNegativos, blocked, motivoBlock };
}

export async function calculateScore(data: EnrichedCnpjData): Promise<ScoreResult> {
  const v1 = await calculateScoreV1(data);

  // --- CAMADA 3: ML & V2 SCORING ---
  let scoreV2Result;
  try {
    const macro = await fetchBacenSGS();
    const scoreInput: ScoreV2Input = {
      scoreV1: v1.score,
      renda: data.capitalSocial || 0, // Using Capital Social as proxy for "renda" in CNPJ context for now
      capacidadePagamento: (data.capitalSocial || 0) * 0.1, // Proxy
      uf: data.uf || 'SP',
      macro: {
        selic: macro.selic.value,
        inadimplencia: macro.inadimplenciaPj.value, // Use PJ inadimplencia
        ipca: macro.ipca.value
      },
      apisConsultadas: data.apisConsultadas, // Passando o status das APIs
      dadosDisponiveis: data.dadosDisponiveis
    };
    // Passar o CNPJ para a função V2
    scoreV2Result = await calculateScoreV2(data.cnpj, scoreInput);
  } catch (e) {
    console.error('Error calculating Score V2:', e);
    // Fallback
    scoreV2Result = {
      score: v1.score,
      rating: 'N/A',
      pDefault: 0,
      clusterId: 0,
      projecaoDivida: [],
      percentil: 50,
      analiseRisco: { nivel: 'DESCONHECIDO', fatores: [] },
      // Campos de fallback
      tendenciaRisco: 'ESTAVEL',
      indiceEstabilidade: 0.5,
      nivelConfiancaScore: 0.5,
      impactoMacroNoScore: 0,
      sensibilidadeJuros: 0,
    };
  }

  const finalScore = scoreV2Result.score;

  let classificacao: ScoreResult['classificacao'] = 'ANALISE_MANUAL';
  if (finalScore >= 750) classificacao = 'APROVAR';
  if (finalScore < 500) classificacao = 'REJEITAR';

  return {
    score: finalScore,
    classificacao,
    blocked: v1.blocked,
    motivoBlock: v1.motivoBlock,
    detalhes: v1.detalhes,
    fatoresPositivos: [...v1.fatoresPositivos, ...scoreV2Result.analiseRisco.fatores],
    fatoresNegativos: v1.fatoresNegativos,
    percentilEstimado: `Top ${100 - scoreV2Result.percentil}%`,
    limiteSugerido:
      finalScore >= 900 ? 5000000 :
      finalScore >= 800 ? 3000000 :
      finalScore >= 750 ? 1500000 :
      finalScore >= 700 ? 1000000 :
      finalScore >= 650 ? 500000  :
      finalScore >= 600 ? 300000  :
      finalScore >= 550 ? 150000  :
      finalScore >= 500 ? 75000   :
      finalScore >= 450 ? 30000   : 0,
    // V2 Fields
    rating: scoreV2Result.rating,
    pDefault: scoreV2Result.pDefault,
    clusterId: scoreV2Result.clusterId,
    projecaoDivida: scoreV2Result.projecaoDivida,
    analiseRisco: scoreV2Result.analiseRisco,
    // Integrando novos campos
    tendenciaRisco: scoreV2Result.tendenciaRisco,
    indiceEstabilidade: scoreV2Result.indiceEstabilidade,
  };
}

function sumValues(obj: any): number {
  return Object.values(obj).reduce((a: any, b: any) => a + b, 0) as number;
}
