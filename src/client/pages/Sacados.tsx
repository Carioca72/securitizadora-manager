import React, { useState } from 'react';
import { trpc } from '../trpc';
import { useForm } from 'react-hook-form';
import { Search, Loader2, FileText, Activity, Database, Shield, User, Code, TrendingUp } from 'lucide-react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScoreGauge } from '../components/ScoreGauge';
import { DecisionBanner } from '../components/DecisionBanner';
import { ScoreBreakdown } from '../components/ScoreBreakdown';
import { RiskRadar } from '../components/RiskRadar';
import { CnpjDataCard } from '../components/CnpjDataCard';
import { CpfDataCard } from '../components/CpfDataCard';
import { ResultSidebar } from '../components/ResultSidebar';
import { ReportViewer } from '../components/ReportViewer';
import { exportToCsv, exportToJson } from '../../utils/exportUtils';
import { OriginTag } from '../components/OriginTag';
import ReactMarkdown from 'react-markdown';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const schema = z.object({
  documento: z.string()
    .min(11, 'Mínimo 11 dígitos')
    .max(18, 'Máximo 18 caracteres')
    .transform(v => v.replace(/\D/g, '')),
  consent: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

export function Sacados() {
  const [result, setResult] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'resumo' | 'dados' | 'risco' | 'relatorio' | 'raw'>('resumo');
  const [docType, setDocType] = useState<'CNPJ' | 'CPF'>('CNPJ');
  const [loadingStep, setLoadingStep] = useState<string>('');
  
  const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  const cnpjMutation = trpc.cnpj.analyze.useMutation();
  const cpfMutation = trpc.cpf.analyze.useMutation();
  const cpfReportMutation = trpc.cpf.generateReport.useMutation({
    onSuccess: (data) => {
       setResult((prev: any) => ({ ...prev, justification: data }));
    }
  });

  const handleDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    
    // Auto-detect type
    if (value.length <= 11) {
      setDocType('CPF');
      // Mask CPF
      if (value.length > 11) value = value.slice(0, 11);
      value = value.replace(/(\d{3})(\d)/, '$1.$2');
      value = value.replace(/(\d{3})(\d)/, '$1.$2');
      value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    } else {
      setDocType('CNPJ');
      // Mask CNPJ
      if (value.length > 14) value = value.slice(0, 14);
      value = value.replace(/^(\d{2})(\d)/, '$1.$2');
      value = value.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
      value = value.replace(/\.(\d{3})(\d)/, '.$1/$2');
      value = value.replace(/(\d{4})(\d)/, '$1-$2');
    }
    setValue('documento', value);
  };

  const onSubmit = async (data: FormData) => {
    const cleanDoc = data.documento.replace(/\D/g, '');
    setResult(null);
    setLoadingStep('Iniciando análise...');

    try {
      if (cleanDoc.length === 11) {
        // CPF Flow
        if (!data.consent) {
          alert('Consentimento LGPD é obrigatório para consulta de CPF.');
          return;
        }
        setLoadingStep('Validando CPF e consultando Receita...');
        setTimeout(() => setLoadingStep('Verificando sanções (CEIS) e processos (CNJ)...'), 1000);
        setTimeout(() => setLoadingStep('Calculando Score PF...'), 2000);
        
        const res = await cpfMutation.mutateAsync({ cpf: cleanDoc });
        setResult({ ...res, type: 'CPF' });
      } else {
        // CNPJ Flow
        setLoadingStep('Consultando Receita Federal...');
        setTimeout(() => setLoadingStep('Verificando sanções (CEIS/CNEP) e processos...'), 1500);
        setTimeout(() => setLoadingStep('Analisando dados macroeconômicos (BACEN)...'), 3000);
        setTimeout(() => setLoadingStep('Calculando Score PJ e gerando relatório IA...'), 4500);
        
        const res = await cnpjMutation.mutateAsync({ cnpj: cleanDoc });
        setResult({ ...res, type: 'CNPJ' });
      }
      setActiveTab('resumo');
    } catch (error: any) {
      console.error(error);
      alert('Erro na análise: ' + error.message);
    } finally {
      setLoadingStep('');
    }
  };

  const handleExportCSV = () => {
    if (result) exportToCsv(result, `analise_${result.data.cnpj || result.data.cpf}`);
  };

  const handleExportJSON = () => {
    if (result) exportToJson(result, `analise_${result.data.cnpj || result.data.cpf}`);
  };

  const handleGenerateReport = () => {
    if (result?.type === 'CPF') {
       cpfReportMutation.mutate({ cpf: result.data.cpf });
    } else {
       alert('Relatório já gerado.');
    }
  };

  const isPending = cnpjMutation.isPending || cpfMutation.isPending;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">
      <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
        <h1 className="text-3xl font-bold text-white">Análise de Crédito (Sacado/Avalista)</h1>

        <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 shadow-lg max-w-3xl">
          <div className="flex gap-4 mb-6 border-b border-slate-700 pb-4">
            <button 
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${docType === 'CNPJ' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'}`}
              onClick={() => setDocType('CNPJ')}
            >
              <Database size={18} /> Pessoa Jurídica (CNPJ)
            </button>
            <button 
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${docType === 'CPF' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'}`}
              onClick={() => setDocType('CPF')}
            >
              <User size={18} /> Pessoa Física (CPF)
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-1">
                <input
                  {...register('documento')}
                  onChange={handleDocChange}
                  placeholder={docType === 'CNPJ' ? "00.000.000/0000-00" : "000.000.000-00"}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono text-lg"
                />
                {errors.documento && <span className="text-red-400 text-sm mt-1">{errors.documento.message}</span>}
              </div>
              <button 
                type="submit" 
                disabled={isPending}
                className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-6 py-3 rounded-lg flex items-center gap-2 disabled:opacity-50 min-w-[160px] justify-center"
              >
                {isPending ? <Loader2 className="animate-spin" /> : <Search />}
                {isPending ? 'Analisando...' : 'Analisar'}
              </button>
            </div>

            {docType === 'CPF' && (
              <div className="flex items-start gap-3 p-4 bg-slate-900/50 rounded-lg border border-slate-700">
                <input 
                  type="checkbox" 
                  {...register('consent')}
                  className="mt-1 w-4 h-4 rounded border-slate-600 bg-slate-800 text-emerald-500 focus:ring-emerald-500"
                />
                <div className="text-sm text-slate-400">
                  <p className="font-medium text-slate-300">Consentimento LGPD</p>
                  Declaro que tenho o consentimento do titular para realizar esta consulta de crédito para fins de proteção ao crédito, conforme Art. 7º da LGPD.
                </div>
              </div>
            )}

            {isPending && (
              <div className="text-center text-slate-400 text-sm animate-pulse mt-2">
                {loadingStep}
              </div>
            )}
          </form>
        </div>

        <div className={`transition-opacity duration-500 ${result ? 'opacity-100' : 'opacity-0'}`}>
          {result && (
            <div className="space-y-6 pb-20">
              <div className="flex justify-between items-center">
                <div className="flex gap-2">
                  <TabButton active={activeTab === 'resumo'} onClick={() => setActiveTab('resumo')} icon={Activity} label="Resumo" />
                  <TabButton active={activeTab === 'dados'} onClick={() => setActiveTab('dados')} icon={Database} label="Dados Cadastrais" />
                  <TabButton active={activeTab === 'risco'} onClick={() => setActiveTab('risco')} icon={Shield} label="Análise de Risco" />
                  <TabButton active={activeTab === 'relatorio'} onClick={() => setActiveTab('relatorio')} icon={FileText} label="Relatório IA" />
                  <TabButton active={activeTab === 'raw'} onClick={() => setActiveTab('raw')} icon={Code} label="Raw Data (JSON)" />
                </div>
              </div>

              <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg min-h-[500px]">
                {activeTab === 'resumo' && (
                  <div className="space-y-8">
                    <DecisionBanner 
                      classificacao={result.score.classificacao} 
                      blocked={result.score.blocked} 
                      motivo={result.score.motivoBlock} 
                    />
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                      <ScoreGauge score={result.score.score} size="lg" />
                      <div className="space-y-4">
                        <h3 className="text-xl font-bold text-white">Destaques da Análise</h3>
                        <div className="space-y-2">
                          {result.score.fatoresPositivos.map((f: string, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-emerald-400 text-sm">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> {f}
                            </div>
                          ))}
                          {result.score.fatoresNegativos.map((f: string, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-red-400 text-sm">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> {f}
                            </div>
                          ))}
                        </div>
                        <div className="pt-4 border-t border-slate-700">
                          <div className="text-slate-400 text-sm">Percentil Estimado: <span className="text-white font-bold">{result.score.percentilEstimado}</span></div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-slate-900 p-4 rounded-lg border border-slate-700">
                            <div className="text-slate-500 text-xs uppercase mb-1 flex items-center gap-1">
                                Renda/Faturamento
                                <OriginTag type={result.data.origemDados?.renda} />
                            </div>
                            <div className="text-xl font-bold text-white">
                                {(result.data.rendaPresumida || result.data.capitalSocial || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </div>
                        </div>
                         <div className="bg-slate-900 p-4 rounded-lg border border-slate-700">
                            <div className="text-slate-500 text-xs uppercase mb-1 flex items-center gap-1">
                                Prob. Default
                                <OriginTag type="INFERIDO" />
                            </div>
                            <div className="text-xl font-bold text-white">
                                {result.score.pDefault ? `${(result.score.pDefault * 100).toFixed(1)}%` : 'N/A'}
                            </div>
                        </div>
                    </div>

                    {result.score.projecaoDivida && result.score.projecaoDivida.length > 0 && (
                        <div className="bg-slate-900 p-6 rounded-xl border border-slate-700 shadow-lg mt-6">
                            <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                                <TrendingUp size={18} className="text-emerald-400" />
                                Projeção de Endividamento (15 Anos)
                            </h3>
                            <div style={{ width: '100%', height: 256 }}>
                                <ResponsiveContainer width="100%" height={256}>
                                <LineChart data={result.score.projecaoDivida}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                                    <XAxis dataKey="ano" stroke="#94a3b8" fontSize={12} />
                                    <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(val) => `R$${val/1000}k`} />
                                    <Tooltip 
                                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }}
                                    formatter={(value: number) => [`R$ ${value.toLocaleString('pt-BR')}`, 'Valor']}
                                    />
                                    <Line type="monotone" dataKey="valor" stroke="#10b981" strokeWidth={2} dot={{ fill: '#10b981' }} />
                                </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    {result.rating && (
                      <div className="bg-slate-900 rounded-xl p-5 border border-slate-700 mt-6">
                        <div className="text-slate-400 text-xs uppercase tracking-wider mb-3">Rating de Crédito</div>
                        <div className="flex items-center gap-5 flex-wrap">
                          <div className={`text-4xl font-black px-4 py-2 rounded-lg border ${
                            ['AAA','AA','A'].includes(result.rating.rating)
                              ? 'bg-emerald-900/50 text-emerald-300 border-emerald-700'
                              : ['BBB','BB'].includes(result.rating.rating)
                              ? 'bg-blue-900/50 text-blue-300 border-blue-700'
                              : ['B','CCC'].includes(result.rating.rating)
                              ? 'bg-amber-900/50 text-amber-300 border-amber-700'
                              : 'bg-red-900/50 text-red-300 border-red-700'
                          }`}>
                            {result.rating.rating}
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-1">
                            <div>
                              <div className="text-xs text-slate-500 uppercase">Perspectiva</div>
                              <div className={`font-bold text-sm mt-1 ${
                                result.rating.perspectiva === 'POSITIVA' ? 'text-emerald-400' :
                                result.rating.perspectiva === 'NEGATIVA' ? 'text-red-400' : 'text-slate-300'
                              }`}>{result.rating.perspectiva}</div>
                            </div>
                            <div>
                              <div className="text-xs text-slate-500 uppercase">PD Estimada</div>
                              <div className="text-white font-bold mt-1">{result.rating.pdEstimada}%</div>
                            </div>
                            {result.rating.taxaSugerida > 0 && (
                              <div>
                                <div className="text-xs text-slate-500 uppercase">Taxa Sugerida</div>
                                <div className="text-emerald-400 font-bold mt-1">{result.rating.taxaSugerida}% a.m.</div>
                              </div>
                            )}
                            {result.rating.prazoMaximoDias > 0 && (
                              <div>
                                <div className="text-xs text-slate-500 uppercase">Prazo Máximo</div>
                                <div className="text-white font-bold mt-1">{result.rating.prazoMaximoDias}d</div>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 text-slate-400 text-xs italic">{result.rating.descricao}</div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'dados' && (
                  result.type === 'CNPJ' ? (
                    <CnpjDataCard data={result.data} />
                  ) : (
                    <CpfDataCard data={result.data} score={result.score} />
                  )
                )}

                {activeTab === 'risco' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <h3 className="text-white font-bold mb-4">Radar de Risco</h3>
                      <RiskRadar detalhes={result.score.detalhes} tipo={result.type} />
                    </div>
                    <div>
                      <h3 className="text-white font-bold mb-4">Composição do Score</h3>
                      <ScoreBreakdown detalhes={result.score.detalhes} />
                    </div>
                  </div>
                )}

                {activeTab === 'relatorio' && (
                  <ReportViewer report={result.justification} />
                )}

                {activeTab === 'raw' && (
                  <div className="space-y-4">
                    <h3 className="text-white font-bold">Dados Brutos (JSON)</h3>
                    <p className="text-slate-400 text-sm">Auditoria dos payloads originais recebidos das APIs.</p>
                    <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 overflow-auto max-h-[600px]">
                      <pre className="text-xs text-emerald-400 font-mono whitespace-pre-wrap">
                        {JSON.stringify(result.data.fontesOriginais || result.data, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={`transition-transform duration-500 ease-in-out ${result ? 'translate-x-0' : 'translate-x-full'}`}>
        <ResultSidebar 
          result={result} 
          type={result?.type || 'CPF'} 
          onExportCSV={handleExportCSV} 
          onExportJSON={handleExportJSON} 
          onGenerateReport={handleGenerateReport}
          isGeneratingReport={cpfReportMutation.isPending}
        />
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-colors ${
        active ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-700'
      }`}
    >
      <Icon size={16} /> {label}
    </button>
  );
}
