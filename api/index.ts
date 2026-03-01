// Este arquivo serve como o ponto de entrada para a API no ambiente Vercel.
// Ele simplesmente importa e exporta o handler tRPC principal.

import { appRouter } from '../src/server/routers/_app';
import { createTRPCHandler } from '../src/server/handler';

// O Vercel procurará por um handler padrão exportado deste arquivo.
export default createTRPCHandler(appRouter);
