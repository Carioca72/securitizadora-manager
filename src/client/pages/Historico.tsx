import React, { useState } from 'react';
import { trpc } from '../trpc';
import { FileText, Trash2, Download, Filter, Search, X, Eye, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';
import { keepPreviousData } from '@tanstack/react-query';

export function Historico() {
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({
    tipo: '' as 'CNPJ' | 'CPF' | '',
    classificacao: '' as 'APROVAR' | 'ANALISE_MANUAL' | 'REJEITAR' | '',
    search: '',
    origemConsulta: '' as 'MANUAL' | 'MONITOR_24H' | '',
    dataInicio: '',
    dataFim: '',
  });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'TODAS' | 'ALTERACOES'>('TODAS');

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), 500);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const { data, isLoading, refetch } = trpc.historico.list.useQuery({
    limit: 20,
    offset: page * 20,
    tipo: filters.tipo || undefined,
    classificacao: filters.classificacao || undefined,
    origemConsulta: filters.origemConsulta || undefined,
    search: debouncedSearch || undefined,
    dataInicio: filters.dataInicio || undefined,
    dataFim: filters.dataFim || undefined,
  }, { placeholderData: keepPreviousData });

  const { data: changes } = trpc.historico.getChanges.useQuery(undefined, { 
    enabled: activeTab === 'ALTERACOES' 
  });

  const exportMutation = trpc.historico.exportData.useMutation();
  const deleteMutation = trpc.historico.delete.useMutation({ onSuccess: () => refetch() });

  const handleExport = async (formato: 'json' | 'csv' | 'xlsx') => {
    if (formato === 'xlsx') {
      const res = await exportMutation.mutateAsync({
        ...filters,
        tipo: filters.tipo || undefined,
        classificacao: filters.classificacao || undefined,
        origemConsulta: filters.origemConsulta || undefined,
        search: debouncedSearch || undefined,
        dataInicio: filters.dataInicio || undefined,
        dataFim: filters.dataFim || undefined,
        formato: 'json' // Get JSON to convert to XLSX client-side
      });
      const data = JSON.parse(res);
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Historico");
      XLSX.writeFile(wb, `historico_${new Date().toISOString().slice(0,10)}.xlsx`);
    } else {
      const res = await exportMutation.mutateAsync({
        ...filters,
        tipo: filters.tipo || undefined,
        classificacao: filters.classificacao || undefined,
        origemConsulta: filters.origemConsulta || undefined,
        search: debouncedSearch || undefined,
        dataInicio: filters.dataInicio || undefined,
        dataFim: filters.dataFim || undefined,
        formato: formato
      });
      
      const blob = new Blob([res], { type: formato === 'json' ? 'application/json' : 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `historico_${new Date().toISOString().slice(0,10)}.${formato}`;
      a.click();
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Tem certeza? Esta ação é irreversível (LGPD).')) {
      await deleteMutation.mutateAsync({ id });
    }
  };

  const monitorMutation = trpc.monitor.triggerJob.useMutation();

  const handleMonitorTrigger = async () => {
    if (confirm('Deseja iniciar a verificação de atualizações para TODOS os documentos monitorados? Isso pode demorar.')) {
      monitorMutation.mutate();
      alert('Verificação iniciada em segundo plano. Acompanhe na aba "Alterações Detectadas".');
    }
  };

  const displayData = activeTab === 'TODAS' ? data?.items : changes;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-white">Histórico de Consultas</h1>
        <div className="flex gap-2">
          <button onClick={handleMonitorTrigger} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors">
            <RefreshCw size={16} /> Verificar Atualizações Agora
          </button>
          <div className="flex bg-slate-800 rounded-lg border border-slate-700 p-1">
            <button onClick={() => handleExport('xlsx')} className="px-3 py-1 text-slate-400 hover:text-white text-xs font-medium">Excel</button>
            <div className="w-px bg-slate-700 mx-1"></div>
            <button onClick={() => handleExport('csv')} className="px-3 py-1 text-slate-400 hover:text-white text-xs font-medium">CSV</button>
            <div className="w-px bg-slate-700 mx-1"></div>
            <button onClick={() => handleExport('json')} className="px-3 py-1 text-slate-400 hover:text-white text-xs font-medium">JSON</button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-slate-700">
        <button 
          className={`pb-2 px-4 font-medium text-sm transition-colors border-b-2 ${activeTab === 'TODAS' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}
          onClick={() => setActiveTab('TODAS')}
        >
          Todas as Consultas
        </button>
        <button 
          className={`pb-2 px-4 font-medium text-sm transition-colors border-b-2 ${activeTab === 'ALTERACOES' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}
          onClick={() => setActiveTab('ALTERACOES')}
        >
          Alterações Detectadas
        </button>
      </div>

      {/* Filters */}
      {activeTab === 'TODAS' && (
        <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex flex-wrap gap-4 items-center">
          <Filter className="text-slate-400" size={20} />
          
          <select 
            className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            value={filters.tipo}
            onChange={(e) => setFilters({...filters, tipo: e.target.value as any})}
          >
            <option value="">Todos os Tipos</option>
            <option value="CNPJ">CNPJ</option>
            <option value="CPF">CPF</option>
          </select>

          <select 
            className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            value={filters.classificacao}
            onChange={(e) => setFilters({...filters, classificacao: e.target.value as any})}
          >
            <option value="">Todas Classificações</option>
            <option value="APROVAR">Aprovar</option>
            <option value="ANALISE_MANUAL">Análise Manual</option>
            <option value="REJEITAR">Rejeitar</option>
          </select>

          <select 
            className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            value={filters.origemConsulta}
            onChange={(e) => setFilters({...filters, origemConsulta: e.target.value as any})}
          >
            <option value="">Todas Origens</option>
            <option value="MANUAL">Manual</option>
            <option value="MONITOR_24H">Monitor 24h</option>
          </select>

          <input 
            type="date"
            className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            value={filters.dataInicio}
            onChange={(e) => setFilters({...filters, dataInicio: e.target.value})}
          />
          <span className="text-slate-500">-</span>
          <input 
            type="date"
            className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
            value={filters.dataFim}
            onChange={(e) => setFilters({...filters, dataFim: e.target.value})}
          />

          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 text-slate-500" size={16} />
            <input 
              placeholder="Buscar por documento ou nome..." 
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg pl-10 pr-4 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
              value={filters.search}
              onChange={(e) => setFilters({...filters, search: e.target.value})}
            />
          </div>

          <button 
            onClick={() => setFilters({ tipo: '', classificacao: '', search: '', origemConsulta: '', dataInicio: '', dataFim: '' })}
            className="text-slate-400 hover:text-white text-sm underline"
          >
            Limpar
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-900 text-slate-400 text-xs uppercase font-medium">
            <tr>
              <th className="px-6 py-4">Data</th>
              <th className="px-6 py-4">Tipo</th>
              <th className="px-6 py-4">Documento</th>
              <th className="px-6 py-4">Razão Social / Nome</th>
              <th className="px-6 py-4">Score</th>
              <th className="px-6 py-4">Classificação</th>
              <th className="px-6 py-4">Origem</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {isLoading ? (
              <tr><td colSpan={8} className="px-6 py-8 text-center text-slate-500">Carregando...</td></tr>
            ) : displayData?.length === 0 ? (
              <tr><td colSpan={8} className="px-6 py-8 text-center text-slate-500">Nenhum registro encontrado</td></tr>
            ) : (
              displayData?.map((item: any) => (
                <tr key={item.id} className="hover:bg-slate-700/50 transition-colors">
                  <td className="px-6 py-4 text-slate-300 text-sm">
                    {format(new Date(item.createdAt!), 'dd/MM/yyyy HH:mm')}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-xs font-bold px-2 py-1 rounded ${
                      item.tipo === 'CNPJ' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
                    }`}>
                      {item.tipo}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-white font-mono text-sm">{item.documento}</td>
                  <td className="px-6 py-4 text-white text-sm truncate max-w-[200px]">{item.razaoSocial}</td>
                  <td className="px-6 py-4">
                    <span className={`font-bold ${
                      (item.score || 0) > 700 ? 'text-emerald-400' : (item.score || 0) > 400 ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                      {item.score}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                      item.classificacao === 'APROVAR' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      item.classificacao === 'REJEITADO' || item.classificacao === 'REJEITAR' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                      'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                    }`}>
                      {item.classificacao}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-400 text-xs">
                    {item.origemConsulta || 'MANUAL'}
                  </td>
                  <td className="px-6 py-4 text-right flex justify-end gap-2">
                    <button 
                      onClick={() => setSelectedItem(item)}
                      className="p-2 text-slate-400 hover:text-white hover:bg-slate-600 rounded-lg transition-colors" 
                      title="Ver Detalhes"
                    >
                      <Eye size={16} />
                    </button>
                    <button 
                      onClick={() => handleDelete(item.id)}
                      className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors" 
                      title="Deletar (LGPD)"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      
      {/* Pagination (Simple) */}
      {activeTab === 'TODAS' && (
        <div className="flex justify-between items-center text-slate-400 text-sm">
          <div>
            Mostrando {data?.items.length || 0} de {data?.totalCount || 0} registros
          </div>
          <div className="flex gap-2">
            <button 
              disabled={page === 0}
              onClick={() => setPage(p => p - 1)}
              className="px-4 py-2 bg-slate-800 text-white rounded-lg disabled:opacity-50 hover:bg-slate-700"
            >
              Anterior
            </button>
            <button 
              disabled={!data || (page + 1) * 20 >= data.totalCount}
              onClick={() => setPage(p => p + 1)}
              className="px-4 py-2 bg-slate-800 text-white rounded-lg disabled:opacity-50 hover:bg-slate-700"
            >
              Próxima
            </button>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-xl border border-slate-700 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in zoom-in-50 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-800">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <FileText className="text-emerald-500" /> Detalhes da Consulta
              </h2>
              <button onClick={() => setSelectedItem(null)} className="text-slate-400 hover:text-white">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-800 p-4 rounded-lg">
                  <div className="text-xs text-slate-500 uppercase">Documento</div>
                  <div className="text-white font-mono font-bold">{selectedItem.documento}</div>
                </div>
                <div className="bg-slate-800 p-4 rounded-lg">
                  <div className="text-xs text-slate-500 uppercase">Data</div>
                  <div className="text-white">{format(new Date(selectedItem.createdAt), 'dd/MM/yyyy HH:mm')}</div>
                </div>
                <div className="bg-slate-800 p-4 rounded-lg">
                  <div className="text-xs text-slate-500 uppercase">Score</div>
                  <div className="text-emerald-400 font-bold text-xl">{selectedItem.score}</div>
                </div>
                <div className="bg-slate-800 p-4 rounded-lg">
                  <div className="text-xs text-slate-500 uppercase">Classificação</div>
                  <div className="text-white font-bold">{selectedItem.classificacao}</div>
                </div>
              </div>

              <div>
                <h3 className="text-white font-bold mb-2">Dados Completos (JSON)</h3>
                <pre className="bg-slate-950 p-4 rounded-lg text-xs text-slate-300 overflow-auto max-h-60 font-mono border border-slate-800">
                  {JSON.stringify(JSON.parse(selectedItem.dadosCompletos || '{}'), null, 2)}
                </pre>
              </div>

              {selectedItem.relatorioGemini && (
                <div>
                  <h3 className="text-white font-bold mb-2">Relatório IA</h3>
                  <div className="bg-slate-800 p-4 rounded-lg text-slate-300 text-sm max-h-60 overflow-auto whitespace-pre-wrap">
                    {selectedItem.relatorioGemini}
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-slate-800 flex justify-end gap-2">
              <button onClick={() => window.print()} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700">
                Imprimir
              </button>
              <button onClick={() => setSelectedItem(null)} className="px-4 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
