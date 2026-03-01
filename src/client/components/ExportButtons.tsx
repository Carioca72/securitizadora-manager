import React from 'react';
import { Download, FileText, FileJson, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

interface ExportButtonsProps {
  data: any;
  filename: string;
}

export function ExportButtons({ data, filename }: ExportButtonsProps) {
  
  const normalizeData = (rawData: any) => {
    if (!rawData || !rawData.data || !rawData.score) return {};

    // Acesso robusto aos dados usando optional chaining (?.) e fallback (||)
    return {
      documento: rawData.data?.cpf || rawData.data?.cnpj,
      tipo: rawData.data?.cpf ? 'CPF' : 'CNPJ',
      nome_razao_social: rawData.data?.nome || rawData.data?.razaoSocial,
      situacao: rawData.data?.situacao,
      data_abertura_nascimento: rawData.data?.nascimento || rawData.data?.dataAbertura,
      municipio: rawData.data?.municipio,
      uf: rawData.data?.uf,
      score: rawData.score?.score,
      rating: rawData.score?.rating || rawData.score?.ratingFinanceiro,
      classificacao: rawData.score?.classificacao,
      probabilidade_default_pct: rawData.score?.pDefault,
      percentil: rawData.score?.percentilEstimado,
      cluster_id: rawData.score?.clusterId,
      renda_presumida: rawData.data?.rendaPresumida || rawData.data?.capitalSocial,
      capacidade_pagamento: rawData.data?.capacidadePagamento,
      comprometimento_renda_pct: rawData.data?.comprometimentoRenda,
      limite_sugerido: rawData.score?.limiteSugerido,
      taxa_sugerida_am: 0, // Placeholder
      prazo_maximo_dias: 0, // Placeholder
      ceis_sancionado: rawData.data?.ceis?.sancionado,
      cnep_sancionado: rawData.data?.transparencia?.cnep?.sancionado,
      total_processos: rawData.data?.judiciario?.totalProcessos,
      protestos_existe: rawData.data?.protestos?.existe,
      protestos_quantidade: rawData.data?.protestos?.quantidade,
      pontualidade_pagamento: rawData.data?.pontualidadePagamento,
      inadimplencia_pf_valor: rawData.data?.inadimplenciaPf?.valor,
      selic: rawData.score?.macroIndicadores?.selic,
      ipca: rawData.score?.macroIndicadores?.ipca,
      inadimplencia_sistemica: rawData.score?.macroIndicadores?.inadimplencia,
      origem_renda: rawData.data?.origemDados?.renda,
      origem_macro: 'BACEN',
      data_consulta: new Date().toISOString()
    };
  };

  const handleExportExcel = () => {
    const flatData = normalizeData(data);
    if (Object.keys(flatData).length === 0) return;
    const ws = XLSX.utils.json_to_sheet([flatData]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Dados");
    XLSX.writeFile(wb, `${filename}.xlsx`);
  };

  const handleExportCsv = () => {
    const flatData = normalizeData(data);
    if (Object.keys(flatData).length === 0) return;
    const csv = Papa.unparse([flatData]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex gap-2">
      <button onClick={handlePrint} className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors" title="Imprimir / PDF">
        <FileText size={18} />
      </button>
      <button onClick={handleExportExcel} className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-700 rounded-lg transition-colors" title="Excel">
        <FileSpreadsheet size={18} />
      </button>
      <button onClick={handleExportCsv} className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-700 rounded-lg transition-colors" title="CSV">
        <Download size={18} />
      </button>
      <button onClick={handleExportJson} className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-lg transition-colors" title="JSON">
        <FileJson size={18} />
      </button>
    </div>
  );
}
