
import { ApiError } from '../utils/safeFetch';

// Cache to store the status of API endpoints
const apiHealthCache = new Map<string, { status: 'unhealthy', lastChecked: number }>();
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export type ApiProvider<T> = () => Promise<T>;

/**
 * Checks if an API is currently marked as unhealthy.
 */
function isApiUnhealthy(apiKey: string): boolean {
  const health = apiHealthCache.get(apiKey);
  if (!health) return false;

  if (Date.now() - health.lastChecked > CACHE_DURATION_MS) {
    // Cache expired, allow a retry
    apiHealthCache.delete(apiKey);
    return false;
  }

  return true;
}

/**
 * Marks an API as unhealthy.
 */
function markApiAsUnhealthy(apiKey: string) {
  console.warn(`[API_ORCHESTRATOR] Marking API '${apiKey}' as unhealthy.`);
  apiHealthCache.set(apiKey, { status: 'unhealthy', lastChecked: Date.now() });
}

/**
 * Fetches data from a list of providers, with fallback logic.
 * @param providers An array of functions that return a Promise for the data.
 * @param sourceName A name for the data source, for logging.
 */
export async function fetchDataWithFallback<T>(
  providers: ApiProvider<T>[],
  sourceName: string
): Promise<{ data: T; source: string }> {
  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    const providerName = provider.name || `provider-${i+1}`;
    const apiKey = `${sourceName}:${providerName}`;

    if (isApiUnhealthy(apiKey)) {
      console.log(`[API_ORCHESTRATOR] Skipping unhealthy API: ${apiKey}`);
      continue; // Skip this provider if it's marked as unhealthy
    }

    try {
      console.log(`[API_ORCHESTRATOR] Attempting to fetch '${sourceName}' from '${providerName}'...`);
      const data = await provider();
      console.log(`[API_ORCHESTRATOR] Successfully fetched '${sourceName}' from '${providerName}'.`);
      return { data, source: providerName };
    } catch (error) {
      console.error(`[API_ORCHESTRATOR] Failed to fetch '${sourceName}' from '${providerName}'.`, error);
      
      if (error instanceof ApiError) {
        markApiAsUnhealthy(apiKey);
      }
      
      if (i === providers.length - 1) {
        throw new Error(`All providers for '${sourceName}' failed.`);
      }
    }
  }

  throw new Error(`No providers were available or all failed for '${sourceName}'.`);
}
