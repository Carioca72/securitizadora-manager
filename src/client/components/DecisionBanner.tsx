import React from 'react';
import { CheckCircle, AlertTriangle, XCircle } from 'lucide-react';

interface DecisionBannerProps {
  classificacao: string;
  blocked: boolean;
  motivo?: string;
}

export function DecisionBanner({ classificacao, blocked, motivo }: DecisionBannerProps) {
  if (blocked) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-4 animate-in slide-in-from-top-4 duration-500">
        <XCircle className="text-red-500 shrink-0 mt-1" size={24} />
        <div>
          <h3 className="text-red-400 font-bold text-lg">OPERAÇÃO BLOQUEADA</h3>
          <p className="text-red-300/80 text-sm mt-1">{motivo || 'Critérios de bloqueio automático atingidos.'}</p>
        </div>
      </div>
    );
  }

  if (classificacao === 'APROVAR') {
    return (
      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 flex items-center gap-4 animate-in slide-in-from-top-4 duration-500">
        <CheckCircle className="text-emerald-500 shrink-0" size={24} />
        <div>
          <h3 className="text-emerald-400 font-bold text-lg">OPERAÇÃO APROVADA</h3>
          <p className="text-emerald-300/80 text-sm">Score alto. Risco de crédito baixo.</p>
        </div>
      </div>
    );
  }

  if (classificacao === 'REJEITADO') {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-4 animate-in slide-in-from-top-4 duration-500">
        <XCircle className="text-red-500 shrink-0" size={24} />
        <div>
          <h3 className="text-red-400 font-bold text-lg">OPERAÇÃO REJEITADA</h3>
          <p className="text-red-300/80 text-sm">Score insuficiente para aprovação automática.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 flex items-center gap-4 animate-in slide-in-from-top-4 duration-500">
      <AlertTriangle className="text-yellow-500 shrink-0" size={24} />
      <div>
        <h3 className="text-yellow-400 font-bold text-lg">ANÁLISE MANUAL NECESSÁRIA</h3>
        <p className="text-yellow-300/80 text-sm">Score moderado. Requer revisão de analista.</p>
      </div>
    </div>
  );
}
