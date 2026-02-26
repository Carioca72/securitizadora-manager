import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Download, FileText, Printer } from 'lucide-react';
import html2pdf from 'html2pdf.js';

interface ReportViewerProps {
  report: string;
  title?: string;
  onDownload?: () => void;
}

export const ReportViewer: React.FC<ReportViewerProps> = ({ report, title = 'Relatório de Análise de Crédito', onDownload }) => {
  // Guard: never render with empty or invalid content
  if (!report || typeof report !== 'string' || report.trim().length === 0) {
    return (
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-8 text-center">
        <p className="text-slate-500">Relatório não disponível. Gere um novo relatório para visualizar.</p>
      </div>
    );
  }

  const handleDownloadPdf = () => {
    const element = document.getElementById('report-content');
    const opt = {
      margin: 1,
      filename: `relatorio_credito_${new Date().toISOString().split('T')[0]}.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' as const }
    };
    html2pdf().set(opt).from(element).save();
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg overflow-hidden">
      <div className="bg-slate-900 p-4 border-b border-slate-700 flex justify-between items-center">
        <h3 className="text-emerald-400 font-bold flex items-center gap-2">
          <FileText size={20} />
          {title}
        </h3>
        <div className="flex gap-2">
          <button 
            onClick={handleDownloadPdf}
            className="bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition-colors"
          >
            <Download size={16} /> Baixar PDF
          </button>
          <button 
            onClick={() => window.print()}
            className="bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition-colors"
          >
            <Printer size={16} /> Imprimir
          </button>
        </div>
      </div>
      
      <div id="report-content" className="p-8 bg-slate-50 text-slate-900">
        <div className="prose prose-slate max-w-none">
          <ReactMarkdown>{report}</ReactMarkdown>
        </div>
        <div className="mt-8 pt-4 border-t border-slate-300 text-xs text-slate-500 text-center">
          Relatório gerado automaticamente por IA (Gemini 2.0 Flash) em {new Date().toLocaleDateString()} às {new Date().toLocaleTimeString()}.
          <br />
          Este documento é confidencial e para uso exclusivo de análise de crédito.
        </div>
      </div>
    </div>
  );
};
