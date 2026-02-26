
import React, { useState } from 'react';
import { 
  User, Building2, AlertTriangle, CheckCircle, XCircle, 
  TrendingUp, TrendingDown, DollarSign, Scale, FileText, 
  Download, ChevronDown, ChevronUp, Activity, Shield, 
  CreditCard, Calendar, MapPin, Hash, AlertOctagon,
  Gauge, PieChart, BarChart3, Globe, BrainCircuit, TrendingUpIcon
} from 'lucide-react';
import { OriginTag } from './OriginTag';
import { motion, AnimatePresence } from 'framer-motion';

interface ResultSidebarProps {
  result: any;
  type: 'CPF' | 'CNPJ';
  onExportCSV: () => void;
  onExportJSON: () => void;
  onGenerateReport: () => void;
  isGeneratingReport: boolean;
}

const Section = ({ title, icon: Icon, children, defaultOpen = false }: { title: string, icon: any, children: React.ReactNode, defaultOpen?: boolean }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-700/50 last:border-0">
      <button onClick={() => setIsOpen(!isOpen)} className="w-full flex items-center justify-between p-4 hover:bg-slate-800/50 transition-colors">
        <div className="flex items-center gap-2 text-slate-300 font-medium text-sm"><Icon size={16} className="text-emerald-500" />{title}</div>
        {isOpen ? <ChevronUp size={14} className="text-slate-500" /> : <ChevronDown size={14} className="text-slate-500" />}
      </button>
      <AnimatePresence>{isOpen && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="p-4 pt-0 space-y-3">{children}</div></motion.div>}</AnimatePresence>
    </div>
  );
};

const Field = ({ label, value, badge, icon: StatusIcon, statusColor }: { label: string, value: React.ReactNode, badge?: string, icon?: any, statusColor?: string }) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between"><span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{label}</span>{badge && <OriginTag type={badge} />}</div>
    <div className="flex items-center gap-2">{StatusIcon && <StatusIcon size={14} className={statusColor} />}<span className="text-sm font-medium text-slate-200 break-words">{value || 'N/A'}</span></div>
  </div>
);

export const ResultSidebar = ({ result, type, onExportCSV, onExportJSON, onGenerateReport, isGeneratingReport }: ResultSidebarProps) => {
  if (!result || !result.data || !result.score) {
    return (
      <div className="w-80 bg-slate-900 border-l border-slate-700 h-full flex items-center justify-center"><p className="text-slate-500 text-sm text-center px-4">Erro ao carregar dados. Gere uma nova análise.</p></div>
    );
  }

  const { data, score, rating: ratingInfo } = result;
  const isCpf = type === 'CPF';

  const fmtBRL = (val: number) => val?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtPct = (val: number, decimals = 1) => val ? `${(val * 100).toFixed(decimals)}%` : 'N/A';
  const fmtNum = (val: number, decimals = 2) => typeof val === 'number' ? val.toFixed(decimals) : 'N/A';

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-700 h-full overflow-y-auto custom-scrollbar flex flex-col">
       <div className="p-4 border-b border-slate-700 bg-slate-900 sticky top-0 z-10"><h2 className="text-lg font-bold text-white flex items-center gap-2"><Activity className="text-emerald-500" />Análise Completa</h2><div className="flex gap-2 mt-4"><button onClick={onExportCSV} className="flex-1 bg-slate-800 hover:bg-slate-700 text-xs text-white py-2 rounded border border-slate-600 flex items-center justify-center gap-1"><Download size={12} /> CSV</button><button onClick={onExportJSON} className="flex-1 bg-slate-800 hover:bg-slate-700 text-xs text-white py-2 rounded border border-slate-600 flex items-center justify-center gap-1"><Download size={12} /> JSON</button></div><button onClick={onGenerateReport} disabled={isGeneratingReport} className="w-full mt-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 rounded flex items-center justify-center gap-2 disabled:opacity-50">{isGeneratingReport ? <Activity className="animate-spin" size={12} /> : <FileText size={12} />}{isGeneratingReport ? 'Gerando...' : 'Gerar Relatório PDF'}</button></div>
      
      <div className="flex-1">
        <Section title="Identificação" icon={User} defaultOpen={true}>
           <Field label={isCpf ? "Nome" : "Razão Social"} value={data.nome || data.razaoSocial} /><Field label={type} value={data.cpf || data.cnpj} /><Field label="Situação" value={data.situacao} icon={data.situacao === 'REGULAR' || data.situacao === 'ATIVA' ? CheckCircle : AlertTriangle} statusColor={data.situacao === 'REGULAR' || data.situacao === 'ATIVA' ? 'text-emerald-500' : 'text-amber-500'} /><Field label={isCpf ? "Nascimento" : "Abertura"} value={data.nascimento || data.dataAbertura} /><Field label="Localização" value={`${data.municipio || ''} - ${data.uf || ''}`} />
        </Section>

        <Section title="Score e Risco" icon={Gauge} defaultOpen={true}>
            <div className="flex items-center justify-between mb-2">
                <div className="relative w-24 h-24 flex items-center justify-center">
                    <svg className="w-full h-full" viewBox="0 0 36 36">
                        <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#334155" strokeWidth="3" />
                        <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke={score.score > 700 ? "#10b981" : score.score > 500 ? "#f59e0b" : "#ef4444"} strokeWidth="3" strokeDasharray={`${score.score / 10}, 100`} />
                    </svg>
                    <span className="absolute text-2xl font-bold text-white">{score.score}</span>
                </div>
                <div className="text-right">
                    <div className="text-4xl font-bold text-white">{score.rating || score.ratingFinanceiro}</div>
                    <div className="text-sm text-slate-400 uppercase tracking-widest">Rating</div>
                </div>
            </div>
            {/* INICIO DA MODIFICACAO - EXIBIR FATORES-CHAVE */}
            {(score.topFatoresPositivos?.length > 0 || score.topFatoresNegativos?.length > 0) && (
              <div className="mt-4 pt-4 border-t border-slate-700/50">
                <h4 className="text-sm font-semibold text-gray-500 mb-2">Fatores-Chave</h4>
                <div className="flex flex-col space-y-2">
                  {score.topFatoresPositivos?.map(fator => (
                    <span key={fator} className="text-xs inline-flex items-center font-bold leading-sm uppercase px-3 py-1 bg-green-200 text-green-700 rounded-full">{fator}</span>
                  ))}
                  {score.topFatoresNegativos?.map(fator => (
                    <span key={fator} className="text-xs inline-flex items-center font-bold leading-sm uppercase px-3 py-1 bg-red-200 text-red-700 rounded-full">{fator}</span>
                  ))}
                </div>
              </div>
            )}
            {/* FIM DA MODIFICACAO */}
        </Section>

        <Section title="Financeiro e Limites" icon={DollarSign} defaultOpen={true}>
            <Field label={isCpf ? "Renda Presumida" : "Capital Social"} value={fmtBRL(data.rendaPresumida || data.capitalSocial)} badge={data.origemDados?.renda || 'REAL'} />
            <Field label="Capacidade Pagamento Mensal" value={fmtBRL(data.capacidadePagamento)} badge="INFERIDO" />
            
            {/* INICIO DA MODIFICACAO - EXIBIR CONDICOES COMERCIAIS */}
            {score.taxaSugerida && (
              <div className="mt-4 pt-4 border-t border-slate-700/50">
                <h4 className="text-sm font-semibold text-gray-500 mb-2">Condições Sugeridas</h4>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div>
                    <div className="text-xs text-gray-400">Taxa Sugerida</div>
                    <div className="font-mono text-lg font-semibold text-gray-800">{score.taxaSugerida.toFixed(2)}% a.m.</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400">Prazo Máximo</div>
                    <div className="font-mono text-lg font-semibold text-gray-800">{score.prazoMaximo} dias</div>
                  </div>
                </div>
              </div>
            )}
            {/* FIM DA MODIFICACAO */}
        </Section>

        <Section title="Explicabilidade (ML)" icon={BrainCircuit} defaultOpen={true}>
            <Field label="Tendência de Risco (90d)" value={score.tendenciaRisco} badge="BASE" icon={score.tendenciaRisco === 'MELHORANDO' ? TrendingUp : score.tendenciaRisco === 'PIORANDO' ? TrendingDown : Activity} statusColor={score.tendenciaRisco === 'MELHORANDO' ? 'text-emerald-500' : score.tendenciaRisco === 'PIORANDO' ? 'text-red-500' : 'text-amber-500'} />
            <Field label="Índice de Estabilidade do Score" value={fmtNum(score.indiceEstabilidade)} badge="BASE" />
            <Field label="Nível de Confiança da Análise" value={fmtPct(score.nivelConfiancaScore, 0)} badge="SISTEMA" />
            <Field label="Impacto Macro no Score" value={`${fmtNum(score.impactoMacroScore)} pts`} badge="ML" />
            <Field label="Sensibilidade a Juros" value={fmtPct(score.sensibilidadeJuros)} badge="ML" />
        </Section>

        <Section title="Macroeconomia" icon={Globe}>
            <Field label="Selic Meta" value={`${(data.macro?.selic || 'N/A')}%`} badge="BACEN" />
            <Field label="CDI" value={`${(data.macro?.cdi || 'N/A')}%`} badge="BACEN" />
            <Field label="IPCA (12M)" value={`${(data.macro?.ipca || 'N/A')}%`} badge="BACEN" />
            <Field label="Dólar Comercial" value={fmtBRL(data.macro?.dolar)} badge="BACEN" />
            <Field label="Inadimplência Sistêmica" value={`${(isCpf ? data.macro?.inadimplenciaPf : data.macro?.inadimplenciaPj) || 'N/A'}%`} badge="BACEN" />
        </Section>
        
        <Section title="Compliance" icon={Shield}></Section>
        <Section title="Histórico" icon={Calendar}></Section>
        <Section title="Metadados" icon={Hash}></Section>
      </div>
    </div>
  );
};
