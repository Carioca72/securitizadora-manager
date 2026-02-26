import { db } from \'../db\';
import { historicoConsultas } from \'../db/schema\';
import { sql, desc, and, gte, eq } from \'drizzle-orm\';

export interface ScoreV2Input {
  scoreV1: number;
  renda: number;
  capacidadePagamento: number;
  comprometimentoRenda?: number;
  uf: string;
  macro: {
    selic: number;
    inadimplencia: number;
    ipca: number;
  };
  apisConsultadas: { nome: string; status: string; }[];
  dadosDisponiveis: boolean;
}

export interface ScoreV2Output {
  score: number;
  rating: string;
  pDefault: number;
  clusterId: number;
  projecaoDivida: { ano: number; valor: number; cenario: \'OTIMISTA\' | \'REALISTA\' | \'PESSIMISTA\' }[];
  percentil: number;
  analiseRisco: { nivel: string; fatores: string[]; };
  fluxoCaixaEstimado: number;
  comprometimentoPercentual: number;
  perfilFinanceiro: string;
  classeApetiteRisco: string;
  acaoSugerida: string;
  // Novos campos (F-26)
  tendenciaRisco: \'MELHORANDO\' | \'ESTAVEL\' | \'PIORANDO\';
  indiceEstabilidade: number; // 0 a 1 (1 = mais estável)
  nivelConfiancaScore: number; // 0 a 1 (1 = mais confiável)
  impactoMacroNoScore: number; // Pontos de score (negativo)
  sensibilidadeJuros: number; // % de mudança na dívida por 1% na Selic
}

// --- Funções de Cálculo para Novos Campos (F-26) ---

async function calculateHistoricalMetrics(documento: string): Promise<{ tendenciaRisco: \'MELHORANDO\' | \'ESTAVEL\' | \'PIORANDO\', indiceEstabilidade: number, historyFound: boolean }> {
  const noventaDiasAtras = new Date();
  noventaDiasAtras.setDate(noventaDiasAtras.getDate() - 90);

  const historico = await db
    .select({
      score: historicoConsultas.score,
      createdAt: historicoConsultas.createdAt
    })
    .from(historicoConsultas)
    .where(and(
      eq(historicoConsultas.documento, documento),
      gte(historicoConsultas.createdAt, noventaDiasAtras)
    ))
    .orderBy(desc(historicoConsultas.createdAt))
    .limit(10);

  if (historico.length < 3) {
    return { tendenciaRisco: \'ESTAVEL\', indiceEstabilidade: 0.5, historyFound: false };
  }

  const scores = historico.map(h => h.score || 0).reverse(); // oldest to newest
  
  // Tendência de Risco (slope simples)
  const n = scores.length;
  const sumX = (n * (n - 1)) / 2;
  const sumY = scores.reduce((a, b) => a + b, 0);
  const sumXY = scores.reduce((s, y, i) => s + i * y, 0);
  const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  
  let tendenciaRisco: \'MELHORANDO\' | \'ESTAVEL\' | \'PIORANDO\' = \'ESTAVEL\';
  if (slope > 5) tendenciaRisco = \'MELHORANDO\'; // Score subindo consistentemente
  if (slope < -5) tendenciaRisco = \'PIORANDO\'; // Score caindo consistentemente

  // Índice de Estabilidade (inverso do coeficiente de variação)
  const mean = sumY / n;
  const stdDev = Math.sqrt(scores.map(x => Math.pow(x - mean, 2)).reduce((a, b) => a + b, 0) / n);
  const coeffVariation = mean > 0 ? stdDev / mean : 1;
  const indiceEstabilidade = Math.max(0, Math.min(1, 1 - coeffVariation)); // 1 = super estável

  return { tendenciaRisco, indiceEstabilidade, historyFound: true };
}

function calculateScoreConfidence(apis: { status: string }[], historyFound: boolean, dadosDisponiveis: boolean): number {
  let confianca = 1.0;
  if (!dadosDisponiveis) confianca -= 0.4;
  if (!historyFound) confianca -= 0.1;
  const erroApiCount = apis.filter(a => a.status === \'erro\').length;
  confianca -= erroApiCount * 0.15;
  return Math.max(0, Math.min(1, confianca));
}


// --- Funções de Score Existentes (sem alteração) ---

function calculatePD(score: number): number {
  const A = 0.99;
  const k = 0.00689;
  const pd = A * Math.exp(-k * score);
  return Math.min(Math.max(pd, 0), 1);
}

function calculateRating(score: number): string {
  if (score >= 900) return \'AAA\';
  if (score >= 800) return \'AA\';
  if (score >= 700) return \'A\';
  if (score >= 600) return \'BBB\';
  if (score >= 500) return \'BB\';
  if (score >= 400) return \'B\';
  if (score >= 300) return \'CCC\';
  if (score >= 200) return \'CC\';
  return \'D\';
}

function determineCluster(score: number, renda: number): number {
  const highIncome = renda > 5000;
  const highScore = score > 600;
  if (highScore && highIncome) return 1;
  if (highScore && !highIncome) return 2;
  if (!highScore && highIncome) return 3;
  return 4;
}

function calculateDebtProjection(capacidade: number, selic: number, ipca: number): any[] {
  const projection = [];
  const rate = (selic / 100) + 0.15;
  let currentCapacity = capacidade;
  for (let i = 1; i <= 15; i++) {
    currentCapacity *= (1 + (ipca / 100) + 0.01);
    const monthlyRate = Math.pow(1 + rate, 1/12) - 1;
    const maxDebt = currentCapacity * ((1 - Math.pow(1 + monthlyRate, -60)) / monthlyRate);
    projection.push({ ano: 2024 + i, valor: Math.round(maxDebt), cenario: \'REALISTA\' });
  }
  return projection;
}

async function calculateRealPercentile(score: number): Promise<number> {
  try {
    const result = await db.select({
      count: sql<number>\`count(*)\`,
      lower: sql<number>\`sum(case when score < ${score} then 1 else 0 end)\`
    }).from(historicoConsultas);
    if (!result[0] || result[0].count === 0) return 50;
    return Math.round((result[0].lower / result[0].count) * 100);
  } catch (e) {
    return 50;
  }
}

// --- Função Principal Atualizada ---

export async function calculateScoreV2(documento: string, input: ScoreV2Input): Promise<ScoreV2Output> {
  const scoreV1 = input.scoreV1;
  let score = scoreV1;

  // Cálculo do Impacto Macro
  let macroPenalty = 0;
  if (input.macro.inadimplencia > 5) macroPenalty += scoreV1 * 0.05;
  if (input.macro.selic > 12) macroPenalty += scoreV1 * 0.02;
  score -= macroPenalty;
  const impactoMacroNoScore = -macroPenalty;
  
  score = Math.round(Math.max(0, Math.min(1000, score)));
  
  // Cálculo de Métricas Históricas e de Confiança
  const { tendenciaRisco, indiceEstabilidade, historyFound } = await calculateHistoricalMetrics(documento);
  const nivelConfiancaScore = calculateScoreConfidence(input.apisConsultadas, historyFound, input.dadosDisponiveis);

  // Cálculo da Sensibilidade a Juros
  const projecaoDivida = calculateDebtProjection(input.capacidadePagamento, input.macro.selic, input.macro.ipca);
  const projecaoDividaJurosAlto = calculateDebtProjection(input.capacidadePagamento, input.macro.selic + 1, input.macro.ipca);
  const avgDivida = projecaoDivida.reduce((s, p) => s + p.valor, 0) / projecaoDivida.length;
  const avgDividaJurosAlto = projecaoDividaJurosAlto.reduce((s, p) => s + p.valor, 0) / projecaoDividaJurosAlto.length;
  const sensibilidadeJuros = avgDivida > 0 ? (avgDividaJurosAlto - avgDivida) / avgDivida : 0;

  // Cálculos existentes
  const rating = calculateRating(score);
  const pDefault = calculatePD(score);
  const clusterId = determineCluster(score, input.renda);
  const percentil = await calculateRealPercentile(score);
  
  const analiseRisco = {
    nivel: score > 700 ? \'BAIXO\' : score > 400 ? \'MEDIO\' : \'ALTO\',
    fatores: [
      input.macro.selic > 10 ? \'Cenário Macro Desafiador\' : \'Cenário Macro Favorável\',
      input.renda > 3000 ? \'Renda Compatível\' : \'Renda Limitada\',
      pDefault < 0.05 ? \'Baixa Prob. de Default\' : \'Risco de Inadimplência Elevado\'
    ]
  };

  const perfilFinanceiro = clusterId === 1 ? \'Prime\' : clusterId === 2 ? \'Saver\' : clusterId === 3 ? \'Spender\' : \'Subprime\';
  const classeApetiteRisco = rating.startsWith(\'A\') ? \'Conservador\' : rating === \'BBB\' || rating === \'BB\' ? \'Moderado\' : \'Restritivo\';
  const acaoSugerida = score >= 700 ? \'Aprovar\' : score >= 500 ? \'Analisar\' : \'Recusar\';

  return {
    score,
    rating,
    pDefault,
    clusterId,
    projecaoDivida,
    percentil,
    analiseRisco,
    fluxoCaixaEstimado: input.capacidadePagamento,
    comprometimentoPercentual: input.comprometimentoRenda || 0,
    perfilFinanceiro,
    classeApetiteRisco,
    acaoSugerida,
    // Novos campos
    tendenciaRisco,
    indiceEstabilidade,
    nivelConfiancaScore,
    impactoMacroNoScore,
    sensibilidadeJuros
  };
}
