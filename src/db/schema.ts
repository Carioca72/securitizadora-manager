import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// --- TABELAS PRINCIPAIS ---

export const configuracoesSistema = sqliteTable('configuracoes_sistema', {
  chave: text('chave').primaryKey(),
  valor: text('valor').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  role: text('role', { enum: ['admin', 'analyst', 'viewer'] }).default('viewer'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const empresas = sqliteTable('empresas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  cnpj: text('cnpj').notNull().unique(),
  razaoSocial: text('razao_social').notNull(),
  nomeFantasia: text('nome_fantasia'),
  dataAbertura: text('data_abertura'), // ISO date string
  capitalSocial: real('capital_social'),
  porte: text('porte'),
  naturezaJuridica: text('natureza_juridica'),
  situacaoCadastral: text('situacao_cadastral'),
  uf: text('uf'),
  cidade: text('cidade'),
  bairro: text('bairro'),
  logradouro: text('logradouro'),
  cep: text('cep'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const carteiras = sqliteTable('carteiras', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(),
  descricao: text('descricao'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const cedentes = sqliteTable('cedentes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  empresaId: integer('empresa_id').references(() => empresas.id),
  healthScore: integer('health_score').default(100),
  limiteCredito: real('limite_credito'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const sacados = sqliteTable('sacados', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  empresaId: integer('empresa_id').references(() => empresas.id),
  tipo: text('tipo', { enum: ['PJ', 'PF'] }).default('PJ'),
  score: integer('score'), // 0-1000
  risco: text('risco', { enum: ['BAIXO', 'MEDIO', 'ALTO', 'CRITICO'] }),
  limiteExposicao: real('limite_exposicao'),
  ultimaConsulta: integer('ultima_consulta', { mode: 'timestamp' }),
  totalConsultas: integer('total_consultas').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const historicoConsultas = sqliteTable('historico_consultas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tipo: text('tipo', { enum: ['CNPJ', 'CPF'] }).notNull(),
  documento: text('documento').notNull(),
  razaoSocial: text('razao_social'),
  score: integer('score'),
  classificacao: text('classificacao'),
  blocked: integer('blocked', { mode: 'boolean' }),
  motivoBlock: text('motivo_block'),
  dadosCompletos: text('dados_completos', { mode: 'json' }),
  scoreDetalhes: text('score_detalhes', { mode: 'json' }),
  relatorioGemini: text('relatorio_gemini'),
  duracaoMs: integer('duracao_ms'),
  apisConsultadas: text('apis_consultadas', { mode: 'json' }),
  origemConsulta: text('origem_consulta').default('MANUAL'),
  dadosAnteriores: text('dados_anteriores', { mode: 'json' }),
  // Novos campos ML
  rating: text('rating'),
  clusterId: integer('cluster_id'),
  pDefault: real('p_default'),
  analiseRisco: text('analise_risco', { mode: 'json' }),
  // Novos campos Arquitetura V2
  statusConsulta: text('status_consulta'), // SUCCESS, PARTIAL, FAILED
  scoreConfiabilidade: integer('score_confiabilidade'),
  payloadBruto: text('payload_bruto', { mode: 'json' }),
  // Novos campos V2.1 (Bloco 11)
  projecaoDivida: text('projecao_divida', { mode: 'json' }),
  macroIndicadores: text('macro_indicadores', { mode: 'json' }),
  origemDados: text('origem_dados', { mode: 'json' }), // { renda: 'REAL', macro: 'REAL', ... }
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const monitoramentoJobs = sqliteTable('monitoramento_jobs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tipo: text('tipo').notNull(), // 'CICLO_24H' | 'MANUAL'
  totalDocs: integer('total_docs').default(0),
  processados: integer('processados').default(0),
  alteracoes: integer('alteracoes').default(0),
  erros: integer('erros').default(0),
  iniciadoEm: integer('iniciado_em', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  concluidoEm: integer('concluido_em', { mode: 'timestamp' }),
  status: text('status', { enum: ['EXECUTANDO', 'CONCLUIDO', 'ERRO', 'PAUSADO'] }).default('EXECUTANDO'),
});

export const indicadoresMacroCache = sqliteTable('indicadores_macro_cache', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  selic: real('selic'),
  cdi: real('cdi'),
  ipca: real('ipca'),
  inadimplenciaPJ: real('inadimplencia_pj'),
  inadimplenciaPF: real('inadimplencia_pf'),
  dolar: real('dolar'),
  euro: real('euro'),
  atualizadoEm: integer('atualizado_em', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const cnpjWhitelist = sqliteTable('cnpj_whitelist', {
  cnpj: text('cnpj').primaryKey(),
  motivo: text('motivo'),
  limiteEspecial: real('limite_especial'),
  adicionadoPor: text('adicionado_por'),
  adicionadoEm: integer('adicionado_em', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const titulos = sqliteTable('titulos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  chaveNfe: text('chave_nfe').unique().notNull(),
  numero: text('numero'),
  serie: text('serie'),
  valor: real('valor').notNull(),
  dataEmissao: text('data_emissao').notNull(), // ISO date
  dataVencimento: text('data_vencimento').notNull(), // ISO date
  cedenteId: integer('cedente_id').references(() => cedentes.id),
  sacadoId: integer('sacado_id').references(() => sacados.id),
  carteiraId: integer('carteira_id').references(() => carteiras.id),
  status: text('status', { enum: ['PENDENTE', 'APROVADO', 'REJEITADO', 'PAGO', 'ATRASADO'] }).default('PENDENTE'),
  statusNfe: text('status_nfe', { enum: ['VALIDA', 'INVALIDA', 'NAO_INFORMADA', 'SUSPEITA'] }).default('NAO_INFORMADA'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

// --- TABELAS DE RISCO ---

export const analiseRisco = sqliteTable('analise_risco', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tituloId: integer('titulo_id').references(() => titulos.id),
  pd: real('pd'), // Probability of Default
  lgd: real('lgd'), // Loss Given Default
  ead: real('ead'), // Exposure at Default
  el: real('el'), // Expected Loss
  calculatedAt: integer('calculated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const scoringCache = sqliteTable('scoring_cache', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  targetType: text('target_type', { enum: ['SACADO', 'CEDENTE'] }).notNull(),
  targetId: integer('target_id').notNull(),
  score: integer('score').notNull(),
  details: text('details', { mode: 'json' }), // JSON string with breakdown
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const historicoDecisoes = sqliteTable('historico_decisoes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tituloId: integer('titulo_id').references(() => titulos.id),
  decisao: text('decisao', { enum: ['APROVAR', 'REJEITAR', 'ANALISE_MANUAL'] }).notNull(),
  motivo: text('motivo'),
  userId: integer('user_id').references(() => users.id), // Null for auto
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

// --- TABELAS ANTI-FRAUDE ---

export const nfeRegistry = sqliteTable('nfe_registry', {
  chave: text('chave').primaryKey(),
  dataProcessamento: integer('data_processamento', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  origem: text('origem'), // e.g., 'IMPORTACAO', 'MANUAL'
});

export const cnpjBlacklist = sqliteTable('cnpj_blacklist', {
  cnpj: text('cnpj').primaryKey(),
  motivo: text('motivo'),
  adicionadoEm: integer('adicionado_em', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const alertasFraude = sqliteTable('alertas_fraude', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tipo: text('tipo').notNull(), // 'DUPLICATA', 'SANCIONADO', etc.
  descricao: text('descricao'),
  nivel: text('nivel', { enum: ['ALERTA', 'CRITICO'] }).default('ALERTA'),
  resolvido: integer('resolvido', { mode: 'boolean' }).default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

// --- CACHE / DADOS EXTERNOS ---

export const cnpjDataCache = sqliteTable('cnpj_data_cache', {
  cnpj: text('cnpj').primaryKey(),
  dados: text('dados', { mode: 'json' }), // Full JSON from BrasilAPI/ReceitaWS
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const indicadoresMacro = sqliteTable('indicadores_macro', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(), // SELIC, IPCA, CDI
  valor: real('valor').notNull(),
  dataReferencia: text('data_referencia'), // ISO date
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});
