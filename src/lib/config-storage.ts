import type { SupabaseClient } from '@supabase/supabase-js';
import { configSchema, type SiteConfig, type ConfigIssue } from './config-schema';
import { getSupabaseClient, type Database, type Json } from './supabase-client';

// Read only, and only by an explicit administrator action. Never a source for startup or DB writes.
export const LEGACY_CONFIG_STORAGE_KEY = 'jdfilm.site-config.v1';
export type ErrorCode = 'validation' | 'read' | 'missing-row' | 'metadata' | 'not-updated' | 'write' | 'uncertain' | 'busy' | 'auth';
export class ConfigError extends Error {
  constructor(message: string, public issues: ConfigIssue[] = [], public code: ErrorCode = 'validation') { super(message); this.name = 'ConfigError'; }
}
export type SettingsSnapshot = {
  config: SiteConfig | null; revision: string; updatedAt: string; adminUserId: string | null;
  kind: 'ready' | 'empty' | 'invalid'; issues: ConfigIssue[];
};
export type SavedSettings = { config: SiteConfig; revision: string; updatedAt: string };
export function parseConfig(value: unknown): SiteConfig {
  const parsed = configSchema.safeParse(value);
  if (!parsed.success) throw new ConfigError('설정의 항목별 오류를 확인하세요.', parsed.error.issues.map(i => ({ path: i.path.map(String).join('.') || 'config', message: i.message })));
  return parsed.data;
}
export function parseRevision(value: unknown): string {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return String(value);
  if (typeof value === 'string' && /^\d+$/.test(value)) return BigInt(value).toString();
  throw new ConfigError('DB revision이 올바르지 않거나 정밀하게 표현할 수 없는 값입니다. DB 상태를 확인하세요.', [], 'metadata');
}
function metadata(revision: unknown, updatedAt: unknown) {
  if (typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))) throw new ConfigError('DB updated_at 형식을 확인하세요.', [], 'metadata');
  return { revision: parseRevision(revision), updatedAt };
}
export function createSettingsRepository(client: SupabaseClient<Database>, timeoutMs = 15000) {
  async function loadConfig(): Promise<SettingsSnapshot> {
    let response;
    try {
      response = await client.from('jdfilm_site_settings').select('id, config, admin_user_id, revision, updated_at').eq('id', 'main').abortSignal(AbortSignal.timeout(timeoutMs)).maybeSingle().retry(false);
    } catch { throw new ConfigError('DB 설정 조회에 실패했습니다. 연결 상태를 확인하고 다시 조회하세요. 기본 설정은 DB에 저장되지 않았습니다.', [], 'read'); }
    const { data, error } = response;
    if (error) throw new ConfigError(`DB 설정 조회에 실패했습니다${error.code ? ` (${error.code})` : ''}. 연결·테이블·조회 권한을 확인하세요.`, [], 'read');
    if (!data) throw new ConfigError('설정 준비 오류: jdfilm_site_settings의 main 행이 없습니다. Supabase에서 기존 테이블과 행을 확인하세요.', [], 'missing-row');
    const meta = metadata(data.revision, data.updated_at);
    if (data.id !== 'main' || (data.admin_user_id !== null && typeof data.admin_user_id !== 'string')) throw new ConfigError('DB 설정 행의 식별자 또는 관리자 ID 형식이 올바르지 않습니다.', [], 'metadata');
    const base = { ...meta, adminUserId: data.admin_user_id };
    if (data.config === null) return { ...base, config: null, kind: 'empty', issues: [] };
    try { return { ...base, config: parseConfig(data.config), kind: 'ready', issues: [] }; }
    catch (e) { return { ...base, config: null, kind: 'invalid', issues: e instanceof ConfigError ? e.issues : [] }; }
  }
  async function saveConfig(config: SiteConfig, expectedRevision: string): Promise<SavedSettings> {
    // Config JSON metadata is preserved. Only the DB trigger controls DB revision/updated_at.
    const next = parseConfig(config), revision = parseRevision(expectedRevision);
    let response;
    try {
      response = await client.from('jdfilm_site_settings').update({ config: next as unknown as Json }).eq('id', 'main').eq('revision', revision).select('config, revision, updated_at').abortSignal(AbortSignal.timeout(timeoutMs)).maybeSingle().retry(false);
    } catch { throw new ConfigError('저장 결과가 불확실합니다. 초안을 보관하고 DB 상태를 다시 확인하세요. 자동 재시도하지 않습니다.', [], 'uncertain'); }
    const { data, error } = response;
    if (error) {
      const uncertain = !error.code || error.message.includes('Abort') || error.message.includes('fetch') || /^5\d\d$/.test(error.code);
      throw new ConfigError(uncertain ? '저장 결과가 불확실합니다. DB 상태를 다시 확인한 뒤 변경 내용을 검토하세요.' : `DB 저장에 실패했습니다 (${error.code}). 관리자 권한·세션·RLS를 확인하세요. 초안은 유지됩니다.`, [], uncertain ? 'uncertain' : 'write');
    }
    if (!data) throw new ConfigError('저장된 행이 반환되지 않았습니다. revision 충돌 또는 관리자 권한·세션 문제일 수 있습니다. 최신 DB 설정과 초안을 비교하세요.', [], 'not-updated');
    try {
      const meta = metadata(data.revision, data.updated_at);
      if (BigInt(meta.revision) <= BigInt(revision)) throw new Error('Revision did not advance');
      return { ...meta, config: parseConfig(data.config) };
    } catch { throw new ConfigError('저장 응답의 설정 또는 DB 버전을 확인할 수 없습니다. DB 상태를 다시 확인하고 트리거를 점검하세요.', [], 'uncertain'); }
  }
  return { loadConfig, saveConfig };
}
export const loadConfig = () => createSettingsRepository(getSupabaseClient()).loadConfig();
export const saveConfig = (config: SiteConfig, expectedRevision: string) => createSettingsRepository(getSupabaseClient()).saveConfig(config, expectedRevision);
export function exportConfig(config: SiteConfig): string { return JSON.stringify(parseConfig(config), null, 2) + '\n'; }
export async function importConfig(file: Pick<File, 'size' | 'text'>): Promise<SiteConfig> {
  if (file.size > 1024 * 1024) throw new ConfigError('JSON 파일은 최대 1MB까지 불러올 수 있습니다.');
  let value: unknown;
  try { value = JSON.parse(await file.text()); } catch { throw new ConfigError('올바른 JSON 파일이 아닙니다. 기존 설정은 변경되지 않았습니다.'); }
  return parseConfig(value);
}
export function importLegacyConfig(): SiteConfig {
  let raw: string | null;
  try { raw = window.localStorage.getItem(LEGACY_CONFIG_STORAGE_KEY); }
  catch { throw new ConfigError('기존 브라우저 저장소를 읽을 수 없습니다.'); }
  if (!raw) throw new ConfigError('이 브라우저에 이전 설정이 없습니다.');
  try { return parseConfig(JSON.parse(raw)); }
  catch (e) { if (e instanceof ConfigError) throw e; throw new ConfigError('기존 브라우저 JSON이 손상되었습니다. 저장 데이터는 변경하지 않았습니다.'); }
}
export function downloadJson(text: string, filename = 'site-config.json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
