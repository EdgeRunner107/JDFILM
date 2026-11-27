import { configSchema, type SiteConfig, type ConfigIssue } from './config-schema';
import { DEFAULT_CONFIG, cloneConfig } from './default-config';

export const CONFIG_STORAGE_KEY = 'jdfilm.site-config.v1';
export type StorageAdapter = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export class ConfigError extends Error {
  constructor(message: string, public issues: ConfigIssue[] = []) { super(message); this.name = 'ConfigError'; }
}
export type LoadedConfig = { config: SiteConfig; source: 'default' | 'browser' | 'corrupt' | 'unavailable'; message?: string; raw?: string };
function storage(): StorageAdapter {
  if (typeof window === 'undefined') throw new ConfigError('브라우저에서만 설정을 저장할 수 있습니다.');
  return window.localStorage;
}
export function parseConfig(value: unknown): SiteConfig {
  const parsed = configSchema.safeParse(value);
  if (!parsed.success) throw new ConfigError('설정의 항목별 오류를 확인하세요.', parsed.error.issues.map(i => ({ path: i.path.map(String).join('.') || 'config', message: i.message })));
  return parsed.data;
}
export function loadConfig(adapter?: StorageAdapter): LoadedConfig {
  let raw: string | null;
  try { raw = (adapter || storage()).getItem(CONFIG_STORAGE_KEY); }
  catch { return { config: cloneConfig(DEFAULT_CONFIG), source: 'unavailable', message: '브라우저 저장소를 읽을 수 없습니다. 기본 화면을 표시합니다. 저장소 설정을 확인하세요.' }; }
  if (raw === null) return { config: cloneConfig(DEFAULT_CONFIG), source: 'default' };
  try { return { config: parseConfig(JSON.parse(raw)), source: 'browser' }; }
  catch { return { config: cloneConfig(DEFAULT_CONFIG), source: 'corrupt', raw, message: '브라우저에 저장된 JSON이 손상되었거나 지원하지 않는 버전입니다. 원본을 보존했습니다. 백업을 내보낸 뒤 정상 JSON을 불러오거나 기본 설정 복원을 선택하세요.' }; }
}
export function saveConfig(config: SiteConfig, adapter?: StorageAdapter): SiteConfig {
  const next = parseConfig({ ...config, revision: config.revision + 1, updatedAt: new Date().toISOString() });
  const serialized = JSON.stringify(next);
  try { (adapter || storage()).setItem(CONFIG_STORAGE_KEY, serialized); }
  catch { throw new ConfigError('이 브라우저에 저장하지 못했습니다. 저장 공간과 브라우저 설정을 확인하세요. 기존 설정은 유지됩니다.'); }
  return next;
}
export function exportConfig(config: SiteConfig): string { return JSON.stringify(parseConfig(config), null, 2) + '\n'; }
export async function importConfig(file: Pick<File, 'size' | 'text'>): Promise<SiteConfig> {
  if (file.size > 1024 * 1024) throw new ConfigError('JSON 파일은 최대 1MB까지 불러올 수 있습니다.');
  let value: unknown;
  try { value = JSON.parse(await file.text()); } catch { throw new ConfigError('올바른 JSON 파일이 아닙니다. 기존 설정은 변경되지 않았습니다.'); }
  return parseConfig(value);
}
export function resetConfig(adapter?: StorageAdapter): SiteConfig { return saveConfig(cloneConfig(DEFAULT_CONFIG), adapter); }
export function downloadJson(text: string, filename = 'site-config.json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
