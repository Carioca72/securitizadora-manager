import { BaseProvider } from '../base/BaseProvider';
import { ProviderResult } from '../base/types';
import axios from 'axios';

export class BrasilApiProvider extends BaseProvider<any> {
  name = 'BrasilAPI';
  priority = 1;
  timeout = 5000;

  protected async fetch(document: string): Promise<any> {
    const response = await axios.get(`https://brasilapi.com.br/api/cnpj/v1/${document}`);
    return response.data;
  }
}
