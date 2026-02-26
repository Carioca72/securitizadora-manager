import { BaseProvider } from '../base/BaseProvider';
import { ProviderResult } from '../base/types';
import axios from 'axios';

export class ReceitaProvider extends BaseProvider<any> {
  name = 'ReceitaWS';
  priority = 2;
  timeout = 8000;

  protected async fetch(document: string): Promise<any> {
    const response = await axios.get(`https://www.receitaws.com.br/v1/cnpj/${document}`);
    if (response.data.status === 'ERROR') {
      throw new Error(response.data.message);
    }
    return response.data;
  }
}
