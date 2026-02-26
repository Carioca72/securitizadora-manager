import React, { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { io } from 'socket.io-client';

interface MacroData {
  selic: number;
  cdi: number;
  ipca: number;
  inadimplenciaPj: number;
  dolar: number;
  tendencias: {
    selic: 'CAINDO' | 'ESTAVEL' | 'SUBINDO';
    inadimplenciaPj: 'CAINDO' | 'ESTAVEL' | 'SUBINDO';
  };
}

export function MacroIndicators() {
  const [data, setData] = useState<MacroData | null>(null);

  useEffect(() => {
    const socket = io(); // Connect to same host
    
    socket.on('indicador_macro', (newData: MacroData) => {
      setData(newData);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  if (!data) return null;

  return (
    <div className="flex flex-wrap gap-3">
      <Indicator label="SELIC" value={`${data.selic}%`} trend={data.tendencias.selic} />
      <Indicator label="CDI" value={`${data.cdi}%`} />
      <Indicator label="IPCA" value={`${data.ipca}%`} />
      <Indicator label="INADIMP. PJ" value={`${data.inadimplenciaPj}%`} trend={data.tendencias.inadimplenciaPj} inverse />
      <Indicator label="DÓLAR" value={`R$ ${data.dolar}`} />
    </div>
  );
}

function Indicator({ label, value, trend, inverse }: { label: string, value: string, trend?: string, inverse?: boolean }) {
  let Icon = Minus;
  let color = 'text-slate-400';

  if (trend === 'SUBINDO') {
    Icon = ArrowUp;
    color = inverse ? 'text-red-400' : 'text-emerald-400';
  } else if (trend === 'CAINDO') {
    Icon = ArrowDown;
    color = inverse ? 'text-emerald-400' : 'text-red-400';
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-full px-4 py-1.5 flex items-center gap-2">
      <span className="text-xs font-bold text-slate-500">{label}</span>
      <span className="text-sm font-mono text-white">{value}</span>
      {trend && <Icon size={14} className={color} />}
    </div>
  );
}
