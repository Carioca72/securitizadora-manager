import React from 'react';
import { Save, Plus, Trash2 } from 'lucide-react';
import { trpc } from '../trpc';

export function Configuracoes() {
  const { data: blacklist, refetch: refetchBlacklist } = trpc.configuracoes.getBlacklist.useQuery();
  const { data: whitelist, refetch: refetchWhitelist } = trpc.configuracoes.getWhitelist.useQuery();
  
  const addBlacklistMutation = trpc.configuracoes.addToBlacklist.useMutation({ onSuccess: () => refetchBlacklist() });
  const removeBlacklistMutation = trpc.configuracoes.removeFromBlacklist.useMutation({ onSuccess: () => refetchBlacklist() });

  const addWhitelistMutation = trpc.configuracoes.addToWhitelist.useMutation({ onSuccess: () => refetchWhitelist() });
  const removeWhitelistMutation = trpc.configuracoes.removeFromWhitelist.useMutation({ onSuccess: () => refetchWhitelist() });
  const saveApiKeyMutation = trpc.configuracoes.saveApiKey.useMutation({ onSuccess: () => alert('Chave salva com sucesso!') });

  const [newBlacklistCnpj, setNewBlacklistCnpj] = React.useState('');
  const [newWhitelistCnpj, setNewWhitelistCnpj] = React.useState('');
  const [apiKey, setApiKey] = React.useState('');

  const handleAddBlacklist = () => {
    if (newBlacklistCnpj) {
      addBlacklistMutation.mutate({ cnpj: newBlacklistCnpj, motivo: 'Adicionado manualmente' });
      setNewBlacklistCnpj('');
    }
  };

  const handleAddWhitelist = () => {
    if (newWhitelistCnpj) {
      addWhitelistMutation.mutate({ cnpj: newWhitelistCnpj, motivo: 'Adicionado manualmente' });
      setNewWhitelistCnpj('');
    }
  };

  const handleSaveApiKey = () => {
    if (apiKey) {
      saveApiKeyMutation.mutate({ service: 'TRANSPARENCIA', key: apiKey });
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white">Configurações</h1>

      {/* API Keys */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold text-white mb-6">Chaves de API</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-slate-400 text-sm mb-2">Portal da Transparência (API Key)</label>
            <div className="flex gap-2">
              <input 
                type="password" 
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="••••••••••••••••" 
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <button 
                onClick={handleSaveApiKey}
                disabled={saveApiKeyMutation.isPending}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2"
              >
                <Save size={16} /> {saveApiKeyMutation.isPending ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-1">Necessário para consultar CEIS/CNEP.</p>
          </div>
        </div>
      </div>

      {/* Blacklist */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold text-white mb-6">Blacklist CNPJ</h2>
        
        <div className="flex gap-2 mb-6">
          <input 
            value={newBlacklistCnpj}
            onChange={(e) => setNewBlacklistCnpj(e.target.value)}
            placeholder="CNPJ para bloquear..." 
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <button 
            onClick={handleAddBlacklist}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2"
          >
            <Plus size={16} /> Adicionar
          </button>
        </div>

        <div className="space-y-2">
          {blacklist?.map((item) => (
            <div key={item.cnpj} className="flex items-center justify-between p-3 bg-slate-900 rounded-lg border border-slate-700">
              <div>
                <div className="text-white font-mono">{item.cnpj}</div>
                <div className="text-xs text-slate-500">{item.motivo}</div>
              </div>
              <button 
                onClick={() => removeBlacklistMutation.mutate({ cnpj: item.cnpj })}
                className="text-slate-500 hover:text-red-400"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {blacklist?.length === 0 && <div className="text-slate-500 text-center py-4">Nenhum CNPJ na blacklist</div>}
        </div>
      </div>

      {/* Whitelist */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold text-white mb-6">Whitelist CNPJ</h2>
        
        <div className="flex gap-2 mb-6">
          <input 
            value={newWhitelistCnpj}
            onChange={(e) => setNewWhitelistCnpj(e.target.value)}
            placeholder="CNPJ para aprovar..." 
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <button 
            onClick={handleAddWhitelist}
            className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2"
          >
            <Plus size={16} /> Adicionar
          </button>
        </div>

        <div className="space-y-2">
          {whitelist?.map((item) => (
            <div key={item.cnpj} className="flex items-center justify-between p-3 bg-slate-900 rounded-lg border border-slate-700">
              <div>
                <div className="text-white font-mono">{item.cnpj}</div>
                <div className="text-xs text-slate-500">{item.motivo}</div>
              </div>
              <button 
                onClick={() => removeWhitelistMutation.mutate({ cnpj: item.cnpj })}
                className="text-slate-500 hover:text-red-400"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {whitelist?.length === 0 && <div className="text-slate-500 text-center py-4">Nenhum CNPJ na whitelist</div>}
        </div>
      </div>

      {/* Pesos (Visual Only for now) */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 opacity-50 pointer-events-none">
        <h2 className="text-xl font-bold text-white mb-6">Pesos do Score (Em breve)</h2>
        <div className="space-y-4">
          <div className="flex justify-between text-sm text-slate-400">
            <span>Dados Cadastrais</span>
            <span>25%</span>
          </div>
          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 w-1/4"></div>
          </div>
        </div>
      </div>
    </div>
  );
}
