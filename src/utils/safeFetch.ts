
export class ApiError extends Error {
  constructor(message: string, public status: number, public contentType: string | null) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function safeFetch(url: string, options?: RequestInit): Promise<any> {
  const response = await fetch(url, options);

  const contentType = response.headers.get('content-type');

  if (!response.ok) {
    // Log do erro estruturado aqui (ex: para um serviço de logging)
    console.error(`API Error: ${response.status} ${response.statusText} for ${url}`);
    throw new ApiError(`Request failed with status ${response.status}`, response.status, contentType);
  }

  if (!contentType || !contentType.includes('application/json')) {
    // Tentativa de ler o corpo para depuração, mas com cuidado
    const bodyText = await response.text();
    if (bodyText.trim().startsWith('<!doctype') || bodyText.trim().startsWith('<html')) {
        console.error(`API Error: Expected JSON but received HTML for ${url}`);
        throw new ApiError('Invalid content type: received HTML instead of JSON', response.status, contentType);
    }
    console.error(`API Error: Invalid content type. Expected JSON, got ${contentType} for ${url}`);
    throw new ApiError(`Invalid content type: ${contentType}`, response.status, contentType);
  }

  return response.json();
}
