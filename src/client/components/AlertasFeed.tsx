import React, { useEffect, useState } from 'react';
import { AlertTriangle, XCircle, Clock } from 'lucide-react';
import { io } from 'socket.io-client';
import { trpc } from '../trpc';

interface Alerta {
  id: number;
  tipo: string;
  descricao: string;
  timestamp: number;
}

export function AlertasFeed() {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const { data: initialAlerts } = trpc.dashboard.getRecentAlerts.useQuery();

  useEffect(() => {
    if (initialAlerts) {
      setAlertas(initialAlerts as any);
    }
  }, [initialAlerts]);

  useEffect(() => {
    const socket = io();
    
    socket.on('alerta_fraude', (alerta: any) => {
      setAlertas(prev => [alerta, ...prev].slice(0, 5));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg overflow-hidden">
      <div className="p-4 border-b border-slate-700 flex justify-between items-center">
        <h3 className="font-bold text-white flex items-center gap-2">
          <AlertTriangle className="text-yellow-500" size={18} />
          Alertas Recentes
        </h3>
        <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">{alertas.length}</span>
      </div>
      <div className="divide-y divide-slate-700">
        {alertas.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-sm">Nenhum alerta em tempo real</div>
        ) : (
          alertas.map((alerta, i) => (
            <div key={i} className="p-4 hover:bg-slate-700/50 transition-colors animate-in slide-in-from-right duration-300">
              <div className="flex justify-between items-start mb-1">
                <span className="text-red-400 font-bold text-xs uppercase">{alerta.tipo}</span>
                <span className="text-slate-500 text-xs flex items-center gap-1">
                  <Clock size={10} /> Agora
                </span>
              </div>
              <p className="text-slate-300 text-sm">{alerta.descricao}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
