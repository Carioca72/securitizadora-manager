export interface RatingResult {
  rating: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC' | 'CC' | 'C' | 'D';
  pdEstimada: number;      // Probabilidade de Default (%)
  taxaSugerida: number;    // Taxa de desconto sugerida (% a.m.)
  prazoMaximoDias: number; // Prazo máximo recomendado para a operação
  perspectiva: 'ESTAVEL' | 'POSITIVA' | 'NEGATIVA';
  descricao: string;       // Texto explicativo
}

export function scoreParaRating(score: number, blocked: boolean): RatingResult {
  if (blocked || score === 0) return { rating: 'D', pdEstimada: 95, taxaSugerida: 0, prazoMaximoDias: 0, perspectiva: 'NEGATIVA', descricao: 'Default — operação bloqueada' };
  if (score >= 950) return { rating: 'AAA', pdEstimada: 0.1, taxaSugerida: 1.2, prazoMaximoDias: 360, perspectiva: 'ESTAVEL', descricao: 'Qualidade excepcional de crédito' };
  if (score >= 900) return { rating: 'AA',  pdEstimada: 0.3, taxaSugerida: 1.5, prazoMaximoDias: 270, perspectiva: 'ESTAVEL', descricao: 'Qualidade muito alta' };
  if (score >= 850) return { rating: 'A',   pdEstimada: 0.7, taxaSugerida: 1.8, prazoMaximoDias: 180, perspectiva: 'ESTAVEL', descricao: 'Qualidade alta' };
  if (score >= 800) return { rating: 'BBB', pdEstimada: 1.5, taxaSugerida: 2.2, prazoMaximoDias: 120, perspectiva: 'ESTAVEL', descricao: 'Grau de investimento' };
  if (score >= 750) return { rating: 'BB',  pdEstimada: 3.0, taxaSugerida: 2.8, prazoMaximoDias: 90,  perspectiva: 'ESTAVEL', descricao: 'Grau especulativo baixo' };
  if (score >= 700) return { rating: 'B',   pdEstimada: 5.5, taxaSugerida: 3.5, prazoMaximoDias: 60,  perspectiva: 'NEGATIVA', descricao: 'Especulativo' };
  if (score >= 600) return { rating: 'CCC', pdEstimada: 10,  taxaSugerida: 4.5, prazoMaximoDias: 30,  perspectiva: 'NEGATIVA', descricao: 'Substancialmente especulativo' };
  if (score >= 500) return { rating: 'CC',  pdEstimada: 20,  taxaSugerida: 6.0, prazoMaximoDias: 30,  perspectiva: 'NEGATIVA', descricao: 'Alto risco de default' };
  return { rating: 'C', pdEstimada: 40, taxaSugerida: 0, prazoMaximoDias: 0, perspectiva: 'NEGATIVA', descricao: 'Default iminente — análise manual' };
}
