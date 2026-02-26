import React from 'react';
import { Building2, Scale, TrendingUp, History, PieChart } from 'lucide-react';

interface ScoreBreakdownProps {
  detalhes: any; // Using any for simplicity, should match ScoreDetalhes
}

export function ScoreBreakdown({ detalhes }: ScoreBreakdownProps) {
  const blocks = [
    { key: 'blocoA', label: 'Dados Cadastrais', icon: Building2, max: 250, color: 'bg-blue-500' },
    { key: 'blocoB', label: 'Risco Jurídico', icon: Scale, max: 200, color: 'bg-red-500' },
    { key: 'blocoC', label: 'Contexto Macro', icon: TrendingUp, max: 150, color: 'bg-purple-500' },
    { key: 'blocoD', label: 'Histórico Interno', icon: History, max: 300, color: 'bg-emerald-500' },
    { key: 'blocoE', label: 'Dados CVM', icon: PieChart, max: 100, color: 'bg-amber-500', hidden: !detalhes.blocoE?.aplicavel },
  ];

  return (
    <div className="space-y-4">
      {blocks.filter(b => !b.hidden).map((block) => {
        const data = detalhes[block.key];
        const points = data?.pontos || 0;
        const percent = Math.max(0, Math.min(100, (points / block.max) * 100));
        
        return (
          <div key={block.key} className="bg-slate-900/50 p-3 rounded-lg border border-slate-800">
            <div className="flex items-center gap-3 mb-2">
              <div className={`p-1.5 rounded bg-slate-800 text-slate-400`}>
                <block.icon size={16} />
              </div>
              <div className="flex-1">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300 font-medium">{block.label}</span>
                  <span className="text-white font-bold">{points} <span className="text-slate-500 font-normal">/ {block.max}</span></span>
                </div>
              </div>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div 
                className={`h-full ${block.color} transition-all duration-1000`} 
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
