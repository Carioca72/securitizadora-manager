import React from 'react';
import { User, DollarSign, Shield, Activity, Calendar, Globe, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { OriginTag } from './OriginTag';
import { differenceInYears, parse } from 'date-fns';

interface CpfDataCardProps {
  data: any;
  score: any;
}

const Section = ({ title, icon: Icon, children }: { title: string, icon: any, children: React.ReactNode }) => (
  <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 shadow-lg">
    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
      <Icon className="text-emerald-500" size={20} />
      {title}
    </h3>
    <div className="space-y-4">
      {children}
    </div>
  </div>
);

const Field = ({ label, value, badge, subtext, statusColor }: { label: string, value: React.ReactNode, badge?: string, subtext?: string, statusColor?: string }) => (
  <div className="flex flex-col gap-1 border-b border-slate-700/50 pb-2 last:border-0 last:pb-0">
    <div className="flex items-center justify-between">
      <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{label}</span>
      {badge && <OriginTag type={badge} />}
    </div>
    <div className={`text-base font-medium ${statusColor || 'text-slate-200'} break-words`}>
      {value || 'N/A'}
    </div>
    {subtext && <div className="text-xs text-slate-400">{subtext}</div>}
  </div>
);

export const CpfDataCard = ({ data, score }: CpfDataCardProps) => {
  const fmtBRL = (val: number) => val?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtPct = (val: number) => val ? `${(val * 100).toFixed(1)}%` : 'N/A';

  const calculateAge = (birthDate: string) => {
    if (!birthDate) return null;
    try {
      // Try parsing DD/MM/YYYY or YYYY-MM-DD
      let date = parse(birthDate, 'dd/MM/yyyy', new Date());
      if (isNaN(date.getTime())) {
         date = new Date(birthDate);
      }
      if (isNaN(date.getTime())) return null;
      return differenceInYears(new Date(), date);
    } catch (e) {
      return null;
    }
  };

  const age = calculateAge(data.nascimento);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* 1. Dados Pessoais */}
      <Section title="Dados Pessoais" icon={User}>
        <Field label="Nome Completo" value={data.nome} />
        <Field label="CPF" value={data.cpf} />
        <Field 
          label="Situação Cadastral" 
          value={data.situacao} 
          statusColor={data.situacao === 'REGULAR' ? 'text-emerald-500' : 'text-amber-500'}
        />
        <Field 
          label="Data de Nascimento" 
          value={data.nascimento} 
          subtext={age ? `${age} anos` : undefined}
        />
        <Field label="Localização" value={`${data.municipio || ''} - ${data.uf || ''}`} />
      </Section>

      {/* 2. Renda e Capacidade */}
      <Section title="Capacidade Financeira" icon={DollarSign}>
        <Field label="Renda Presumida" value={fmtBRL(data.rendaPresumida)} badge={data.origemDados?.renda || 'REAL'} />
        <Field label="Capacidade de Pagamento" value={fmtBRL(data.capacidadePagamento)} badge="INFERIDO" />
        <Field 
          label="Comprometimento de Renda" 
          value={
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${data.comprometimentoRenda > 0.5 ? 'bg-red-500' : 'bg-emerald-500'}`} 
                  style={{ width: `${Math.min((data.comprometimentoRenda || 0) * 100, 100)}%` }}
                />
              </div>
              <span className="text-sm">{fmtPct(data.comprometimentoRenda)}</span>
            </div>
          } 
          badge={data.origemDados?.comprometimento || 'INFERIDO'} 
        />
        <Field label="Limite Sugerido" value={fmtBRL(score.limiteSugerido)} badge="MODELO" />
      </Section>

      {/* 3. Compliance e Sanções */}
      <Section title="Compliance e Sanções" icon={Shield}>
        <Field 
          label="CEIS (Sanções)" 
          value={data.ceis?.sancionado ? "SANCIONADO" : "Nada Consta"} 
          statusColor={data.ceis?.sancionado ? 'text-red-500' : 'text-emerald-500'}
          subtext={data.ceis?.registros?.length ? `${data.ceis.registros.length} registros encontrados` : undefined}
        />
        <Field 
          label="Processos Judiciais" 
          value={data.judiciario?.totalProcessos || 0} 
          subtext={data.judiciario?.tipos?.join(', ')}
        />
        <Field 
          label="Protestos" 
          value={data.protestos?.existe ? "EXISTEM PROTESTOS" : "Nada Consta"} 
          statusColor={data.protestos?.existe ? 'text-amber-500' : 'text-emerald-500'}
          subtext={data.protestos?.quantidade ? `${data.protestos.quantidade} protestos encontrados` : undefined}
        />
      </Section>

      {/* 4. Score e Risco */}
      <Section title="Score e Risco" icon={Activity}>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <Field label="Score V2" value={score.score} />
          <Field label="Rating" value={score.rating?.rating || score.ratingFinanceiro} />
          <Field label="Prob. Default" value={fmtPct(score.pDefault)} />
          <Field label="Percentil" value={score.percentilEstimado} />
        </div>
        <div>
          <h4 className="text-xs uppercase text-slate-500 font-semibold mb-2">Fatores Positivos</h4>
          <ul className="space-y-1 mb-4">
            {score.fatoresPositivos?.map((f: string, i: number) => (
              <li key={i} className="text-sm text-emerald-400 flex items-start gap-2">
                <CheckCircle size={14} className="mt-0.5 shrink-0" /> {f}
              </li>
            ))}
            {!score.fatoresPositivos?.length && <li className="text-sm text-slate-500 italic">Nenhum fator positivo relevante.</li>}
          </ul>
          <h4 className="text-xs uppercase text-slate-500 font-semibold mb-2">Fatores Negativos</h4>
          <ul className="space-y-1">
            {score.fatoresNegativos?.map((f: string, i: number) => (
              <li key={i} className="text-sm text-red-400 flex items-start gap-2">
                <XCircle size={14} className="mt-0.5 shrink-0" /> {f}
              </li>
            ))}
            {!score.fatoresNegativos?.length && <li className="text-sm text-slate-500 italic">Nenhum fator negativo relevante.</li>}
          </ul>
        </div>
      </Section>

      {/* 5. SCR e Histórico */}
      <Section title="SCR e Histórico" icon={Calendar}>
        <Field label="Score SCR" value={data.scr?.scoreSCR || 'N/A'} badge={data.scr?.dadosDisponiveis ? 'REAL' : 'N/D'} />
        <Field 
          label="Pontualidade Pagamento" 
          value={
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-blue-500" 
                  style={{ width: `${Math.min((data.pontualidadePagamento || 0), 100)}%` }}
                />
              </div>
              <span className="text-sm">{data.pontualidadePagamento || 0}%</span>
            </div>
          } 
        />
        <Field 
          label="Inadimplência PF" 
          value={fmtBRL(data.inadimplenciaPf?.valor)} 
          subtext={`Tendência: ${data.inadimplenciaPf?.tendencia || 'N/A'}`}
        />
      </Section>

      {/* 6. Indicadores Macroeconômicos */}
      <Section title="Indicadores Macroeconômicos" icon={Globe}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Selic Meta" value={`${score.macroIndicadores?.selic || 'N/A'}%`} badge="BACEN" />
          <Field label="CDI" value={`${score.macroIndicadores?.cdi || 'N/A'}%`} badge="BACEN" />
          <Field label="IPCA Acumulado" value={`${score.macroIndicadores?.ipca || 'N/A'}%`} badge="BACEN" />
          <Field label="Dólar" value={fmtBRL(score.macroIndicadores?.dolar)} badge="BACEN" />
          <Field label="Inadimplência Sistêmica" value={`${score.macroIndicadores?.inadimplencia || 'N/A'}%`} badge="BACEN" />
        </div>
      </Section>
    </div>
  );
};
