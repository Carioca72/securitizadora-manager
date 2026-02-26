import React from 'react';
import { trpc } from '../trpc';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';

export function Alertas() {
  const { data: alertas, refetch } = trpc.alertas.list.useQuery();
  const resolveMutation = trpc.alertas.markResolved.useMutation({ onSuccess: () => refetch() });

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white">Central de Alertas</h1>

      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="divide-y divide-slate-700">
          {alertas?.map((alerta) => (
            <div key={alerta.id} className={`p-4 flex items-start gap-4 ${alerta.resolvido ? 'opacity-50' : ''}`}>
              <div className={`p-2 rounded-full ${
                alerta.nivel === 'CRITICO' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'
              }`}>
                <AlertTriangle size={20} />
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <h3 className="text-white font-medium">{alerta.tipo}</h3>
                  <span className="text-xs text-slate-500">{format(new Date(alerta.createdAt!), 'dd/MM HH:mm')}</span>
                </div>
                <p className="text-slate-400 text-sm mt-1">{alerta.descricao}</p>
              </div>
              {!alerta.resolvido && (
                <button 
                  onClick={() => resolveMutation.mutate({ id: alerta.id })}
                  className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                  title="Marcar como resolvido"
                >
                  <CheckCircle size={20} />
                </button>
              )}
            </div>
          ))}
          {alertas?.length === 0 && (
            <div className="p-8 text-center text-slate-500">Nenhum alerta registrado</div>
          )}
        </div>
      </div>
    </div>
  );
}
