import React from 'react';

export const OriginTag = ({ type }: { type?: string }) => {
  if (!type) return null;
  
  // Normalize type to uppercase to match keys
  const normalizedType = type.toUpperCase();
  
  const colors: Record<string, string> = {
    REAL: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    ESTIMADO: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
    INFERIDO: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    IBGE_PNAD: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    BACEN_SGS: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    CACHE: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
    FALLBACK: 'bg-red-500/10 text-red-500 border-red-500/20'
  };

  const colorClass = colors[normalizedType] || colors.INFERIDO;

  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${colorClass} ml-1`}>
      {normalizedType}
    </span>
  );
};
