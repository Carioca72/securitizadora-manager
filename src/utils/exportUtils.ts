import * as XLSX from 'xlsx';
import Papa from 'papaparse';

export const normalizeData = (rawData: any) => {
  if (!rawData || !rawData.data || !rawData.score) return {};

  return {
    documento: rawData.data.cpf || rawData.data.cnpj,
    tipo: rawData.data.cpf ? 'CPF' : 'CNPJ',
    nome_razao_social: rawData.data.nome || rawData.data.razaoSocial,
    situacao: rawData.data.situacao,
    data_abertura_nascimento: rawData.data.nascimento || rawData.data.dataAbertura,
    municipio: rawData.data.municipio,
    uf: rawData.data.uf,
    score: rawData.score.score,
    rating: rawData.score.rating || rawData.score.ratingFinanceiro,
    classificacao: rawData.score.classificacao,
    probabilidade_default_pct: rawData.score.pDefault,
    percentil: rawData.score.percentilEstimado,
    cluster_id: rawData.score.clusterId,
    renda_presumida: rawData.data.rendaPresumida || rawData.data.capitalSocial,
    capacidade_pagamento: rawData.data.capacidadePagamento,
    comprometimento_renda_pct: rawData.data.comprometimentoRenda,
    limite_sugerido: rawData.score.limiteSugerido,
    taxa_sugerida_am: 0, 
    prazo_maximo_dias: 0, 
    ceis_sancionado: rawData.data.ceis?.sancionado,
    cnep_sancionado: rawData.data.transparencia?.cnep?.sancionado,
    total_processos: rawData.data.judiciario?.totalProcessos,
    protestos_existe: rawData.data.protestos?.existe,
    protestos_quantidade: rawData.data.protestos?.quantidade,
    pontualidade_pagamento: rawData.data.pontualidadePagamento,
    inadimplencia_pf_valor: rawData.data.inadimplenciaPf?.valor,
    selic: rawData.score.macroIndicadores?.selic,
    ipca: rawData.score.macroIndicadores?.ipca,
    inadimplencia_sistemica: rawData.score.macroIndicadores?.inadimplencia,
    origem_renda: rawData.data.origemDados?.renda,
    origem_macro: 'BACEN',
    data_consulta: new Date().toISOString()
  };
};

export const exportToExcel = (data: any, filename: string) => {
  const flatData = normalizeData(data);
  const ws = XLSX.utils.json_to_sheet([flatData]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Dados");
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

export const exportToCsv = (data: any, filename: string) => {
  const flatData = normalizeData(data);
  const csv = Papa.unparse([flatData]);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
};

export const exportToJson = (data: any, filename: string) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.json`;
  a.click();
};
