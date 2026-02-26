import React, { useState } from 'react';
import { 
  User, Building2, AlertTriangle, CheckCircle, XCircle, 
  TrendingUp, TrendingDown, DollarSign, Scale, FileText, 
  Download, ChevronDown, ChevronUp, Activity, Shield, 
  CreditCard, Calendar, MapPin, Hash, AlertOctagon,
  Gauge, PieChart, BarChart3, Globe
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
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 hover:bg-slate-800/50 transition-colors"
      >
        <div className="flex items-center gap-2 text-slate-300 font-medium text-sm">
          <Icon size={16} className="text-emerald-500" />
          {title}
        </div>
        {isOpen ? <ChevronUp size={14} className="text-slate-500" /> : <ChevronDown size={14} className="text-slate-500" />}
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 pt-0 space-y-3">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Field = ({ label, value, badge, icon: StatusIcon, statusColor }: { label: string, value: React.ReactNode, badge?: string, icon?: any, statusColor?: string }) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between">
      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{label}</span>
      {badge && <OriginTag type={badge} />}
    </div>
    <div className="flex items-center gap-2">
      {StatusIcon && <StatusIcon size={14} className={statusColor} />}
      <span className="text-sm font-medium text-slate-200 break-words">{value || 'N/A'}</span>
    </div>
  </div>
);

export const ResultSidebar = ({ result, type, onExportCSV, onExportJSON, onGenerateReport, isGeneratingReport }: ResultSidebarProps) => {
  if (!result || !result.data || !result.score) {
    return (
      <div className="w-80 bg-slate-900 border-l border-slate-700 h-full flex items-center justify-center">
        <p className="text-slate-500 text-sm text-center px-4">Erro ao carregar dados do resultado</p>
      </div>
    );
  }

  const { data, score } = result;
  const isCpf = type === 'CPF';

  // Helper to format currency
  const fmtBRL = (val: number) => val?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtPct = (val: number) => val ? `${(val * 100).toFixed(1)}%` : 'N/A';

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-700 h-full overflow-y-auto custom-scrollbar flex flex-col">
      <div className="p-4 border-b border-slate-700 bg-slate-900 sticky top-0 z-10">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Activity className="text-emerald-500" />
          Análise Completa
        </h2>
        <div className="flex gap-2 mt-4">
          <button onClick={onExportCSV} className="flex-1 bg-slate-800 hover:bg-slate-700 text-xs text-white py-2 rounded border border-slate-600 flex items-center justify-center gap-1">
            <Download size={12} /> CSV
          </button>
          <button onClick={onExportJSON} className="flex-1 bg-slate-800 hover:bg-slate-700 text-xs text-white py-2 rounded border border-slate-600 flex items-center justify-center gap-1">
            <Download size={12} /> JSON
          </button>
        </div>
        <button 
          onClick={onGenerateReport}
          disabled={isGeneratingReport}
          className="w-full mt-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 rounded flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isGeneratingReport ? <Activity className="animate-spin" size={12} /> : <FileText size={12} />}
          {isGeneratingReport ? 'Gerando...' : 'Gerar Relatório PDF'}
        </button>
      </div>

      <div className="flex-1">
        {/* 1. Identificação */}
        <Section title="Identificação" icon={User} defaultOpen={true}>
          <Field label={isCpf ? "Nome" : "Razão Social"} value={data.nome || data.razaoSocial} />
          <Field label={type} value={data.cpf || data.cnpj} />
          <Field 
            label="Situação" 
            value={data.situacao} 
            icon={data.situacao === 'REGULAR' || data.situacao === 'ATIVA' ? CheckCircle : AlertTriangle}
            statusColor={data.situacao === 'REGULAR' || data.situacao === 'ATIVA' ? 'text-emerald-500' : 'text-amber-500'}
          />
          <Field label={isCpf ? "Nascimento" : "Abertura"} value={data.nascimento || data.dataAbertura} />
          <Field label="Localização" value={`${data.municipio || ''} - ${data.uf || ''}`} />
        </Section>

        {/* 2. Score e Risco */}
        <Section title="Score e Risco" icon={Gauge} defaultOpen={true}>
          <div className="flex items-center justify-between mb-2">
            <div className="relative w-16 h-16 flex items-center justify-center">
               <svg className="w-full h-full" viewBox="0 0 36 36">
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="3"
                  />
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke={score.score > 700 ? "#10b981" : score.score > 500 ? "#f59e0b" : "#ef4444"}
                    strokeWidth="3"
                    strokeDasharray={`${score.score / 10}, 100`}
                  />
               </svg>
               <span className="absolute text-xs font-bold text-white">{score.score}</span>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-white">{score.rating || score.ratingFinanceiro}</div>
              <div className="text-[10px] text-slate-400 uppercase">Rating</div>
            </div>
          </div>
          
          <Field label="Classificação" value={score.classificacao} 
            icon={score.classificacao === 'APROVAR' ? CheckCircle : score.classificacao === 'REJEITAR' ? XCircle : AlertTriangle}
            statusColor={score.classificacao === 'APROVAR' ? 'text-emerald-500' : score.classificacao === 'REJEITAR' ? 'text-red-500' : 'text-amber-500'}
          />
          <Field label="Probabilidade Default" value={fmtPct(score.pDefault)} badge="ML" />
          <Field label="Percentil" value={score.percentilEstimado} badge="BASE" />
          <Field label="Cluster ID" value={score.clusterId} badge="ML" />
          <Field label="Perfil Financeiro" value={score.perfilFinanceiro} badge="ML" />
          <Field label="Nível de Risco" value={score.analiseRisco?.nivel} />
        </Section>

        {/* 2.1 Decisão e Estratégia */}
        <Section title="Decisão e Estratégia" icon={Scale} defaultOpen={true}>
          <Field label="Classe Apetite Risco" value={score.classeApetiteRisco} />
          <Field label="Ação Sugerida" value={score.acaoSugerida} 
            icon={score.acaoSugerida === 'Aprovar' ? CheckCircle : score.acaoSugerida === 'Recusar' ? XCircle : AlertTriangle}
            statusColor={score.acaoSugerida === 'Aprovar' ? 'text-emerald-500' : score.acaoSugerida === 'Recusar' ? 'text-red-500' : 'text-amber-500'}
          />
        </Section>

        {/* 3. Análise Financeira */}
        <Section title="Financeiro" icon={DollarSign} defaultOpen={true}>
          <Field label={isCpf ? "Renda Presumida" : "Capital Social"} value={fmtBRL(data.rendaPresumida || data.capitalSocial)} badge={data.origemDados?.renda || 'REAL'} />
          <Field label="Capacidade Pagamento" value={fmtBRL(data.capacidadePagamento)} badge="INFERIDO" />
          <Field label="Fluxo Caixa Estimado" value={fmtBRL(score.fluxoCaixaEstimado)} badge="CALC" />
          {isCpf && <Field label="Comprometimento" value={fmtPct(score.comprometimentoPercentual || data.comprometimentoRenda)} badge={data.origemDados?.comprometimento || 'INFERIDO'} />}
          <Field label="Limite Sugerido" value={fmtBRL(score.limiteSugerido)} badge="MODELO" />
        </Section>

        {/* 4. Compliance */}
        <Section title="Compliance" icon={Shield} defaultOpen={true}>
          <Field 
            label="CEIS (Sanções)" 
            value={data.ceis?.sancionado ? "SANCIONADO" : "Nada Consta"} 
            icon={data.ceis?.sancionado ? XCircle : CheckCircle}
            statusColor={data.ceis?.sancionado ? 'text-red-500' : 'text-emerald-500'}
          />
          {!isCpf && (
            <Field 
              label="CNEP (Sanções)" 
              value={data.transparencia?.cnep?.sancionado ? "SANCIONADO" : "Nada Consta"} 
              icon={data.transparencia?.cnep?.sancionado ? XCircle : CheckCircle}
              statusColor={data.transparencia?.cnep?.sancionado ? 'text-red-500' : 'text-emerald-500'}
            />
          )}
          <Field label="Processos Judiciais" value={data.judiciario?.totalProcessos || 0} />
          <Field label="Protestos" value={data.protestos?.quantidade || 0} />
          {score.blocked && (
            <div className="bg-red-500/10 border border-red-500/20 p-2 rounded mt-2">
              <div className="text-[10px] text-red-500 uppercase font-bold mb-1 flex items-center gap-1">
                <XCircle size={10} /> Bloqueio
              </div>
              <div className="text-xs text-red-400 leading-tight">{score.motivoBlock}</div>
            </div>
          )}
        </Section>

        {/* 5. Histórico */}
        <Section title="Histórico" icon={Calendar}>
          <Field label="Score SCR" value={data.scr?.scoreSCR || 'N/A'} badge={data.scr?.dadosDisponiveis ? 'REAL' : 'N/D'} />
          <Field label="Pontualidade" value={fmtPct((data.pontualidadePagamento || 0) / 100)} />
          <Field label="Inadimplência PF" value={fmtBRL(data.inadimplenciaPf?.valor)} />
        </Section>

        {/* 6. Macroeconomia */}
        <Section title="Macroeconomia" icon={Globe}>
          <Field label="Selic Meta" value={`${score.macroIndicadores?.selic || 'N/A'}%`} badge="BACEN" />
          <Field label="IPCA Acumulado" value={`${score.macroIndicadores?.ipca || 'N/A'}%`} badge="BACEN" />
          <Field label="Inadimplência Sistêmica" value={`${score.macroIndicadores?.inadimplencia || 'N/A'}%`} badge="BACEN" />
        </Section>

        {/* 7. Metadados */}
        <Section title="Metadados" icon={Hash}>
          <div className="space-y-2">
            <div className="text-xs text-slate-400">
              <span className="font-bold text-slate-300">APIs Consultadas:</span>
              <ul className="mt-1 space-y-1">
                {result.apisConsultadas?.map((api: any, i: number) => (
                  <li key={i} className="flex items-center justify-between">
                    <span>{api.nome}</span>
                    <span className={api.status === 'ok' ? 'text-emerald-500' : 'text-red-500'}>{api.status}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Field label="Duração" value={`${result.duracaoMs || 0}ms`} />
          </div>
        </Section>
      </div>
    </div>
  );
};
