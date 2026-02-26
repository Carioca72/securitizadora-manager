import React from 'react';
import { LayoutDashboard, Users, FileText, Settings, Bell, ShieldAlert, History, BookOpen, UserCheck, ListTodo } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { trpc } from '../trpc';

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: alertasStats } = trpc.alertas.getStats.useQuery(undefined, { refetchInterval: 30000 });

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 hidden md:flex flex-col">
        <div className="p-6">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-xl">
            <ShieldAlert className="w-8 h-8" />
            <span>SECURITIZADORA</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 uppercase tracking-wider">Motor de Crédito v2.0</div>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4 overflow-y-auto">
          <NavItem href="/" icon={<LayoutDashboard />} label="Dashboard" active={location === '/'} />
          <NavItem href="/sacados" icon={<Users />} label="Consulta CNPJ" active={location === '/sacados'} />
          <NavItem href="/cpf" icon={<UserCheck />} label="Consulta CPF" active={location === '/cpf'} />
          <NavItem href="/historico" icon={<History />} label="Histórico" active={location === '/historico'} />
          <NavItem href="/tarefas" icon={<ListTodo />} label="Tarefas" active={location === '/tarefas'} />
          <NavItem href="/relatorios" icon={<FileText />} label="Relatórios IA" active={location === '/relatorios'} />
          <NavItem href="/alertas" icon={<Bell />} label="Alertas" badge={alertasStats?.active?.toString()} active={location === '/alertas'} />
          <NavItem href="/api-docs" icon={<BookOpen />} label="API Docs" active={location === '/api-docs'} />
          <NavItem href="/configuracoes" icon={<Settings />} label="Configurações" active={location === '/configuracoes'} />
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold">
              AD
            </div>
            <div>
              <div className="text-white text-sm font-medium">Admin User</div>
              <div className="text-slate-500 text-xs">admin@securitizadora.com</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, badge, href }: { icon: React.ReactNode, label: string, active?: boolean, badge?: string, href: string }) {
  return (
    <Link href={href} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
        active 
          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
      }`}>
        {React.cloneElement(icon as React.ReactElement<{ size?: number }>, { size: 20 })}
        <span className="font-medium text-sm">{label}</span>
        {badge && (
          <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            {badge}
          </span>
        )}
    </Link>
  );
}
