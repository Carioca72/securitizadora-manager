import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpBatchLink } from '@trpc/client';
import { useState } from 'react';
import { trpc } from './client/trpc';
import { Dashboard } from './client/pages/Dashboard';
import { Sacados } from './client/pages/Sacados';
import { ConsultaCpf } from './client/pages/ConsultaCpf';
import { Historico } from './client/pages/Historico';
import { Relatorios } from './client/pages/Relatorios';
import { ApiDocs } from './client/pages/ApiDocs';
import { Configuracoes } from './client/pages/Configuracoes';
import { Alertas } from './client/pages/Alertas';
import { Tarefas } from './client/pages/Tarefas';
import { Layout } from './client/components/Layout';
import { Switch, Route } from 'wouter';
import './index.css';

export default function App() {
  const [queryClient] = useState(() => new QueryClient());
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        httpBatchLink({
          url: '/trpc',
        }),
      ],
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <Layout>
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/sacados" component={Sacados} />
            <Route path="/cpf" component={ConsultaCpf} />
            <Route path="/historico" component={Historico} />
            <Route path="/relatorios" component={Relatorios} />
            <Route path="/api-docs" component={ApiDocs} />
            <Route path="/configuracoes" component={Configuracoes} />
            <Route path="/alertas" component={Alertas} />
            <Route path="/tarefas" component={Tarefas} />
            <Route>404: Page Not Found</Route>
          </Switch>
        </Layout>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
