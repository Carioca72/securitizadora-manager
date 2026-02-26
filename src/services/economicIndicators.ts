import axios from 'axios';
import { db } from '../db';
import { indicadoresMacroCache } from '../db/schema';
import { desc } from 'drizzle-orm';

const CACHE_TTL = 24 * 60 * 60 * 1000;

const IBGE_API_URL = 'https://servicodados.ibge.gov.br/api/v3/agregados/6408/periodos/-1/variaveis/5932?localidades=N3[all]';

const FALLBACK_INCOME_BY_UF: Record<string, number> = {
  'DF': 4966, 'SP': 3500, 'RJ': 3300, 'RS': 3100, 'SC': 3200,
  'PR': 3000, 'MS': 2900, 'MT': 2800, 'MG': 2500, 'ES': 2600,
  'GO': 2700, 'RO': 2400, 'TO': 2300, 'AM': 2000, 'PA': 1900,
  'AC': 1800, 'RR': 2100, 'AP': 2000, 'BA': 1700, 'SE': 1800,
  'AL': 1600, 'PE': 1700, 'PB': 1600, 'RN': 1800, 'CE': 1700,
  'PI': 1600, 'MA': 1500
};

const NATIONAL_AVERAGE = 2900;

export interface IncomeResult {
  value: number;
  source: 'IBGE_PNAD' | 'FALLBACK_LOCAL' | 'FALLBACK_NATIONAL';
  uf: string;
}

// ─── SAFE FETCH ─────────────────────────────────────────────────────────────
// Validates that the response is actually JSON before parsing.
// Prevents "Unexpected token '<'" when APIs return HTML error pages.
async function safeFetch(url: string, options: any = {}, timeoutMs = 5000): Promise<any> {
  const source = axios.CancelToken.source();
  const timeout = setTimeout(() => source.cancel('Timeout'), timeoutMs);
  try {
    const response = await axios({
      ...options,
      url,
      cancelToken: source.token,
      timeout: timeoutMs,
      validateStatus: (status) => status < 500, // don't throw on 4xx, let us handle it
    });
    clearTimeout(timeout);

    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('application/json') && !contentType.includes('text/json')) {
      console.warn(`[safeFetch] Non-JSON response from ${url} (${response.status}) content-type: ${contentType}`);
      throw new Error(`Non-JSON response from ${url}: status=${response.status}, content-type=${contentType}`);
    }

    if (response.status >= 400) {
      throw new Error(`HTTP ${response.status} from ${url}`);
    }

    return response.data;
  } catch (error) {
    clearTimeout(timeout);
    if (axios.isCancel(error)) {
      throw new Error(`Request timeout for ${url}`);
    }
    throw error;
  }
}

export async function estimateIncomeReal(uf: string): Promise<IncomeResult> {
  const normalizedUF = uf.toUpperCase().trim();

  try {
    const data = await safeFetch(IBGE_API_URL, {}, 5000);

    if (data && data.length > 0 && data[0].resultados && data[0].resultados.length > 0) {
      const series = data[0].resultados[0].series;
      const ufToCode: Record<string, string> = {
        'RO': '11', 'AC': '12', 'AM': '13', 'RR': '14', 'PA': '15', 'AP': '16', 'TO': '17',
        'MA': '21', 'PI': '22', 'CE': '23', 'RN': '24', 'PB': '25', 'PE': '26', 'AL': '27', 'SE': '28', 'BA': '29',
        'MG': '31', 'ES': '32', 'RJ': '33', 'SP': '35', 'PR': '41', 'SC': '42', 'RS': '43',
        'MS': '50', 'MT': '51', 'GO': '52', 'DF': '53'
      };
      const code = ufToCode[normalizedUF];
      if (code) {
        const item = series.find((s: any) => s.localidade.id === code);
        if (item?.serie) {
          const values = Object.values(item.serie);
          const lastValue = values[values.length - 1] as string;
          const numValue = parseFloat(lastValue);
          if (!isNaN(numValue)) {
            return { value: numValue, source: 'IBGE_PNAD', uf: normalizedUF };
          }
        }
      }
    }
    throw new Error('IBGE data not found for UF');
  } catch (error) {
    console.error(`[IBGE] Error for ${uf}:`, error instanceof Error ? error.message : error);
    const fallback = FALLBACK_INCOME_BY_UF[normalizedUF];
    if (fallback) return { value: fallback, source: 'FALLBACK_LOCAL', uf: normalizedUF };
    return { value: NATIONAL_AVERAGE, source: 'FALLBACK_NATIONAL', uf: normalizedUF };
  }
}

// ─── BACEN SGS ───────────────────────────────────────────────────────────────

export interface BacenIndicator {
  value: number;
  date: string;
  normalized: number;
}

export interface MacroIndicators {
  selic: BacenIndicator;
  inadimplenciaPj: BacenIndicator;
  inadimplenciaPf: BacenIndicator;
  cdi: BacenIndicator;
  ipca: BacenIndicator;
  dolar: BacenIndicator;
  source: 'BACEN_SGS' | 'CACHE' | 'FALLBACK';
}

const MACRO_FALLBACK: MacroIndicators = {
  selic: { value: 10.5, date: 'Fallback', normalized: 0.52 },
  inadimplenciaPj: { value: 2.5, date: 'Fallback', normalized: 0.25 },
  inadimplenciaPf: { value: 3.5, date: 'Fallback', normalized: 0.35 },
  cdi: { value: 10.4, date: 'Fallback', normalized: 0.52 },
  ipca: { value: 4.0, date: 'Fallback', normalized: 0.26 },
  dolar: { value: 5.0, date: 'Fallback', normalized: 0.5 },
  source: 'FALLBACK',
};

async function fetchSeries(code: number): Promise<{ value: number; date: string }> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${code}/dados/ultimos/1?formato=json`;
  const data = await safeFetch(url, {}, 5000);
  if (data && Array.isArray(data) && data.length > 0) {
    const val = parseFloat(String(data[0].valor).replace(',', '.'));
    if (!isNaN(val)) return { value: val, date: data[0].data };
  }
  throw new Error(`Series ${code}: empty or invalid response`);
}

// Safely query DB cache — returns null if DB is unavailable
async function getCachedMacro(): Promise<typeof indicadoresMacroCache.$inferSelect | null> {
  try {
    const cached = await db.select()
      .from(indicadoresMacroCache)
      .orderBy(desc(indicadoresMacroCache.atualizadoEm))
      .limit(1)
      .get();
    return cached ?? null;
  } catch (e) {
    console.warn('[DB] getCachedMacro failed (DB may be unavailable):', e instanceof Error ? e.message : e);
    return null;
  }
}

async function saveMacroCache(values: {
  selic: number; cdi: number; ipca: number;
  inadimplenciaPJ: number; inadimplenciaPF: number; dolar: number;
}): Promise<void> {
  try {
    await db.insert(indicadoresMacroCache).values({ ...values, euro: 0, atualizadoEm: new Date() });
  } catch (e) {
    console.warn('[DB] saveMacroCache failed:', e instanceof Error ? e.message : e);
  }
}

export async function fetchBacenSGS(): Promise<MacroIndicators> {
  // 1. Try DB cache
  const cached = await getCachedMacro();
  if (cached?.atualizadoEm) {
    const age = Date.now() - new Date(cached.atualizadoEm).getTime();
    if (age < CACHE_TTL) {
      return {
        selic: { value: cached.selic ?? 0, date: 'Cached', normalized: (cached.selic ?? 0) / 20 },
        inadimplenciaPj: { value: cached.inadimplenciaPJ ?? 0, date: 'Cached', normalized: (cached.inadimplenciaPJ ?? 0) / 10 },
        inadimplenciaPf: { value: cached.inadimplenciaPF ?? 0, date: 'Cached', normalized: (cached.inadimplenciaPF ?? 0) / 10 },
        cdi: { value: cached.cdi ?? 0, date: 'Cached', normalized: (cached.cdi ?? 0) / 20 },
        ipca: { value: cached.ipca ?? 0, date: 'Cached', normalized: (cached.ipca ?? 0) / 15 },
        dolar: { value: cached.dolar ?? 0, date: 'Cached', normalized: (cached.dolar ?? 0) / 10 },
        source: 'CACHE',
      };
    }
  }

  // 2. Try live BACEN
  try {
    const [selic, inadPj, inadPf, cdi, ipca, dolar] = await Promise.all([
      fetchSeries(432),
      fetchSeries(21082),
      fetchSeries(21083),
      fetchSeries(12),
      fetchSeries(433),
      fetchSeries(1),
    ]);

    await saveMacroCache({
      selic: selic.value, cdi: cdi.value, ipca: ipca.value,
      inadimplenciaPJ: inadPj.value, inadimplenciaPF: inadPf.value, dolar: dolar.value,
    });

    return {
      selic: { value: selic.value, date: selic.date, normalized: Math.min(selic.value / 20, 1) },
      inadimplenciaPj: { value: inadPj.value, date: inadPj.date, normalized: Math.min(inadPj.value / 10, 1) },
      inadimplenciaPf: { value: inadPf.value, date: inadPf.date, normalized: Math.min(inadPf.value / 10, 1) },
      cdi: { value: cdi.value, date: cdi.date, normalized: Math.min(cdi.value / 20, 1) },
      ipca: { value: ipca.value, date: ipca.date, normalized: Math.min(ipca.value / 15, 1) },
      dolar: { value: dolar.value, date: dolar.date, normalized: Math.min(dolar.value / 10, 1) },
      source: 'BACEN_SGS',
    };
  } catch (error) {
    console.error('[BACEN] fetchBacenSGS failed:', error instanceof Error ? error.message : error);

    // 3. Expired cache is better than hardcoded fallback
    if (cached) {
      return {
        selic: { value: cached.selic ?? MACRO_FALLBACK.selic.value, date: 'Expired Cache', normalized: (cached.selic ?? 10.5) / 20 },
        inadimplenciaPj: { value: cached.inadimplenciaPJ ?? MACRO_FALLBACK.inadimplenciaPj.value, date: 'Expired Cache', normalized: (cached.inadimplenciaPJ ?? 2.5) / 10 },
        inadimplenciaPf: { value: cached.inadimplenciaPF ?? MACRO_FALLBACK.inadimplenciaPf.value, date: 'Expired Cache', normalized: (cached.inadimplenciaPF ?? 3.5) / 10 },
        cdi: { value: cached.cdi ?? MACRO_FALLBACK.cdi.value, date: 'Expired Cache', normalized: (cached.cdi ?? 10.4) / 20 },
        ipca: { value: cached.ipca ?? MACRO_FALLBACK.ipca.value, date: 'Expired Cache', normalized: (cached.ipca ?? 4.0) / 15 },
        dolar: { value: cached.dolar ?? MACRO_FALLBACK.dolar.value, date: 'Expired Cache', normalized: (cached.dolar ?? 5.0) / 10 },
        source: 'CACHE',
      };
    }

    // 4. Last resort: static fallback
    return MACRO_FALLBACK;
  }
}
