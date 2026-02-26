import { BaseProvider } from '../base/BaseProvider';
import { ProviderResult } from '../base/types';
import axios from 'axios';

export class ViaCepProvider extends BaseProvider<any> {
  name = 'ViaCEP';
  priority = 1;
  timeout = 2000;

  protected async fetch(document: string): Promise<any> {
    const response = await axios.get(`https://viacep.com.br/ws/${document}/json/`);
    if (response.data.erro) {
      throw new Error('CEP not found');
    }
    return response.data;
  }
}
