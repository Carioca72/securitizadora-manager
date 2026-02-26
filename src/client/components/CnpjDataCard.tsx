import React from 'react';
import { MapPin, Building, Calendar, DollarSign, Activity } from 'lucide-react';
import { differenceInYears, parse } from 'date-fns';

interface CnpjDataCardProps {
  data: any;
}

export function CnpjDataCard({ data }: CnpjDataCardProps) {
  const calculateActivityTime = (startDate: string) => {
    if (!startDate) return null;
    try {
      // Try parsing DD/MM/YYYY or YYYY-MM-DD
      let date = parse(startDate, 'dd/MM/yyyy', new Date());
      if (isNaN(date.getTime())) {
         date = new Date(startDate);
      }
      if (isNaN(date.getTime())) return null;
      return differenceInYears(new Date(), date);
    } catch (e) {
      return null;
    }
  };

  const activityTime = calculateActivityTime(data.dataAbertura);

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-6 border-b border-slate-700">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold text-white">{data.razaoSocial}</h2>
            <p className="text-slate-400 text-sm">{data.nomeFantasia}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
            data.situacao === 'ATIVA' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
          }`}>
            {data.situacao}
          </span>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Item icon={Building} label="CNPJ" value={data.cnpj} />
          <Item 
            icon={Calendar} 
            label="Abertura" 
            value={data.dataAbertura} 
            subtext={activityTime ? `${activityTime} anos de atividade` : undefined}
          />
          <Item icon={DollarSign} label="Capital Social" value={`R$ ${data.capitalSocial?.toLocaleString('pt-BR')}`} />
          <Item icon={Activity} label="Porte" value={data.porte} />
        </div>
        <div className="space-y-4">
          <Item icon={MapPin} label="Endereço" value={`${data.logradouro}, ${data.bairro}`} />
          <Item icon={MapPin} label="Município/UF" value={`${data.municipio} - ${data.uf}`} />
          <Item icon={Activity} label="Natureza Jurídica" value={data.naturezaJuridica} />
          <div className="pt-2">
            <div className="text-xs text-slate-500 uppercase mb-1">CNAE Principal</div>
            <div className="text-sm text-slate-300 bg-slate-900 p-2 rounded">
              {data.cnae?.[0]?.codigo} - {data.cnae?.[0]?.descricao}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 p-4 border-t border-slate-700">
        <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Quadro Societário (QSA)</h4>
        <div className="flex flex-wrap gap-2">
          {data.qsa?.map((socio: any, i: number) => (
            <div key={i} className="bg-slate-800 border border-slate-700 px-3 py-2 rounded-lg text-sm text-slate-300">
              <span className="font-bold">{socio.nome_socio}</span>
              <span className="text-slate-500 ml-2 text-xs">{socio.qualificacao_socio}</span>
            </div>
          ))}
          {(!data.qsa || data.qsa.length === 0) && <span className="text-slate-500 text-sm">Sem dados de sócios</span>}
        </div>
      </div>
    </div>
  );
}

function Item({ icon: Icon, label, value, subtext }: { icon: any, label: string, value: string, subtext?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-slate-700/50 rounded-lg text-slate-400">
        <Icon size={16} />
      </div>
      <div>
        <div className="text-xs text-slate-500 uppercase">{label}</div>
        <div className="text-sm text-white font-medium">{value || '-'}</div>
        {subtext && <div className="text-xs text-slate-400">{subtext}</div>}
      </div>
    </div>
  );
}
