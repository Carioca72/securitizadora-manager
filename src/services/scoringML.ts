import { db } from '../db';
import { historicoConsultas } from '../db/schema';
import { sql } from 'drizzle-orm';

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
}

export interface ScoreV2Output {
  score: number;
  rating: string;
  pDefault: number;
  clusterId: number;
  projecaoDivida: { ano: number; valor: number; cenario: 'OTIMISTA' | 'REALISTA' | 'PESSIMISTA' }[];
  percentil: number;
  analiseRisco: {
    nivel: string;
    fatores: string[];
  };
  // New fields for ResultSidebar
  fluxoCaixaEstimado: number;
  comprometimentoPercentual: number;
  perfilFinanceiro: string;
  classeApetiteRisco: string;
  acaoSugerida: string;
}

// Logistic function for PD
function calculatePD(score: number): number {
  // Map 0-1000 to 0-1
  // Score 1000 -> PD ~0.001
  // Score 500 -> PD ~0.05
  // Score 0 -> PD ~0.99
  
  // Using a simplified exponential decay
  // PD = A * e^(-k * score)
  // 0.99 = A * 1 => A = 0.99
  // 0.001 = 0.99 * e^(-k * 1000)
  // ln(0.001/0.99) = -k * 1000
  // -6.89 = -k * 1000 => k = 0.00689
  
  const A = 0.99;
  const k = 0.00689;
  const pd = A * Math.exp(-k * score);
  return Math.min(Math.max(pd, 0), 1);
}

function calculateRating(score: number): string {
  if (score >= 900) return 'AAA';
  if (score >= 800) return 'AA';
  if (score >= 700) return 'A';
  if (score >= 600) return 'BBB';
  if (score >= 500) return 'BB';
  if (score >= 400) return 'B';
  if (score >= 300) return 'CCC';
  if (score >= 200) return 'CC';
  return 'D';
}

function determineCluster(score: number, renda: number): number {
  // Simple heuristic clustering
  // 1: Prime (High Score, High Income)
  // 2: Saver (High Score, Low Income)
  // 3: Spender (Low Score, High Income)
  // 4: Subprime (Low Score, Low Income)
  
  const highIncome = renda > 5000;
  const highScore = score > 600;
  
  if (highScore && highIncome) return 1;
  if (highScore && !highIncome) return 2;
  if (!highScore && highIncome) return 3;
  return 4;
}

function calculateDebtProjection(capacidade: number, selic: number, ipca: number): { ano: number; valor: number; cenario: 'OTIMISTA' | 'REALISTA' | 'PESSIMISTA' }[] {
  const projection = [];
  const spread = 0.15; // 15% spread over Selic
  const rate = (selic / 100) + spread;
  
  // Projection of "Maximum Sustainable Debt"
  // Assuming capacity grows with IPCA + Productivity (1%)
  // And debt cost is Rate
  
  let currentCapacity = capacidade;
  
  for (let i = 1; i <= 15; i++) {
    // Capacity grows
    currentCapacity = currentCapacity * (1 + (ipca/100) + 0.01);
    
    // Max Debt = Capacity / Monthly Payment Factor (approx)
    // Simplified: Max Debt is roughly 30x monthly capacity (conservative) to 60x
    // Let's use a PV formula for a 5-year loan at current rate
    const monthlyRate = Math.pow(1 + rate, 1/12) - 1;
    const months = 60;
    const maxDebt = currentCapacity * ((1 - Math.pow(1 + monthlyRate, -months)) / monthlyRate);
    
    projection.push({
      ano: 2024 + i,
      valor: Math.round(maxDebt),
      cenario: 'REALISTA' as const
    });
  }
  
  return projection;
}

async function calculateRealPercentile(score: number): Promise<number> {
  try {
    const result = await db.select({
      count: sql<number>`count(*)`,
      lower: sql<number>`sum(case when score < ${score} then 1 else 0 end)`
    }).from(historicoConsultas);
    
    if (!result[0] || result[0].count === 0) return 50; // Default
    
    return Math.round((result[0].lower / result[0].count) * 100);
  } catch (e) {
    console.error('Error calculating percentile:', e);
    return 50;
  }
}

function getPerfilFinanceiro(clusterId: number): string {
  switch (clusterId) {
    case 1: return 'Prime (Alta Renda, Baixo Risco)';
    case 2: return 'Saver (Renda Média, Baixo Risco)';
    case 3: return 'Spender (Alta Renda, Risco Moderado)';
    case 4: return 'Subprime (Baixa Renda, Alto Risco)';
    default: return 'Não Classificado';
  }
}

function getClasseApetiteRisco(rating: string): string {
  if (['AAA', 'AA', 'A'].includes(rating)) return 'Conservador';
  if (['BBB', 'BB'].includes(rating)) return 'Moderado';
  return 'Restritivo';
}

function getAcaoSugerida(score: number, pDefault: number): string {
  if (score >= 700 && pDefault < 0.05) return 'Aprovar';
  if (score >= 500 && pDefault < 0.15) return 'Analisar';
  return 'Recusar';
}

export async function calculateScoreV2(input: ScoreV2Input): Promise<ScoreV2Output> {
  // 1. Adjust Score V1 with Macro Indicators
  // High Default Rate -> Lower Score
  // High Selic -> Lower Score (Credit Crunch)
  
  let score = input.scoreV1;
  
  // Macro Adjustment
  if (input.macro.inadimplencia > 5) score *= 0.95; // Penalty for high systemic default
  if (input.macro.selic > 12) score *= 0.98; // Penalty for high interest
  
  score = Math.round(Math.min(1000, Math.max(0, score)));
  
  const rating = calculateRating(score);
  const pDefault = calculatePD(score);
  const clusterId = determineCluster(score, input.renda);
  const percentil = await calculateRealPercentile(score);
  
  const projecaoDivida = calculateDebtProjection(input.capacidadePagamento, input.macro.selic, input.macro.ipca);
  
  const analiseRisco = {
    nivel: score > 700 ? 'BAIXO' : score > 400 ? 'MEDIO' : 'ALTO',
    fatores: [
      input.macro.selic > 10 ? 'Cenário Macro Desafiador (Selic Alta)' : 'Cenário Macro Favorável',
      input.renda > 3000 ? 'Renda Compatível' : 'Renda Limitada',
      pDefault < 0.05 ? 'Baixa Probabilidade de Default' : 'Risco de Inadimplência Elevado'
    ]
  };

  // New Fields Calculation
  const fluxoCaixaEstimado = input.capacidadePagamento; // Simplified proxy
  const comprometimentoPercentual = input.comprometimentoRenda || 0;
  const perfilFinanceiro = getPerfilFinanceiro(clusterId);
  const classeApetiteRisco = getClasseApetiteRisco(rating);
  const acaoSugerida = getAcaoSugerida(score, pDefault);

  return {
    score,
    rating,
    pDefault,
    clusterId,
    projecaoDivida,
    percentil,
    analiseRisco,
    fluxoCaixaEstimado,
    comprometimentoPercentual,
    perfilFinanceiro,
    classeApetiteRisco,
    acaoSugerida
  };
}
