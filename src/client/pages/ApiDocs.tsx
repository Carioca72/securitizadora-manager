import React from 'react';
import { Play, Copy } from 'lucide-react';

export function ApiDocs() {
  const endpoints = [
    { method: 'GET', path: '/api/v1/cnpj/:cnpj', desc: 'Retorna dados enriquecidos de um CNPJ (cacheado)' },
    { method: 'POST', path: '/api/v1/cnpj/analyze', desc: 'Realiza análise completa, calcula score e salva histórico' },
    { method: 'GET', path: '/api/v1/score/:cnpj', desc: 'Retorna apenas o score e classificação atual' },
    { method: 'GET', path: '/api/v1/macro', desc: 'Retorna indicadores macroeconômicos (Selic, IPCA, etc)' },
    { method: 'GET', path: '/api/v1/historico', desc: 'Lista últimas consultas (Requer autenticação)' },
  ];

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">API REST Pública v1.0</h1>
          <p className="text-slate-400">Documentação para integração de sistemas externos</p>
        </div>
        <div className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700 font-mono text-sm text-emerald-400">
          Base URL: {window.location.origin}/api/v1
        </div>
      </div>

      {/* Auth Section */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold text-white mb-4">Autenticação</h2>
        <p className="text-slate-400 mb-4">
          Para endpoints privados, envie o header <code className="bg-slate-900 px-2 py-1 rounded text-emerald-400">x-api-key</code>.
        </p>
        <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-sm text-slate-300 flex justify-between items-center">
          <span>x-api-key: seu_segredo_aqui</span>
          <Copy size={14} className="cursor-pointer hover:text-white" />
        </div>
      </div>

      {/* Endpoints */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-white">Endpoints</h2>
        {endpoints.map((ep, i) => (
          <div key={i} className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
            <div className="p-4 flex items-center gap-4 border-b border-slate-700/50 bg-slate-800/50">
              <span className={`px-3 py-1 rounded text-xs font-bold ${
                ep.method === 'GET' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'
              }`}>
                {ep.method}
              </span>
              <span className="font-mono text-white text-sm">{ep.path}</span>
              <span className="text-slate-500 text-sm flex-1 text-right">{ep.desc}</span>
            </div>
            <div className="p-4 bg-slate-950">
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs text-slate-500 uppercase font-bold">Exemplo cURL</span>
                <button className="text-slate-500 hover:text-white"><Play size={14} /></button>
              </div>
              <pre className="font-mono text-xs text-slate-400 overflow-x-auto">
                curl -X {ep.method} "{window.location.origin}{ep.path.replace(':cnpj', '00000000000191')}" \
                {ep.path.includes('historico') ? '\n  -H "x-api-key: secret"' : ''}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
