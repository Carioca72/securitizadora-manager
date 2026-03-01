import 'dotenv/config';
import { initDb } from './src/db';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import * as trpcExpress from '@trpc/server/adapters/express';
import { appRouter } from './src/server/routers/_app';
import { createContext } from './src/server/context';
import cors from 'cors';
import { enrichCnpj, getMacroIndicators } from './src/services/dataAggregator';
import { calculateScore } from './src/services/scoring';
import { db } from './src/db';
import { historicoConsultas } from './src/db/schema';
import { desc } from 'drizzle-orm';
import { runMonitorJob } from './src/services/monitor';

// --- RATE LIMITING ---
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

// Limpeza automática a cada 5 minutos — remove entradas expiradas
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateLimitStore.entries()) {
    if (now > record.resetAt) rateLimitStore.delete(ip);
  }
}, 5 * 60 * 1000);

const RATE_LIMIT_WINDOW = 60000; // 1 minute
const RATE_LIMIT_MAX = 10; // requests

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitStore.get(ip);

  if (!record || now > record.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }

  if (record.count >= RATE_LIMIT_MAX) return false;

  record.count++;
  return true;
}

// --- LOGGING ---
function log(level: 'info' | 'error' | 'warn', message: string, meta: any = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...meta }));
}

async function startServer() {
  try {
    initDb();
    log('info', 'Database initialized');

    // Restaurar API keys persistidas
    try {
      const { configuracoesSistema } = await import('./src/db/schema');
      const configs = await db.select().from(configuracoesSistema);
      configs.forEach(c => { 
        const envKey = c.chave.replace('API_KEY_', '') + '_API_KEY';
        process.env[envKey] = c.valor; 
        log('info', `Restored API Key for ${envKey}`);
      });
    } catch (e) {
      log('warn', 'Failed to restore API keys', { error: e });
    }
  } catch (e) {
    log('error', 'Failed to init DB', { error: e });
  }

  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] }
  });

  // 👇 AQUI ESTÁ A ALTERAÇÃO 👇
  const PORT = process.env.PORT || 3000;

  app.use(cors());
  app.use(express.json());

  // --- WEBSOCKET EVENTS ---
  io.on('connection', (socket) => {
    log('info', 'Client connected to WebSocket', { id: socket.id });
    
    // Send initial macro data on connect — never crash on DB/API failure
    getMacroIndicators()
      .then(macro => { socket.emit('indicador_macro', macro); })
      .catch(err => {
        log('warn', 'getMacroIndicators failed on socket connect', { error: String(err) });
        // Emit safe fallback so frontend doesn't hang
        socket.emit('indicador_macro', {
          selic: 10.5, cdi: 10.4, ipca: 4.0,
          inadimplenciaPj: 2.5, dolar: 5.0,
          tendencias: { selic: 'ESTAVEL', inadimplenciaPj: 'ESTAVEL' },
          source: 'FALLBACK',
        });
      });

    socket.on('disconnect', () => {
      log('info', 'Client disconnected', { id: socket.id });
    });
  });

  // Exported emitters
  const emitKpiUpdate = async () => {
    // In a real app, calculate real KPIs here
    io.emit('kpi_update', { timestamp: Date.now() });
  };

  const emitIndicadorMacro = async () => {
    try {
      const macro = await getMacroIndicators();
      io.emit('indicador_macro', macro);
    } catch (err) {
      log('warn', 'emitIndicadorMacro failed', { error: String(err) });
    }
  };

  // Intervals
  setInterval(emitKpiUpdate, 30000); // 30s
  setInterval(emitIndicadorMacro, 4 * 60 * 60 * 1000); // 4h
  
  // Monitor 24h Job (Mocking 24h with 24h interval, but running once on startup for demo if needed)
  // In production, use node-cron or similar. Here using setInterval.
  setInterval(() => {
    runMonitorJob('CICLO_24H').catch(err => console.error('Auto monitor job failed', err));
  }, 24 * 60 * 60 * 1000); // 24h

  // --- REST API V1 ---
  const apiRouter = express.Router();

  // Middleware: Rate Limit
  apiRouter.use((req, res, next) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      return res.status(429).json({ error: 'Too many requests' });
    }
    next();
  });

  // Middleware: Auth (Simple API Key)
  const authMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const apiKey = req.headers['x-api-key'];
    if (process.env.API_KEY_SECRET && apiKey !== process.env.API_KEY_SECRET) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
  };

  apiRouter.get('/health', (req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  apiRouter.get('/docs', (req, res) => {
    res.json({
      version: '1.0',
      endpoints: [
        { method: 'GET', path: '/api/v1/cnpj/:cnpj', desc: 'Dados básicos CNPJ' },
        { method: 'POST', path: '/api/v1/cnpj/analyze', desc: 'Análise completa com score' },
        { method: 'GET', path: '/api/v1/macro', desc: 'Indicadores macroeconômicos' },
      ]
    });
  });

  apiRouter.get('/cnpj/:cnpj', async (req, res) => {
    try {
      const data = await enrichCnpj(req.params.cnpj);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  apiRouter.post('/cnpj/analyze', async (req, res) => {
    try {
      const { cnpj } = req.body;
      if (!cnpj) return res.status(400).json({ error: 'CNPJ required' });

      const data = await enrichCnpj(cnpj);
      const score = await calculateScore(data);
      
      // Emit event
      io.emit('nova_operacao', { cnpj, score: score.score, classificacao: score.classificacao });

      res.json({ data, score });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  apiRouter.get('/macro', async (req, res) => {
    const data = await getMacroIndicators();
    res.json(data);
  });

  apiRouter.get('/historico', authMiddleware, async (req, res) => {
    const history = await db.select().from(historicoConsultas).orderBy(desc(historicoConsultas.createdAt)).limit(50);
    res.json(history);
  });

  app.use('/api/v1', apiRouter);

  // --- TRPC ---
  app.use(
    '/trpc',
    trpcExpress.createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // --- VITE ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    log('info', `Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();