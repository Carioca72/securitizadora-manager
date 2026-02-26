import React from 'react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Tooltip } from 'recharts';

interface RiskRadarProps {
  detalhes: any;
  tipo?: 'CNPJ' | 'CPF';
}

const MAXIMOS_CNPJ = { A: 250, B: 200, C: 150, D: 300, E: 100 };
const MAXIMOS_CPF  = { A: 250, B: 350, C: 200, D: 200, E: 0 };

export function RiskRadar({ detalhes, tipo = 'CNPJ' }: RiskRadarProps) {
  // Guard: don't render without valid detalhes
  if (!detalhes || (!detalhes.blocoA && !detalhes.blocoB)) {
    return (
      <div className="h-[300px] w-full flex items-center justify-center bg-slate-900/30 rounded-xl border border-slate-700/50">
        <p className="text-slate-500 text-sm">Dados insuficientes para o gráfico</p>
      </div>
    );
  }

  const maximos = tipo === 'CPF' ? MAXIMOS_CPF : MAXIMOS_CNPJ;
  const norm = (pontos: number, max: number) =>
    max === 0 ? 50 : Math.min(100, Math.max(0, ((pontos + max) / (max * 2)) * 100));

  const data = [
    { subject: 'Cadastral', A: norm(detalhes.blocoA?.pontos ?? 0, maximos.A), fullMark: 100 },
    { subject: 'Jurídico',  A: norm(detalhes.blocoB?.pontos ?? 0, maximos.B), fullMark: 100 },
    { subject: 'Macro',     A: norm(detalhes.blocoC?.pontos ?? 0, maximos.C), fullMark: 100 },
    { subject: 'Histórico', A: norm(detalhes.blocoD?.pontos ?? 0, maximos.D), fullMark: 100 },
    {
      subject: 'Financeiro',
      A: detalhes.blocoE?.aplicavel ? norm(detalhes.blocoE.pontos, maximos.E) : 50,
      fullMark: 100,
    },
  ];

  return (
    // Explicit pixel height ensures ResponsiveContainer always receives a positive dimension
    <div style={{ width: '100%', height: 300, minHeight: 300 }}>
      <ResponsiveContainer width="100%" height={300}>
        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
          <PolarGrid stroke="#334155" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
          <Radar name="Score" dataKey="A" stroke="#10b981" strokeWidth={2} fill="#10b981" fillOpacity={0.3} />
          <Tooltip
            contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }}
            itemStyle={{ color: '#10b981' }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
