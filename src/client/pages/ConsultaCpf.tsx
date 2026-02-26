import React, { useState } from 'react';
import { trpc } from '../trpc';
import { useForm } from 'react-hook-form';
import { Search, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CpfDataCard } from '../components/CpfDataCard';
import { ResultSidebar } from '../components/ResultSidebar';
import { ReportViewer } from '../components/ReportViewer';
import { exportToCsv, exportToJson } from '../../utils/exportUtils';

const schema = z.object({
  cpf: z.string().min(11, 'CPF inválido').regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/, 'Formato inválido (XXX.XXX.XXX-XX)'),
  consent: z.boolean().refine(val => val === true, 'Consentimento obrigatório'),
});

type FormData = z.infer<typeof schema>;

export function ConsultaCpf() {
  const [result, setResult] = useState<any>(null);
  const { register, handleSubmit, formState: { errors }, setValue } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  const mutation = trpc.cpf.analyze.useMutation({
    onSuccess: (data) => setResult(data),
    onError: (e) => alert('Erro: ' + e.message)
  });

  const reportMutation = trpc.cpf.generateReport.useMutation();

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);
    value = value.replace(/(\d{3})(\d)/, '$1.$2');
    value = value.replace(/(\d{3})(\d)/, '$1.$2');
    value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    setValue('cpf', value);
  };

  const onSubmit = (data: FormData) => {
    mutation.mutate({ cpf: data.cpf });
  };

  const handleExportCSV = () => {
    if (result) exportToCsv(result, `analise_cpf_${result.data.cpf}`);
  };

  const handleExportJSON = () => {
    if (result) exportToJson(result, `analise_cpf_${result.data.cpf}`);
  };

  const handleGenerateReport = () => {
    if (result) reportMutation.mutate({ cpf: result.data.cpf });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">
      <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
        <h1 className="text-3xl font-bold text-white mb-8">Consulta CPF</h1>
        
        <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 shadow-lg max-w-2xl mx-auto">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label className="block text-slate-400 text-sm mb-2">CPF do Titular</label>
              <input
                {...register('cpf')}
                onChange={handleCpfChange}
                placeholder="000.000.000-00"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500 outline-none font-mono text-lg"
              />
              {errors.cpf && <span className="text-red-400 text-sm mt-1">{errors.cpf.message}</span>}
            </div>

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
            {errors.consent && <span className="text-red-400 text-sm block">{errors.consent.message}</span>}

            <button 
              type="submit" 
              disabled={mutation.isPending}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-6 py-3 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
            >
              {mutation.isPending ? <Loader2 className="animate-spin" /> : <Search />}
              {mutation.isPending ? 'Consultando...' : 'Analisar CPF'}
            </button>
          </form>
        </div>

        <div className={`transition-opacity duration-500 ${result ? 'opacity-100' : 'opacity-0'}`}>
          {result && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
               <CpfDataCard data={result.data} score={result.score} />
               
               {reportMutation.data && (
                 <ReportViewer report={reportMutation.data} />
               )}
            </div>
          )}
        </div>
      </div>

      <div className={`transition-transform duration-500 ease-in-out ${result ? 'translate-x-0' : 'translate-x-full'}`}>
        <ResultSidebar 
          result={result} 
          type="CPF" 
          onExportCSV={handleExportCSV} 
          onExportJSON={handleExportJSON} 
          onGenerateReport={handleGenerateReport}
          isGeneratingReport={reportMutation.isPending}
        />
      </div>
    </div>
  );
}
