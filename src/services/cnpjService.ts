
import { fetchDataWithFallback, ApiProvider } from './apiOrchestrator';
import { safeFetch } from '../utils/safeFetch';
import { EnrichedCnpjData, ApiStatus } from './dataAggregator'; // Reusing interfaces
import { db } from '../db';
import { cnpjDataCache } from '../db/schema';
import { eq } from 'drizzle-orm';
import { getMacroIndicators } from './economicIndicators';

const TTL_CNPJ = 30 * 24 * 60 * 60 * 1000; // 30 days

// --- Cache Functions ---
async function getFromCache(key: string): Promise<EnrichedCnpjData | null> {
    try {
        const row = await db.select().from(cnpjDataCache).where(eq(cnpjDataCache.cnpj, key)).get();
        if (!row || !row.dados || !row.updatedAt) return null;
        const age = Date.now() - row.updatedAt.getTime();
        if (age > TTL_CNPJ) return null;
        console.log('[cnpjService] Cache Hit', key);
        const cachedData = JSON.parse(row.dados as string) as EnrichedCnpjData;
        return { ...cachedData, duracaoMs: 0, apisConsultadas: cachedData.apisConsultadas.map(a => ({ ...a, status: 'cache' })) };
    } catch {
        return null;
    }
}

async function setCache(key: string, data: any): Promise<void> {
    try {
        const serialized = JSON.stringify(data);
        await db.insert(cnpjDataCache)
            .values({ cnpj: key, dados: serialized, updatedAt: new Date() })
            .onConflictDoUpdate({ target: cnpjDataCache.cnpj, set: { dados: serialized, updatedAt: new Date() } });
    } catch (e) {
        console.error('[cnpjService] Error writing to cache:', e);
    }
}

// --- API Providers ---

// Provider for BrasilAPI
const brasilApiProvider = (cnpj: string): ApiProvider<any> => 
    async function brasilApi() {
        return await safeFetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
    };

// Provider for ReceitaWS
const receitaWsProvider = (cnpj: string): ApiProvider<any> =>
    async function receitaWs() {
        const data = await safeFetch(`https://www.receitaws.com.br/v1/cnpj/${cnpj}`);
        if (data.status === 'ERROR') {
            throw new Error(data.message || 'ReceitaWS returned an error');
        }
        return data;
    };

// --- Main Enrichment Function ---

export async function getCnpjData(cnpj: string): Promise<EnrichedCnpjData> {
    const start = Date.now();
    const cached = await getFromCache(cnpj);
    if (cached) return cached;

    console.log(`[cnpjService] Fetching new data for ${cnpj}...`);
    const apisConsultadas: ApiStatus[] = [];
    const erros: string[] = [];
    const rawPayloads: Record<string, any> = {};

    // 1. Fetch Core CNPJ Data with Fallback
    const cnpjDataProviders = [brasilApiProvider(cnpj), receitaWsProvider(cnpj)];
    let coreDataResult;
    try {
        coreDataResult = await fetchDataWithFallback(cnpjDataProviders, 'CNPJ_Core');
        rawPayloads[coreDataResult.source] = coreDataResult.data;
        apisConsultadas.push({ nome: `CNPJ Core (${coreDataResult.source})`, status: 'ok', latenciaMs: 0 /* TODO */ });
    } catch (error) {
        console.error('[cnpjService] All core CNPJ providers failed.', error);
        erros.push('Failed to fetch core CNPJ data.');
        // Return a partial or error structure if no core data can be fetched
        throw new Error('Unable to fetch essential CNPJ data.');
    }

    // ... (rest of the logic for CEIS, CNEP, DataJud can be added here in a similar fashion)

    // 2. Fetch Macro Indicators (can also have its own fallback)
    const macro = await getMacroIndicators();

    // 3. Merge and Normalize Data (Simplified version)
    const mergedData = coreDataResult.data;
    const enriched: EnrichedCnpjData = {
        cnpj,
        razaoSocial: mergedData.razao_social || mergedData.nome || 'NÃO IDENTIFICADO',
        nomeFantasia: mergedData.nome_fantasia || mergedData.fantasia || '',
        dataAbertura: mergedData.data_inicio_atividade || '',
        capitalSocial: mergedData.capital_social || 0,
        porte: mergedData.porte || '',
        naturezaJuridica: mergedData.natureza_juridica || '',
        situacao: mergedData.situacao_cadastral || mergedData.situacao || 'DESCONHECIDA',
        uf: mergedData.uf || '',
        municipio: mergedData.municipio || '',
        logradouro: mergedData.logradouro || '',
        bairro: mergedData.bairro || '',
        cep: mergedData.cep || '',
        qsa: mergedData.qsa || [],
        cnae: [],
        apisConsultadas,
        duracaoMs: Date.now() - start,
        erros,
    };

    (enriched as any).fontesOriginais = rawPayloads;
    (enriched as any).macro = macro;

    await setCache(cnpj, enriched);
    return enriched;
}
