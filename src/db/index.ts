import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import * as fs from 'fs';
import * as path from 'path';

const DB_PATH = 'securitizadora.db';

function openDatabase(): Database.Database {
  // If DB exists, check integrity before using
  if (fs.existsSync(DB_PATH)) {
    try {
      const testDb = new Database(DB_PATH, { readonly: true });
      const result = testDb.pragma('integrity_check') as { integrity_check: string }[];
      testDb.close();
      if (!result || result[0]?.integrity_check !== 'ok') {
        console.warn('[DB] integrity_check failed — recreating database...');
        fs.renameSync(DB_PATH, `${DB_PATH}.corrupt.${Date.now()}`);
      } else {
        console.log('[DB] integrity_check passed');
      }
    } catch (e) {
      console.warn('[DB] Could not check integrity, recreating:', e);
      try { fs.renameSync(DB_PATH, `${DB_PATH}.corrupt.${Date.now()}`); } catch {}
    }
  }

  const db = new Database(DB_PATH);
  // WAL mode: prevents corruption under concurrent reads/writes
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  return db;
}

export const sqlite = openDatabase();
export const db = drizzle(sqlite, { schema });

// Helper to initialize DB (create tables if not exist)
export function initDb() {
  const queries = [
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT DEFAULT 'viewer',
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS empresas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cnpj TEXT NOT NULL UNIQUE,
      razao_social TEXT NOT NULL,
      nome_fantasia TEXT,
      data_abertura TEXT,
      capital_social REAL,
      porte TEXT,
      natureza_juridica TEXT,
      situacao_cadastral TEXT,
      uf TEXT,
      cidade TEXT,
      bairro TEXT,
      logradouro TEXT,
      cep TEXT,
      created_at INTEGER DEFAULT (unixepoch()),
      updated_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS carteiras (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      descricao TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS cedentes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empresa_id INTEGER REFERENCES empresas(id),
      health_score INTEGER DEFAULT 100,
      limite_credito REAL,
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS sacados (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empresa_id INTEGER REFERENCES empresas(id),
      tipo TEXT DEFAULT 'PJ',
      score INTEGER,
      risco TEXT,
      limite_exposicao REAL,
      ultima_consulta INTEGER,
      total_consultas INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS titulos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chave_nfe TEXT UNIQUE NOT NULL,
      numero TEXT,
      serie TEXT,
      valor REAL NOT NULL,
      data_emissao TEXT NOT NULL,
      data_vencimento TEXT NOT NULL,
      cedente_id INTEGER REFERENCES cedentes(id),
      sacado_id INTEGER REFERENCES sacados(id),
      carteira_id INTEGER REFERENCES carteiras(id),
      status TEXT DEFAULT 'PENDENTE',
      status_nfe TEXT DEFAULT 'NAO_INFORMADA',
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS analise_risco (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo_id INTEGER REFERENCES titulos(id),
      pd REAL,
      lgd REAL,
      ead REAL,
      el REAL,
      calculated_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS scoring_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      score INTEGER NOT NULL,
      details TEXT,
      expires_at INTEGER NOT NULL,
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS historico_decisoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo_id INTEGER REFERENCES titulos(id),
      decisao TEXT NOT NULL,
      motivo TEXT,
      user_id INTEGER REFERENCES users(id),
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS nfe_registry (
      chave TEXT PRIMARY KEY,
      data_processamento INTEGER DEFAULT (unixepoch()),
      origem TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS cnpj_blacklist (
      cnpj TEXT PRIMARY KEY,
      motivo TEXT,
      adicionado_em INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS alertas_fraude (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL,
      descricao TEXT,
      nivel TEXT DEFAULT 'ALERTA',
      resolvido BOOLEAN DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS cnpj_data_cache (
      cnpj TEXT PRIMARY KEY,
      dados TEXT,
      updated_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS indicadores_macro (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      valor REAL NOT NULL,
      data_referencia TEXT,
      updated_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS historico_consultas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL,
      documento TEXT NOT NULL,
      razao_social TEXT,
      score INTEGER,
      classificacao TEXT,
      blocked BOOLEAN,
      motivo_block TEXT,
      dados_completos TEXT,
      score_detalhes TEXT,
      relatorio_gemini TEXT,
      duracao_ms INTEGER,
      apis_consultadas TEXT,
      origem_consulta TEXT DEFAULT 'MANUAL',
      dados_anteriores TEXT,
      rating TEXT,
      cluster_id INTEGER,
      p_default REAL,
      analise_risco TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS indicadores_macro_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      selic REAL,
      cdi REAL,
      ipca REAL,
      inadimplencia_pj REAL,
      inadimplencia_pf REAL,
      dolar REAL,
      euro REAL,
      atualizado_em INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS cnpj_whitelist (
      cnpj TEXT PRIMARY KEY,
      motivo TEXT,
      limite_especial REAL,
      adicionado_por TEXT,
      adicionado_em INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS configuracoes_sistema (
      chave TEXT PRIMARY KEY,
      valor TEXT NOT NULL,
      updated_at INTEGER DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS monitoramento_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL,
      total_docs INTEGER DEFAULT 0,
      processados INTEGER DEFAULT 0,
      alteracoes INTEGER DEFAULT 0,
      erros INTEGER DEFAULT 0,
      iniciado_em INTEGER DEFAULT (unixepoch()),
      concluido_em INTEGER,
      status TEXT DEFAULT 'EXECUTANDO'
    )`
  ];

  queries.forEach(q => {
    try { sqlite.exec(q); } catch (e) { console.error('[DB] Failed to exec query:', e); }
  });

  const ensureColumn = (table: string, column: string, definition: string) => {
    try {
      const columns = sqlite.pragma(`table_info(${table})`) as any[];
      const exists = columns.some(c => c.name === column);
      if (!exists) {
        console.log(`Migrating: Adding ${column} to ${table}`);
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      }
    } catch (e) {
      console.error(`Error ensuring column ${column} on ${table}:`, e);
    }
  };

  ensureColumn('historico_consultas', 'origem_consulta', "TEXT DEFAULT 'MANUAL'");
  ensureColumn('historico_consultas', 'dados_anteriores', 'TEXT');
  ensureColumn('historico_consultas', 'rating', 'TEXT');
  ensureColumn('historico_consultas', 'cluster_id', 'INTEGER');
  ensureColumn('historico_consultas', 'p_default', 'REAL');
  ensureColumn('historico_consultas', 'analise_risco', 'TEXT');
  ensureColumn('historico_consultas', 'relatorio_gemini', 'TEXT');
  ensureColumn('historico_consultas', 'duracao_ms', 'INTEGER');
  ensureColumn('historico_consultas', 'apis_consultadas', 'TEXT');
  ensureColumn('historico_consultas', 'score_detalhes', 'TEXT');
  ensureColumn('historico_consultas', 'dados_completos', 'TEXT');
  ensureColumn('historico_consultas', 'status_consulta', 'TEXT');
  ensureColumn('historico_consultas', 'score_confiabilidade', 'INTEGER');
  ensureColumn('historico_consultas', 'payload_bruto', 'TEXT');
  ensureColumn('historico_consultas', 'projecao_divida', 'TEXT');
  ensureColumn('historico_consultas', 'macro_indicadores', 'TEXT');
  ensureColumn('historico_consultas', 'origem_dados', 'TEXT');
  ensureColumn('sacados', 'tipo', "TEXT DEFAULT 'PJ'");
  ensureColumn('sacados', 'ultima_consulta', 'INTEGER');
  ensureColumn('sacados', 'total_consultas', 'INTEGER DEFAULT 0');

  try {
    const geminiKey = 'AIzaSyB9U0fADT2GE12WYO0PJvnt0-alpgJGHZc';
    const exists = sqlite.prepare("SELECT chave FROM configuracoes_sistema WHERE chave = 'API_KEY_GEMINI'").get();
    if (!exists) {
      sqlite.prepare("INSERT INTO configuracoes_sistema (chave, valor) VALUES ('API_KEY_GEMINI', ?)").run(geminiKey);
    } else {
      sqlite.prepare("UPDATE configuracoes_sistema SET valor = ? WHERE chave = 'API_KEY_GEMINI'").run(geminiKey);
    }
  } catch (e) {
    console.error('[DB] Error inserting Gemini Key:', e);
  }

  console.log('[DB] Database initialized and migrated');
}
