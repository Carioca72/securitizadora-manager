
/**
 * Represents a structured error from the API response.
 */
export class ClientApiError extends Error {
  constructor(message: string, public responseData: any) {
    super(message);
    this.name = 'ClientApiError';
  }
}

/**
 * Checks if the data received from the API is valid and conforms to a basic structure.
 * This is a lightweight check to prevent rendering issues with malformed data.
 * 
 * @param data The data returned from a tRPC query or mutation.
 * @throws {ClientApiError} if the data is null, undefined, or not an object.
 */
export function assertApiResponseIntegrity(data: unknown): void {
  if (data === null || data === undefined) {
    throw new ClientApiError('API response is null or undefined', data);
  }

  if (typeof data !== 'object') {
    // This can happen if the API returns a string (like an HTML error page)
    // that somehow bypassed the initial fetch logic.
    throw new ClientApiError(`API response is not an object, got ${typeof data}`, data);
  }

  // Add more specific checks here based on expected fields if necessary
  // For example, for a user query:
  // if (!('id' in data) || !('name' in data)) {
  //   throw new ClientApiError('API response is missing expected fields', data);
  // }
}

/**
 * A safe wrapper for tRPC queries to catch and handle API errors gracefully.
 * 
 * @param queryHook The tRPC query hook (e.g., trpc.dashboard.getStats.useQuery).
 * @param options Options for the tRPC hook.
 * @returns The original query result, with data potentially being null in case of an error.
 */
export function useSafeQuery<T extends (...args: any) => any>(
  queryHook: T,
  ...options: Parameters<T>
) {
  const result = queryHook(...options);

  try {
    if (result.data) {
      assertApiResponseIntegrity(result.data);
    }
    return result;
  } catch (error) {
    if (error instanceof ClientApiError) {
        console.error('[useSafeQuery] API response validation failed:', error.message, error.responseData);
    } else {
        console.error('[useSafeQuery] An unexpected error occurred:', error);
    }
    
    // Overwrite data to prevent rendering malformed content
    return { ...result, data: null, error: error as Error };
  }
}
