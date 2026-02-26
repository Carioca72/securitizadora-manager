import React, { useState, useRef } from 'react';
import { trpc } from '../trpc';
import { FileText, RefreshCw, Download, Copy, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  RadialLinearScale,
  Filler
} from 'chart.js';
import { Line, Radar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  RadialLinearScale,
  Filler
);

export function Relatorios() {
  const [selectedCnpj, setSelectedCnpj] = useState('');
  const [report, setReport] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  
  const generateMutation = trpc.cnpj.generateReport.useMutation({
    onSuccess: (data) => setReport(data),
    onError: (e) => alert('Erro: ' + e.message)
  });

  const handleGenerate = () => {
    if (!selectedCnpj) return;
    generateMutation.mutate({ cnpj: selectedCnpj });
  };

  const handleExportPdf = () => {
    if (!reportRef.current) return;
    setIsExporting(true);

    const element = reportRef.current;
    const opt: any = {
      margin:       [10, 10, 10, 10],
      filename:     `relatorio_credito_${selectedCnpj}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(element).save().then(() => {
      setIsExporting(false);
    }).catch((err: any) => {
      console.error('PDF Export Error:', err);
      setIsExporting(false);
      alert('Erro ao exportar PDF');
    });
  };

  const handleCopy = () => {
    if (report) {
      navigator.clipboard.writeText(report);
      alert('Relatório copiado para a área de transferência!');
    }
  };

  const renderChart = (code: string) => {
    try {
      const cleanCode = code.replace(/```chart\n?|```/g, '').trim();
      if (!cleanCode) {
        return <p className="text-slate-500 text-sm italic">Dados de gráfico ausentes</p>;
      }

      // Fix common JSON issues from LLM output
      const jsonStr = cleanCode.replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":').replace(/'/g, '"');
      let config: any;
      try {
        config = JSON.parse(jsonStr);
      } catch {
        return <pre className="bg-slate-900 p-2 rounded text-xs overflow-auto text-slate-400">{code}</pre>;
      }

      // Guard: must have valid data
      const hasValidData =
        config.data &&
        Array.isArray(config.data.labels) &&
        config.data.labels.length > 0 &&
        Array.isArray(config.data.datasets) &&
        config.data.datasets.length > 0;

      if (!hasValidData) {
        return (
          <div className="my-4 p-4 bg-slate-900/50 rounded-xl border border-slate-800 text-center">
            <p className="text-slate-500 text-sm">Dados insuficientes para o gráfico</p>
          </div>
        );
      }

      if (config.type === 'line') {
        return (
          <div className="my-8 bg-slate-900/50 p-4 rounded-xl border border-slate-800" style={{ height: 256 }}>
            <Line data={config.data} options={{ responsive: true, maintainAspectRatio: false }} />
          </div>
        );
      }
      if (config.type === 'radar') {
        return (
          <div className="my-8 bg-slate-900/50 p-4 rounded-xl border border-slate-800" style={{ height: 320 }}>
            <Radar data={config.data} options={{ responsive: true, maintainAspectRatio: false }} />
          </div>
        );
      }
      return <pre className="bg-red-900/20 p-2 rounded text-red-400">Tipo de gráfico não suportado: {config.type}</pre>;
    } catch (e) {
      console.error('[renderChart] error:', e);
      return <pre className="bg-slate-900 p-2 rounded text-xs overflow-auto text-slate-400">{code}</pre>;
    }
  };

  return (
    <div className="h-[calc(100vh-100px)] flex flex-col animate-in fade-in duration-500">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-white">Relatórios IA</h1>
        <div className="flex gap-2">
          <div className="relative">
            <input 
              value={selectedCnpj}
              onChange={(e) => setSelectedCnpj(e.target.value)}
              placeholder="Digite o CNPJ ou CPF..." 
              className="bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2 w-64 outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <button 
            onClick={handleGenerate}
            disabled={generateMutation.isPending || !selectedCnpj}
            className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 disabled:opacity-50 transition-colors"
          >
            {generateMutation.isPending ? <RefreshCw className="animate-spin" size={18} /> : <FileText size={18} />}
            Gerar Relatório
          </button>
        </div>
      </div>

      <div className="flex-1 bg-slate-800 rounded-xl border border-slate-700 shadow-lg overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="bg-slate-900 p-3 border-b border-slate-700 flex justify-between items-center">
          <div className="text-xs text-slate-400 font-mono">
            {report ? `Tokens estimados: ~${report.length / 4}` : 'Nenhum relatório gerado'}
          </div>
          <div className="flex gap-2">
            <button 
              onClick={handleCopy}
              disabled={!report}
              className="text-slate-400 hover:text-white p-2 hover:bg-slate-800 rounded transition-colors disabled:opacity-30" 
              title="Copiar Texto"
            >
              <Copy size={16} />
            </button>
            <button 
              onClick={handleExportPdf}
              disabled={!report || isExporting}
              className="text-slate-400 hover:text-white p-2 hover:bg-slate-800 rounded transition-colors disabled:opacity-30" 
              title="Exportar PDF"
            >
              {isExporting ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-8 bg-[#1e1e1e]">
          {report ? (
            <div ref={reportRef} className="prose prose-invert max-w-none prose-headings:text-emerald-400 prose-strong:text-white prose-p:text-slate-300 bg-[#1e1e1e] p-4">
              <ReactMarkdown
                components={{
                  code({node, className, children, ...props}) {
                    const match = /language-chart/.test(className || '');
                    const isChartBlock = String(children).trim().startsWith('type:');
                    
                    if (match || isChartBlock) {
                      return renderChart(String(children));
                    }
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  }
                }}
              >
                {report}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-600">
              <FileText size={64} className="mb-4 opacity-20" />
              <p>Selecione um CNPJ/CPF e clique em gerar para ver a análise da IA</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
