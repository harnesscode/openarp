export const OPENARP_VERSION = '0.1.0';
export const OPENARP_NAME = 'OpenARP';
export { type DeepPartial, isObject, delay } from '@openarp/shared';

export interface SDKConfig {
  apiUrl: string;
  apiKey?: string;
}

export class OpenarpSDK {
  private config: SDKConfig;

  constructor(config: SDKConfig) {
    this.config = config;
  }

  getConfig(): Readonly<SDKConfig> {
    return this.config;
  }
}

export default OpenarpSDK;
