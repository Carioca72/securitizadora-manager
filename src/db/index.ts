import { drizzle } from \'drizzle-orm/better-sqlite3\';
import Database from \'better-sqlite3\';
import * as schema from \'./schema\';
import * as fs from \'fs\';
import * as path from \'path\';

const DB_PATH = \'securitizadora.db\';

function openDatabase(): Database.Database {
  if (fs.existsSync(DB_PATH)) {
    try {
      const testDb = new Database(DB_PATH, { readonly: true });
      testDb.pragma(\'integrity_check\');
      testDb.close();
    } catch (e) {
      fs.renameSync(DB_PATH, `${DB_PATH}.corrupt.${Date.now()}`);
    }
  }

  const db = new Database(DB_PATH);
  db.pragma(\'journal_mode = WAL\');
  db.pragma(\'synchronous = NORMAL\');
  db.pragma(\'foreign_keys = ON\');
  return db;
}

export const sqlite = openDatabase();
export const db = drizzle(sqlite, { schema });

export function initDb() {
  const queries = [
    // ... (existing CREATE TABLE queries are unchanged)
  ];

  queries.forEach(q => {
    try { sqlite.exec(q); } catch (e) { console.error(\'[DB] Failed to exec query:\', e); }
  });

  const ensureColumn = (table: string, column: string, definition: string) => {
    try {
      const columns = sqlite.pragma(`table_info(${table})`) as any[];
      if (!columns.some(c => c.name === column)) {
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      }
    } catch (e) {
      console.error(`Error ensuring column ${column} on ${table}:`, e);
    }
  };

  // ... (existing ensureColumn calls)
  ensureColumn(\'historico_consultas\', \'rating\', \'TEXT\');
  ensureColumn(\'historico_consultas\', \'cluster_id\', \'INTEGER\');
  ensureColumn(\'historico_consultas\', \'p_default\', \'REAL\');
  ensureColumn(\'historico_consultas\', \'projecao_divida\', \'TEXT\');
  ensureColumn(\'historico_consultas\', \'macro_indicadores\', \'TEXT\');
  ensureColumn(\'historico_consultas\', \'origem_dados\', \'TEXT\');
  
  // Adicionando novas colunas (F-26)
  ensureColumn(\'historico_consultas\', \'tendencia_risco\', \'TEXT\');
  ensureColumn(\'historico_consultas\', \'indice_estabilidade\', \'REAL\');
  ensureColumn(\'historico_consultas\', \'nivel_confianca_score\', \'REAL\');
  ensureColumn(\'historico_consultas\', \'impacto_macro_score\', \'REAL\');
  ensureColumn(\'historico_consultas\', \'sensibilidade_juros\', \'REAL\');

  console.log(\'[DB] Database initialized and migrated\');
}
