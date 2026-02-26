import { UnifiedConsultationResult } from '../integrations/base/types';

export class ConsultationLogger {
  static log(result: UnifiedConsultationResult) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      document: this.maskDocument(result.document),
      type: result.documentType,
      status: result.status,
      latency: result.tempoTotalProcessamento,
      sources: result.fontesUtilizadas,
      score: result.scoreConfiabilidade,
    };

    console.log(JSON.stringify(logEntry));
    // In a real scenario, this would send to ElasticSearch, Datadog, etc.
  }

  static error(context: string, error: any) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      context,
      message: error.message,
      stack: error.stack,
    }));
  }

  private static maskDocument(doc: string): string {
    if (doc.length === 11) {
      return `***.${doc.slice(3, 6)}.${doc.slice(6, 9)}-**`;
    }
    return `**.${doc.slice(2, 5)}.${doc.slice(5, 8)}/****-**`;
  }
}
