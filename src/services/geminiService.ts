import { GoogleGenAI } from '@google/genai';
import { EnrichedCnpjData, CpfData } from './dataAggregator';
import { ScoreResult } from './scoring';
import { ScoreResultCpf } from './scoringCpf';
import { RatingResult } from './ratingScale';

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// Fallback logic for models
const PRIMARY_MODEL = 'gemini-2.0-flash';
const FALLBACK_MODEL = 'gemini-1.5-flash';

function sanitizeNumber(value: any): number | string {
  const num = Number(value);
  return Number.isFinite(num) ? num : 'N/A';
}

async function generateContentWithFallback(prompt: string, config?: any): Promise<string> {
  if (!ai) return "Erro: Chave API do Gemini não configurada.";
  
  try {
    const response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: prompt,
      ...config
    });
    return response.text || "";
  } catch (error) {
    console.warn(`[GeminiService] Primary model ${PRIMARY_MODEL} failed, trying fallback...`, error);
    try {
      const response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: prompt,
        ...config
      });
      return response.text || "";
    } catch (fallbackError) {
      console.error(`[GeminiService] Fallback model ${FALLBACK_MODEL} also failed.`, fallbackError);
      return "Não foi possível gerar o conteúdo com IA.";
    }
  }
}

export async function generateScoreJustification(cnpj: string, score: ScoreResult, data: EnrichedCnpjData, rating?: RatingResult): Promise<string> {
  const macro = (data as any).macro || {};
  
  const prompt = `
    Você é um analista de crédito sênior de uma securitizadora brasileira.
    Empresa: ${data.razaoSocial} (CNPJ: ${cnpj})
    Decisão: ${score.classificacao} | Score: ${score.score}/1000
    Rating de Crédito: ${rating ? `${rating.rating} | PD: ${rating.pdEstimada}% | Taxa: ${rating.taxaSugerida}% a.m. | Prazo: ${rating.prazoMaximoDias} dias` : 'Ver score'}
    Dados: ${JSON.stringify({
      abertura: data.dataAbertura,
      capital: sanitizeNumber(data.capitalSocial),
      porte: data.porte,
      natureza: data.naturezaJuridica,
      situacao: data.situacao,
      municipio: data.municipio,
      uf: data.uf
    })}
    Contexto Macroeconômico:
    - Selic: ${sanitizeNumber(macro.selic)}%
    - IPCA: ${sanitizeNumber(macro.ipca)}%
    - Inadimplência PJ: ${sanitizeNumber(macro.inadimplenciaPj)}%
    
    Breakdown do score: ${JSON.stringify(score.detalhes)}
    Fatores positivos: ${score.fatoresPositivos.join(', ')}
    Fatores negativos: ${score.fatoresNegativos.join(', ')}
    
    Escreva um parecer técnico CONCISO em 3 parágrafos:
    1. Perfil e histórico da empresa
    2. Principais fatores de risco e conformidade identificados (considere o cenário macro)
    3. Recomendação final com rating ${rating?.rating || 'calculado'}, taxa de desconto de ${rating?.taxaSugerida || 'X'}% a.m., prazo máximo de ${rating?.prazoMaximoDias || 'X'} dias e limite de exposição de R$ ${(score.limiteSugerido || 0).toLocaleString('pt-BR')}.
    Use linguagem técnica financeira brasileira. Seja objetivo e assertivo.

    **INSTRUÇÃO CRÍTICA DE CONSISTÊNCIA ESTATÍSTICA:**
    O rating calculado pelo modelo quantitativo é **${rating?.rating || score.rating || 'N/A'}** com probabilidade de default de **${((score.pDefault || 0) * 100).toFixed(2)}%**.
    SUA CONCLUSÃO E RECOMENDAÇÃO DEVEM SER OBRIGATORIAMENTE COERENTES COM ESSES VALORES.
    - Se rating for AAA, AA ou A: recomendação deve ser FAVORÁVEL.
    - Se rating for BBB ou BB: recomendação deve mencionar monitoramento e condicionantes.
    - Se rating for B, CCC, CC ou C: recomendação deve ser RESTRITIVA com justificativa.
    - Se rating for D: recomendação deve ser REJEIÇÃO com justificativa técnica.
    NUNCA gere uma recomendação otimista para um rating abaixo de BB.
    NUNCA gere uma recomendação pessimista para um rating AAA ou AA sem evidência nos dados fornecidos.
    `;

  return generateContentWithFallback(prompt);
}

export async function generateScoreJustificationCpf(cpf: string, score: ScoreResultCpf, data: CpfData, projecao?: {ano: number, valor: number}[], macro?: any): Promise<string> {
  const prompt = `
    Você é um analista de crédito sênior de uma securitizadora brasileira, especialista em análise de risco para pessoas físicas. Sua tarefa é gerar um relatório de crédito COMPLETO, técnico e visualmente rico em formato Markdown, utilizando todos os dados fornecidos.
    
    **OBJETIVO:** Elaborar um Parecer de Crédito (Credit Opinion) para a Pessoa Física avaliada, detalhando sua situação financeira, riscos e recomendação, com foco em clareza e dados acionáveis.

    **DADOS DE ENTRADA (JSON):**
    {
      "cpf": "${cpf}",
      "nome": "${data.nome || 'Não Identificado'}",
      "score": {
        "score": ${sanitizeNumber(score.score)},
        "classificacao": "${score.classificacao}",
        "blocked": ${score.blocked},
        "motivoBlock": "${score.motivoBlock || ''}",
        "detalhes": ${JSON.stringify(score.detalhes)},
        "fatoresPositivos": ${JSON.stringify(score.fatoresPositivos)},
        "fatoresNegativos": ${JSON.stringify(score.fatoresNegativos)},
        "percentilEstimado": "${score.percentilEstimado}",
        "ratingFinanceiro": "${score.ratingFinanceiro}",
        "limiteSugerido": ${sanitizeNumber(score.limiteSugerido)},
        "pDefault": ${sanitizeNumber(score.pDefault)},
        "perfilFinanceiro": "${score.perfilFinanceiro || 'N/A'}",
        "classeApetiteRisco": "${score.classeApetiteRisco || 'N/A'}",
        "acaoSugerida": "${score.acaoSugerida || 'N/A'}"
      },
      "dadosCompletos": {
        "valido": ${data.valido},
        "dadosDisponiveis": ${data.dadosDisponiveis},
        "situacao": "${data.situacao || ''}",
        "nascimento": "${data.nascimento || ''}",
        "ceis": { "sancionado": ${data.ceis?.sancionado || false}, "registros": [] },
        "judiciario": { "totalProcessos": ${sanitizeNumber(data.judiciario?.totalProcessos)}, "tipos": [] },
        "inadimplenciaPf": { "valor": ${sanitizeNumber(data.inadimplenciaPf?.valor)}, "tendencia": "${data.inadimplenciaPf?.tendencia || 'N/A'}" },
        "rendaPresumida": ${sanitizeNumber(data.rendaPresumida)},
        "capacidadePagamento": ${sanitizeNumber(data.capacidadePagamento)},
        "comprometimentoRenda": ${sanitizeNumber(data.comprometimentoRenda)},
        "protestos": { "existe": ${data.protestos?.existe || false}, "quantidade": ${sanitizeNumber(data.protestos?.quantidade)}, "detalhes": [] },
        "scr": { "dadosDisponiveis": ${data.scr?.dadosDisponiveis || false}, "scoreSCR": ${sanitizeNumber(data.scr?.scoreSCR)}, "historico": [] },
        "pontualidadePagamento": ${sanitizeNumber(data.pontualidadePagamento)}
      },
      "projeçãoEndividamento": ${JSON.stringify(projecao || [])},
      "cenarioMacroeconomico": {
        "selicMeta": ${sanitizeNumber(macro?.selic?.value)},
        "ipcaAcumulado": ${sanitizeNumber(macro?.ipca?.value)},
        "inadimplenciaSistemicaPF": ${sanitizeNumber(macro?.inadimplenciaPf?.value)},
        "dolarComercial": ${sanitizeNumber(macro?.dolar?.value)},
        "fonteIndicadores": "BACEN_SGS"
      }
    }

    **INSTRUÇÕES PARA A GERAÇÃO DO RELATÓRIO:**
    1. **Estrutura do Relatório (Markdown):** O relatório deve ser dividido nas seguintes seções, utilizando títulos de nível 2 (##).
       - ## 1. Sumário Executivo
       - ## 2. Identificação e Dados Cadastrais
       - ## 3. Análise de Indicadores Econômicos e Financeiros
       - ## 4. Avaliação de Risco e Modelos Estatísticos
       - ## 5. Histórico de Crédito e Compliance
       - ## 6. Recomendação Final e Condições Sugeridas
       - ## 7. Disclaimer Legal

    2. **Conteúdo Detalhado por Seção:**
       - **Sumário Executivo:** Resumo conciso, Score, Rating (AAA-C), Decisão Sugerida. Mencione o Perfil Financeiro (${score.perfilFinanceiro}).
       - **Identificação:** Dados básicos e situação cadastral.
       - **Indicadores Econômicos:** Renda Presumida, Capacidade, Comprometimento. Incluir gráfico de projeção de endividamento (use sintaxe \`\`\`chart type: line ...\`\`\`).
       - **Avaliação de Risco:** Percentil, Rating, Tendência Macro, SCR Agregado. Incluir gráfico de radar (use sintaxe \`\`\`chart type: radar ...\`\`\`).
       - **Histórico e Compliance:** Protestos, CEIS, Pontualidade.
       - **Recomendação Final:** Decisão (${score.acaoSugerida}), Limite Sugerido, Taxa.
       - **Disclaimer:** Texto padrão.

    3. **Formatação:** Use Markdown rico (negrito, tabelas). Para gráficos, use blocos de código \`chart\` com JSON compatível com Chart.js/Recharts (estrutura simplificada: type, data: { labels, datasets }).

    4. **Linguagem:** Técnica financeira brasileira, objetiva e assertiva.

    **INSTRUÇÃO CRÍTICA DE CONSISTÊNCIA ESTATÍSTICA:**
    O rating calculado pelo modelo quantitativo é **${score.ratingFinanceiro}** com probabilidade de default de **${((score.pDefault || 0) * 100).toFixed(2)}%**.
    SUA CONCLUSÃO E RECOMENDAÇÃO DEVEM SER OBRIGATORIAMENTE COERENTES COM ESSES VALORES.
    - Se rating for AAA, AA ou A: recomendação deve ser FAVORÁVEL.
    - Se rating for BBB ou BB: recomendação deve mencionar monitoramento e condicionantes.
    - Se rating for B, CCC, CC ou C: recomendação deve ser RESTRITIVA com justificativa.
    - Se rating for D: recomendação deve ser REJEIÇÃO com justificativa técnica.
    NUNCA gere uma recomendação otimista para um rating abaixo de BB.
    NUNCA gere uma recomendação pessimista para um rating AAA ou AA sem evidência nos dados fornecidos.
    `;

  return generateContentWithFallback(prompt);
}

export async function generateDetailedReport(cnpj: string, data: EnrichedCnpjData, score: ScoreResult): Promise<string> {
  const macro = (data as any).macro || {};

  // Payload compacto: apenas campos relevantes para análise narrativa
  const dadosCompactos = {
    empresa: {
      razaoSocial: data.razaoSocial,
      cnpj,
      dataAbertura: data.dataAbertura,
      situacao: data.situacao,
      porte: data.porte,
      capitalSocial: sanitizeNumber(data.capitalSocial),
      naturezaJuridica: data.naturezaJuridica,
      uf: data.uf,
      municipio: data.municipio,
      cnaePrincipal: data.cnae?.[0]?.descricao || 'N/I',
      totalSocios: data.qsa?.length || 0,
      regimeSimples: data.simples?.optante,
      regimeMEI: data.mei?.optante,
    },
    riscoJuridico: {
      totalProcessos: sanitizeNumber(data.judiciario?.totalProcessos),
      tiposProcesso: data.judiciario?.tipos?.slice(0, 5) || [], // máx 5
      ceisSancionado: data.transparencia?.ceis?.sancionado,
      cnepSancionado: data.transparencia?.cnep?.sancionado,
    },
    macroeconomia: {
      selic: sanitizeNumber(macro.selic),
      ipca: sanitizeNumber(macro.ipca),
      inadimplenciaPj: sanitizeNumber(macro.inadimplenciaPj),
      dolar: sanitizeNumber(macro.dolar),
      selicTendencia: data.bacen?.selicTendencia,
      inadimplenciaPjTendencia: data.bacen?.inadimplenciaPjTendencia,
    },
    score: {
      total: sanitizeNumber(score.score),
      classificacao: score.classificacao,
      limiteSugerido: sanitizeNumber(score.limiteSugerido),
      fatoresPositivos: score.fatoresPositivos,
      fatoresNegativos: score.fatoresNegativos,
      blocoA: score.detalhes.blocoA.pontos,
      blocoB: score.detalhes.blocoB.pontos,
      blocoC: score.detalhes.blocoC.pontos,
      blocoD: score.detalhes.blocoD.pontos,
      rating: score.rating,
      pDefault: sanitizeNumber(score.pDefault),
      projecaoDivida: score.projecaoDivida
    }
  };

  const prompt = `
    Você é analista sênior de crédito de securitizadora brasileira. Gere relatório completo em Markdown.
    Empresa: ${data.razaoSocial} (CNPJ: ${cnpj})
    
    DADOS:
    ${JSON.stringify(dadosCompactos, null, 2)}

    ESTRUTURA OBRIGATÓRIA (10 seções):
    ## 1. SUMÁRIO EXECUTIVO
    ## 2. IDENTIFICAÇÃO E DADOS CADASTRAIS
    ## 3. ANÁLISE DE CAPACIDADE FINANCEIRA
    ## 4. ANÁLISE JURÍDICA E COMPLIANCE
    ## 5. CONTEXTO MACROECONÔMICO
       - Analise o impacto da Selic (${sanitizeNumber(macro.selic)}%) e Inadimplência PJ (${sanitizeNumber(macro.inadimplenciaPj)}%) no setor da empresa.
    ## 6. HISTÓRICO DE RELACIONAMENTO
    ## 7. MODELO DE SCORING (tabela com pontuação dos blocos A/B/C/D)
    ## 8. FATORES DE RISCO E MITIGAÇÃO
    ## 9. RECOMENDAÇÃO FINAL E CONDIÇÕES SUGERIDAS
    ## 10. DISCLAIMER LEGAL

    Use linguagem técnica financeira brasileira. Seja objetivo. Máximo 600 palavras.

    **INSTRUÇÃO CRÍTICA DE CONSISTÊNCIA ESTATÍSTICA:**
    O rating calculado pelo modelo quantitativo é **${score.rating || 'N/A'}** com probabilidade de default de **${((score.pDefault || 0) * 100).toFixed(2)}%**.
    SUA CONCLUSÃO E RECOMENDAÇÃO DEVEM SER OBRIGATORIAMENTE COERENTES COM ESSES VALORES.
    - Se rating for AAA, AA ou A: recomendação deve ser FAVORÁVEL.
    - Se rating for BBB ou BB: recomendação deve mencionar monitoramento e condicionantes.
    - Se rating for B, CCC, CC ou C: recomendação deve ser RESTRITIVA com justificativa.
    - Se rating for D: recomendação deve ser REJEIÇÃO com justificativa técnica.
    NUNCA gere uma recomendação otimista para um rating abaixo de BB.
    NUNCA gere uma recomendação pessimista para um rating AAA ou AA sem evidência nos dados fornecidos.
    `;

  return generateContentWithFallback(prompt, { generationConfig: { temperature: 0.2, maxOutputTokens: 1024 } });
}
