import { UnifiedConsultationResult, ConsultStatus, ProviderResult } from '../integrations/base/types';
import { calculateScoreV2 } from '../services/scoringML';
import { estimateIncomeReal, fetchBacenSGS } from '../services/economicIndicators';
import { calculateScoreV1 as calculateScoreV1Cpf } from '../services/scoringCpf';
import { calculateScoreV1 as calculateScoreV1Cnpj } from '../services/scoring';
import { CpfData, EnrichedCnpjData } from '../services/dataAggregator';

export class DataEnrichmentPipeline {
  static async process(
    document: string,
    type: 'CPF' | 'CNPJ',
    results: ProviderResult<any>[],
    startTime: number
  ): Promise<UnifiedConsultationResult> {
    const successfulResults = results.filter((r) => r.success && r.data);
    const failedResults = results.filter((r) => !r.success);

    const sources = successfulResults.map((r) => r.source);
    const payloadBruto = successfulResults.reduce((acc, r) => ({ ...acc, [r.source]: r.data }), {});

    // Merge strategy: First source wins for conflicting fields (assuming order reflects priority)
    let finalData: any = {};
    for (const result of successfulResults) {
      finalData = { ...finalData, ...result.data };
    }

    // Calculate reliability score
    let scoreConfiabilidade = 0;
    if (sources.includes('Serpro') || sources.includes('ReceitaWS')) scoreConfiabilidade += 50;
    if (sources.includes('BrasilAPI')) scoreConfiabilidade += 30;
    if (sources.includes('BureauPrivado')) scoreConfiabilidade += 40;
    if (sources.length > 1) scoreConfiabilidade += 10;
    scoreConfiabilidade = Math.min(scoreConfiabilidade, 100);

    let status = ConsultStatus.FAILED;
    if (successfulResults.length > 0) {
      status = failedResults.length === 0 ? ConsultStatus.SUCCESS : ConsultStatus.PARTIAL;
    }

    // Normalization
    const nome = finalData.nome || finalData.razao_social || finalData.name;
    const situacao = finalData.situacao || finalData.situacao_cadastral;
    const uf = finalData.uf || finalData.estado || 'SP'; // Default to SP if missing

    // --- ENRICHMENT & ML SCORING ---
    let mlData: any = {};
    let macroIndicadores: any = {};
    let origemDados: any = {};

    try {
      // 1. Macro Indicators
      const macro = await fetchBacenSGS();
      macroIndicadores = macro;
      origemDados['macro'] = macro.source === 'BACEN_SGS' ? 'REAL' : 'ESTIMADO';

      // 2. Income Estimation (CPF only)
      let renda = 0;
      let capacidade = 0;
      
      if (type === 'CPF') {
        const incomeResult = await estimateIncomeReal(uf);
        renda = incomeResult.value;
        capacidade = Math.round(renda * 0.3);
        origemDados['renda'] = incomeResult.source === 'IBGE_PNAD' ? 'REAL' : 'ESTIMADO';
      } else {
        // For CNPJ, estimate based on Capital Social or other metrics (simplified)
        renda = (finalData.capital_social || finalData.capitalSocial || 0) * 0.05; // 5% monthly return on capital?
        capacidade = renda * 0.5;
        origemDados['renda'] = 'INFERIDO';
      }

      // 3. Score V1 Calculation
      let scoreV1 = 500;
      try {
        if (type === 'CPF') {
            // Ensure finalData has necessary fields for CpfData
            const cpfData = { ...finalData, rendaPresumida: renda, capacidadePagamento: capacidade, valido: true, dadosDisponiveis: true } as CpfData;
            const v1Result = await calculateScoreV1Cpf(cpfData);
            scoreV1 = v1Result.score;
        } else {
            const cnpjData = { ...finalData, capitalSocial: finalData.capital_social || finalData.capitalSocial || 0, uf } as EnrichedCnpjData;
            const v1Result = await calculateScoreV1Cnpj(cnpjData);
            scoreV1 = v1Result.score;
        }
      } catch (v1Error) {
        console.warn('Error calculating V1 score, using default:', v1Error);
      }

      // 4. Score V2
      const scoreInput = {
        scoreV1,
        renda,
        capacidadePagamento: capacidade,
        uf,
        macro: {
          selic: macro.selic.value,
          inadimplencia: type === 'CPF' ? macro.inadimplenciaPf.value : macro.inadimplenciaPj.value,
          ipca: macro.ipca.value
        }
      };

      const scoreResult = await calculateScoreV2(scoreInput);
      mlData = scoreResult;

    } catch (e) {
      console.error('Enrichment Error:', e);
      // Fallback for ML data
    }

    return {
      document,
      documentType: type,
      nomeCompleto: nome ? nome.toUpperCase().trim() : undefined,
      situacaoCadastral: situacao ? situacao.toUpperCase().trim() : undefined,
      endereco: finalData.endereco || {
        logradouro: finalData.logradouro,
        numero: finalData.numero,
        bairro: finalData.bairro,
        cidade: finalData.municipio || finalData.cidade,
        uf: finalData.uf,
        cep: finalData.cep,
      },
      scoreConfiabilidade,
      fontesUtilizadas: sources,
      tempoTotalProcessamento: Date.now() - startTime,
      status,
      payloadBruto,
      // ML Fields
      rating: mlData.rating,
      pDefault: mlData.pDefault,
      clusterId: mlData.clusterId,
      analiseRisco: mlData.analiseRisco,
      projecaoDivida: mlData.projecaoDivida,
      macroIndicadores,
      origemDados
    };
  }
}
