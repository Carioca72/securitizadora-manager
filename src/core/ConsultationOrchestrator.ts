import { DataProvider, ProviderResult, UnifiedConsultationResult, ConsultStatus } from '../integrations/base/types';
import { DataEnrichmentPipeline } from './DataEnrichmentPipeline';
import { ConsultationLogger } from './ConsultationLogger';
import { BrasilApiProvider } from '../integrations/cnpj/BrasilApiProvider';
import { ReceitaProvider } from '../integrations/cnpj/ReceitaProvider';
import { SerproProvider } from '../integrations/cpf/SerproProvider';
import { BureauProvider } from '../integrations/cpf/BureauProvider';
import { FallbackProvider } from '../integrations/cpf/FallbackProvider';

export enum OrchestrationMode {
  AGGRESSIVE = 'AGGRESSIVE',
  PRIORITY = 'PRIORITY',
}

export class ConsultationOrchestrator {
  private providers: DataProvider<any>[] = [];
  private mode: OrchestrationMode = OrchestrationMode.PRIORITY;
  private timeoutMs: number = 10000;
  private static activeConsultations = 0;
  private static MAX_CONCURRENT = 5;
  private static queue: (() => void)[] = [];

  constructor(mode: OrchestrationMode = OrchestrationMode.PRIORITY) {
    this.mode = mode;
  }

  private loadProviders(type: 'CPF' | 'CNPJ') {
    this.providers = [];
    if (type === 'CNPJ') {
      this.providers.push(new ReceitaProvider());
      this.providers.push(new BrasilApiProvider());
    } else {
      this.providers.push(new SerproProvider());
      this.providers.push(new BureauProvider());
      this.providers.push(new FallbackProvider());
    }
    // Sort by priority (lower is better)
    this.providers.sort((a, b) => a.priority - b.priority);
  }

  private async acquireSlot(): Promise<void> {
    if (ConsultationOrchestrator.activeConsultations < ConsultationOrchestrator.MAX_CONCURRENT) {
      ConsultationOrchestrator.activeConsultations++;
      return;
    }
    return new Promise<void>((resolve) => {
      ConsultationOrchestrator.queue.push(resolve);
    });
  }

  private releaseSlot() {
    ConsultationOrchestrator.activeConsultations--;
    if (ConsultationOrchestrator.queue.length > 0) {
      const next = ConsultationOrchestrator.queue.shift();
      if (next) {
        ConsultationOrchestrator.activeConsultations++;
        next();
      }
    }
  }

  async execute(document: string, type: 'CPF' | 'CNPJ'): Promise<UnifiedConsultationResult> {
    await this.acquireSlot();
    const start = Date.now();
    
    try {
      this.loadProviders(type);

      // Force AGGRESSIVE mode as per requirements
      const mode = OrchestrationMode.AGGRESSIVE;
      
      let results: ProviderResult<any>[] = [];

      // Global timeout of 15 seconds
      const timeoutPromise = new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Global Timeout (15s)')), 15000)
      );

      const executionPromise = (async () => {
        if (mode === OrchestrationMode.AGGRESSIVE) {
          return await Promise.all(this.providers.map((p) => p.execute(document)));
        } else {
          const res: ProviderResult<any>[] = [];
          for (const provider of this.providers) {
            const result = await provider.execute(document);
            res.push(result);
            if (result.success) {
              break; 
            }
          }
          return res;
        }
      })();

      try {
        results = await Promise.race([executionPromise, timeoutPromise]) as ProviderResult<any>[];
      } catch (e) {
        ConsultationLogger.error('Orchestrator Timeout', e);
        // If timeout, we might have partial results if we implemented granular tracking, 
        // but Promise.all fails fast or waits. 
        // In a real aggressive setup, we should use Promise.allSettled logic inside providers or here.
        // The BaseProvider already catches errors, so Promise.all shouldn't reject unless timeoutPromise wins.
        // If timeout wins, results is empty.
      }

      // If we timed out, we might want to see if any providers finished? 
      // For now, let's assume if timeout hits, we have nothing or we rely on the fact that BaseProvider handles individual timeouts.
      // Actually, BaseProvider has individual timeouts. The global timeout is a safety net.

      const unifiedResult = await DataEnrichmentPipeline.process(document, type, results, start);
      ConsultationLogger.log(unifiedResult);

      return unifiedResult;
    } finally {
      this.releaseSlot();
    }
  }
}
