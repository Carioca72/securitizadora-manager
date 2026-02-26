import React from 'react';
import { trpc } from '../trpc';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { Activity, AlertTriangle, CheckCircle, DollarSign, Search } from 'lucide-react';
import { MacroIndicators } from '../components/MacroIndicators';
import { AlertasFeed } from '../components/AlertasFeed';

const COLORS = ['#10b981', '#f59e0b', '#ef4444'];

export function Dashboard() {
  const { data: stats } = trpc.dashboard.getStats.useQuery(undefined, { refetchInterval: 30000 });
  const { data: chartData } = trpc.dashboard.getChartData.useQuery();
  const { data: macro } = trpc.dashboard.getMacro.useQuery();
  const { data: distribution } = trpc.dashboard.getDistribution.useQuery();
  const { data: macroHistory } = trpc.dashboard.getMacroHistory.useQuery(
    undefined, { staleTime: 4 * 60 * 60 * 1000 }
  );

  // Use real distribution data if available, otherwise fallback to stats
  const pieData = distribution || [
    { name: 'Aprovados', value: stats?.aprovacoes || 0 },
    { name: 'Análise', value: (stats?.totalConsultas || 0) - (stats?.aprovacoes || 0) - (stats?.rejeicoes || 0) },
    { name: 'Rejeitados', value: stats?.rejeicoes || 0 },
  ];

  const macroChartData = macroHistory || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-3xl font-bold text-white">Cockpit de Risco</h1>
        <MacroIndicators />
      </div>
      
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-slate-400 text-sm font-medium">Total Consultas</h3>
            <Search className="text-blue-400 w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.totalConsultas || 0}</div>
          <div className="text-xs text-slate-400 mt-2">Histórico completo</div>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-slate-400 text-sm font-medium">Score Médio</h3>
            <Activity className="text-emerald-400 w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.scoreMedio || 0}</div>
          <div className="text-xs text-slate-400 mt-2">Risco da carteira</div>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-slate-400 text-sm font-medium">Taxa Aprovação</h3>
            <CheckCircle className="text-emerald-400 w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.taxaAprovacao || 0}%</div>
          <div className="text-xs text-emerald-400 mt-2">Automática</div>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-slate-400 text-sm font-medium">Consultas Hoje</h3>
            <Activity className="text-blue-400 w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.consultasHoje || 0}</div>
          <div className="text-xs text-slate-400 mt-2">Volume diário</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <h3 className="text-white font-semibold mb-6">Volume de Consultas (30 dias)</h3>
          {chartData && chartData.length > 0 ? (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#94a3b8" tickFormatter={(val) => val.split('-').slice(1).join('/')} />
                  <YAxis stroke="#94a3b8" />
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
                  <Area type="monotone" dataKey="count" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[300px] flex items-center justify-center">
              <p className="text-slate-500 text-sm">Nenhum dado de consultas ainda</p>
            </div>
          )}
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <h3 className="text-white font-semibold mb-6">Decisões</h3>
          {pieData && pieData.some(d => d.value > 0) ? (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[300px] flex items-center justify-center">
              <p className="text-slate-500 text-sm">Nenhuma decisão registrada</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <h3 className="text-white font-semibold mb-6">Indicadores Macro (12 meses)</h3>
          {macroChartData && macroChartData.length > 0 ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={macroChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
                  <Line type="monotone" dataKey="selic" stroke="#10b981" strokeWidth={2} />
                  <Line type="monotone" dataKey="ipca" stroke="#f59e0b" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[250px] flex items-center justify-center">
              <p className="text-slate-500 text-sm">Dados macro indisponíveis</p>
            </div>
          )}
        </div>

        <AlertasFeed />
      </div>
    </div>
  );
}
