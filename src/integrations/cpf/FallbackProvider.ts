import { BaseProvider } from '../base/BaseProvider';
import { ProviderResult } from '../base/types';
import axios from 'axios';

export class FallbackProvider extends BaseProvider<any> {
  name = 'BrasilAPI_CPF';
  priority = 3;
  timeout = 3000;

  protected async fetch(document: string): Promise<any> {
    // Using BrasilAPI as a fallback for CPF (experimental endpoint)
    const response = await axios.get(`https://brasilapi.com.br/api/cpf/v1/${document}`);
    return response.data;
  }
}
