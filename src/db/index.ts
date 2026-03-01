
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import * as schema from './schema';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

// Carrega variáveis de ambiente do arquivo .env
dotenv.config();

let db: ReturnType<typeof drizzle> | ReturnType<typeof drizzlePostgres>;

// Verifica se a DATABASE_URL (para Postgres) está definida no ambiente
if (process.env.DATABASE_URL) {
  console.log('[DB] Connecting to Postgres...');
  // Cria a conexão para o modo de produção (Vercel, etc.)
  const client = postgres(process.env.DATABASE_URL, { ssl: 'require' });
  db = drizzlePostgres(client, { schema });
  // NOTA: A migração para Postgres deve ser tratada separadamente,
  // geralmente com um script de migração explícito.
  console.log('[DB] Connected to Postgres.');
} else {
  console.log('[DB] Using local SQLite database...');
  // Mantém a configuração local com SQLite para desenvolvimento
  const sqlite = new Database('./data/securitizadora.db');
  db = drizzle(sqlite, { schema });
  
  // A migração automática continua funcionando para o desenvolvimento local
  console.log('[DB] Running local migrations...');
  migrate(db, { migrationsFolder: 'drizzle' });
  console.log('[DB] Local migrations complete.');
}

export { db };
