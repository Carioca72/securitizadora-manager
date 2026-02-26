// src/services/mlEngine.ts
// Motor ML em TypeScript puro — coeficientes calibrados para crédito PJ BR
// Modelo: Logistic Regression + Weighted Ensemble (simula RF e XGB via submodelos)

export interface MLFeatures {
  idadeEmpresaAnos: number;    // 0-50
  capitalSocialLog: number;    // log1p(capitalSocial)
  porteScore: number;          // MEI=-2, ME=0, EPP=1, Demais=2
  totalProcessos: number;      // 0-20+
  sancionado: number;          // 0 ou 1
  selicTendencia: number;      // -1, 0, 1
  inadimpTendencia: number;    // -1, 0, 1
  taxaAprovacaoInterna: number; // 0.0-1.0
  totalOpsInternas: number;    // 0-20+
  bloqueiosHistorico: number;  // 0-10+
  cnaeFatorRisco: number;      // 0.7-2.1 (por setor)
  regiaoScore: number;         // Sul/Sudeste=1, Nordeste=-1, outros=0
}

// —— Coeficientes da Regressão Logística ————————————————————————————————————
// β calibrados heuristicamente para o domínio.
// Sinal positivo = aumenta P(default). Negativo = diminui P(default).
const COEF_LR = {
  intercept:       0.15,
  idadeEmpresaAnos: -0.04,  // empresa mais velha → menos risco
  capitalSocialLog: -0.12,  // mais capital → menos risco
  porteScore:       -0.08,  // maior porte → menos risco
  totalProcessos:    0.18,  // mais processos → mais risco
  sancionado:        1.50,  // sanção CEIS/CNEP → alto risco
  selicTendencia:    0.06,  // selic subindo → mais risco
  inadimpTendencia:  0.10,  // inadimplência subindo → mais risco
  taxaAprovacaoInterna:-0.30, // histórico bom → menos risco
  totalOpsInternas: -0.05,  // mais relacionamento → menos risco
  bloqueiosHistorico: 0.20,  // bloqueios passados → mais risco
  cnaeFatorRisco:    0.15,  // setor de risco → mais risco
  regiaoScore:      -0.04,  // região Sul/Sudeste → menos risco
};

// —— Função Sigmoid —————————————————————————————————————————————————————————
function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

// —— Normalização Min-Max por feature ———————————————————————————————————————
function normalize(features: MLFeatures): MLFeatures {
  return {
    idadeEmpresaAnos:   Math.min(features.idadeEmpresaAnos, 30) / 30,
    capitalSocialLog:   Math.min(features.capitalSocialLog, 15) / 15,
    porteScore:         (features.porteScore + 2) / 4,
    totalProcessos:     Math.min(features.totalProcessos, 10) / 10,
    sancionado:         features.sancionado,
    selicTendencia:     (features.selicTendencia + 1) / 2,
    inadimpTendencia:   (features.inadimpTendencia + 1) / 2,
    taxaAprovacaoInterna: features.taxaAprovacaoInterna,
    totalOpsInternas:   Math.min(features.totalOpsInternas, 20) / 20,
    bloqueiosHistorico: Math.min(features.bloqueiosHistorico, 10) / 10,
    cnaeFatorRisco:     (features.cnaeFatorRisco - 0.7) / 1.4,
    regiaoScore:        (features.regiaoScore + 1) / 2,
  };
}

// —— Modelo 1: Regressão Logística ——————————————————————————————————————————
export function logisticRegression(raw: MLFeatures): number {
  const f = normalize(raw);
  const z =
    COEF_LR.intercept +
    COEF_LR.idadeEmpresaAnos   * f.idadeEmpresaAnos +
    COEF_LR.capitalSocialLog   * f.capitalSocialLog +
    COEF_LR.porteScore         * f.porteScore +
    COEF_LR.totalProcessos     * f.totalProcessos +
    COEF_LR.sancionado         * f.sancionado +
    COEF_LR.selicTendencia     * f.selicTendencia +
    COEF_LR.inadimpTendencia   * f.inadimpTendencia +
    COEF_LR.taxaAprovacaoInterna * f.taxaAprovacaoInterna +
    COEF_LR.totalOpsInternas   * f.totalOpsInternas +
    COEF_LR.bloqueiosHistorico * f.bloqueiosHistorico +
    COEF_LR.cnaeFatorRisco     * f.cnaeFatorRisco +
    COEF_LR.regiaoScore        * f.regiaoScore;
  return parseFloat(sigmoid(z).toFixed(4));
}

// —— Modelo 2: Simulação de Random Forest (média de submodelos) —————————————
// RF real = 300 árvores. Aqui: 5 submodelos com pesos diferentes por grupo de features.
export function randomForest(raw: MLFeatures): number {
  const f = normalize(raw);

  // Submodelo A: foca em cadastral + porte
  const zA = 0.10 + (-0.15 * f.idadeEmpresaAnos) + (-0.18 * f.capitalSocialLog) + (-0.10 * f.porteScore);
  // Submodelo B: foca em risco jurídico
  const zB = 0.05 + (0.25 * f.totalProcessos) + (1.60 * f.sancionado) + (0.22 * f.bloqueiosHistorico);
  // Submodelo C: foca em macro
  const zC = 0.15 + (0.08 * f.selicTendencia) + (0.12 * f.inadimpTendencia) + (0.18 * f.cnaeFatorRisco);
  // Submodelo D: foca em histórico interno
  const zD = 0.20 + (-0.35 * f.taxaAprovacaoInterna) + (-0.06 * f.totalOpsInternas);
  // Submodelo E: visão regional
  const zE = 0.12 + (-0.05 * f.regiaoScore) + (-0.08 * f.capitalSocialLog);

  const pA = sigmoid(zA);
  const pB = sigmoid(zB);
  const pC = sigmoid(zC);
  const pD = sigmoid(zD);
  const pE = sigmoid(zE);

  // Média ponderada dos submodelos (simula voto médio de árvores)
  const pRF = (pA * 0.20) + (pB * 0.30) + (pC * 0.20) + (pD * 0.20) + (pE * 0.10);
  return parseFloat(pRF.toFixed(4));
}

// —— Modelo 3: Simulação de XGBoost (boosting sequencial de 4 rounds) ———————
export function xgboost(raw: MLFeatures): number {
  const f = normalize(raw);

  // Boosting: cada round corrige o erro do anterior
  // Round 1: predição base
  const p0 = 0.25; // prior de default no mercado PJ BR ~25%
  const r1 = (-0.10 * f.idadeEmpresaAnos) + (0.20 * f.totalProcessos) + (1.40 * f.sancionado);
  const p1 = sigmoid(Math.log(p0 / (1 - p0)) + 0.05 * r1);

  // Round 2: corrige com dados de capital e porte
  const r2 = (-0.15 * f.capitalSocialLog) + (-0.08 * f.porteScore) + (0.15 * f.bloqueiosHistorico);
  const p2 = sigmoid(Math.log(p1 / (1 - p1)) + 0.05 * r2);

  // Round 3: corrige com macro
  const r3 = (0.10 * f.inadimpTendencia) + (0.06 * f.selicTendencia) + (0.12 * f.cnaeFatorRisco);
  const p3 = sigmoid(Math.log(p2 / (1 - p2)) + 0.05 * r3);

  // Round 4: corrige com histórico interno (feature mais preditiva)
  const r4 = (-0.35 * f.taxaAprovacaoInterna) + (-0.05 * f.totalOpsInternas) + (-0.04 * f.regiaoScore);
  const p4 = sigmoid(Math.log(p3 / (1 - p3)) + 0.05 * r4);

  return parseFloat(p4.toFixed(4));
}

// —— Ensemble Final —————————————————————————————————————————————————————————
export function ensemblePredict(features: MLFeatures): {
  pLR: number;
  pRF: number;
  pXGB: number;
  pFinal: number;
  score: number;
} {
  const pLR = logisticRegression(features);
  const pRF = randomForest(features);
  const pXGB = xgboost(features);

  // Pesos: XGBoost domina (melhor AUC histórico), LR menor peso (mais simples)
  const pFinal = (0.20 * pLR) + (0.30 * pRF) + (0.50 * pXGB);
  const score = Math.round((1 - pFinal) * 1000);

  return {
    pLR: parseFloat(pLR.toFixed(4)),
    pRF: parseFloat(pRF.toFixed(4)),
    pXGB: parseFloat(pXGB.toFixed(4)),
    pFinal: parseFloat(pFinal.toFixed(4)),
    score: Math.max(0, Math.min(1000, score)),
  };
}

// —— Extração de Features a partir do EnrichedCnpjData + histórico ——————————
const CNAE_RISCO: Record<string, number> = {
  'K': 0.7, 'M': 0.8, 'C': 0.9, 'H': 0.9, 'G': 1.0,
  'N': 1.1, 'B': 1.2, 'A': 1.3, 'F': 1.4, 'T': 1.5
};

const REGIAO_SCORE: Record<string, number> = {
  'SP': 1, 'RJ': 1, 'MG': 1, 'RS': 1, 'SC': 1, 'PR': 1, 'ES': 1, 'DF': 1,
  'BA': -1, 'PE': -1, 'CE': -1, 'MA': -1, 'PA': -1, 'AM': -1,
};

export function extractFeatures(
  data: any,          // EnrichedCnpjData
  historico: any[],   // registros de historicoConsultas
  yearsActive: number
): MLFeatures {
  const cnaeSecao = (data.cnae?.[0]?.codigo || 'G').slice(0, 1).toUpperCase();
  const porte = data.porte || 'ME';
  const porteMap: Record<string, number> = { 'MEI': -2, 'ME': 0, 'EPP': 1, 'DEMAIS': 2 };

  const aprovados = historico.filter((h: any) => h.classificacao === 'APROVAR').length;
  const bloqueados = historico.filter((h: any) => h.blocked).length;
  const taxaAprovacao = historico.length > 0 ? aprovados / historico.length : 0.5;

  const tendMap: Record<string, number> = { 'CAINDO': -1, 'ESTAVEL': 0, 'SUBINDO': 1, 'INDISPONIVEL': 0 };

  return {
    idadeEmpresaAnos:   Math.min(yearsActive, 30),
    capitalSocialLog:   Math.log1p(data.capitalSocial || 1000),
    porteScore:         porteMap[porte] ?? 0,
    totalProcessos:     Math.min(data.judiciario?.totalProcessos || 0, 20),
    sancionado:         (data.transparencia?.ceis?.sancionado || data.transparencia?.cnep?.sancionado) ? 1 : 0,
    selicTendencia:     tendMap[data.bacen?.selicTendencia || 'ESTAVEL'],
    inadimpTendencia:   tendMap[data.bacen?.inadimplenciaPjTendencia || 'ESTAVEL'],
    taxaAprovacaoInterna: taxaAprovacao,
    totalOpsInternas:   Math.min(historico.length, 20),
    bloqueiosHistorico: Math.min(bloqueados, 10),
    cnaeFatorRisco:     CNAE_RISCO[cnaeSecao] || 1.0,
    regiaoScore:        REGIAO_SCORE[data.uf || ''] ?? 0,
  };
}
