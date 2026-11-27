import raw from '../data/site-config.json';
import { configSchema, type SiteConfig } from './config-schema';

export const DEFAULT_CONFIG: SiteConfig = configSchema.parse(raw);
export const cloneConfig = (config: SiteConfig): SiteConfig => structuredClone(config);
