import { DataProvider, ProviderResult } from './types';

export abstract class BaseProvider<T> implements DataProvider<T> {
  abstract name: string;
  abstract priority: number;
  abstract timeout: number;

  protected abstract fetch(document: string): Promise<T>;

  async execute(document: string): Promise<ProviderResult<T>> {
    const start = Date.now();
    try {
      const data = await Promise.race([
        this.fetch(document),
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), this.timeout)
        ),
      ]);

      return {
        success: true,
        data,
        latency: Date.now() - start,
        source: this.name,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Unknown error',
        latency: Date.now() - start,
        source: this.name,
      };
    }
  }
}
