export interface ProviderResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  latency: number;
  source: string;
}

export interface DataProvider<T> {
  name: string;
  priority: number;
  timeout: number;
  execute(document: string): Promise<ProviderResult<T>>;
}

export enum ConsultStatus {
  SUCCESS = 'SUCCESS',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
  DEGRADED = 'DEGRADED',
}

export interface UnifiedConsultationResult {
  document: string;
  documentType: 'CPF' | 'CNPJ';
  nomeCompleto?: string;
  situacaoCadastral?: string;
  endereco?: any;
  scoreConfiabilidade: number;
  fontesUtilizadas: string[];
  tempoTotalProcessamento: number;
  status: ConsultStatus;
  payloadBruto: any;
  // Novos campos ML/V2
  rating?: string;
  pDefault?: number;
  clusterId?: number;
  analiseRisco?: any;
  projecaoDivida?: any;
  macroIndicadores?: any;
  origemDados?: any;
}
