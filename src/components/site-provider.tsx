'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { type SiteConfig } from '@/lib/config-schema';
import { DEFAULT_CONFIG, cloneConfig } from '@/lib/default-config';
import { ConfigError, CONFIG_STORAGE_KEY, loadConfig, saveConfig, resetConfig, type LoadedConfig } from '@/lib/config-storage';
import * as auth from '@/lib/demo-auth';

type State = {
  config: SiteConfig; effective: SiteConfig; ready: boolean; admin: boolean; status: string;
  recovery: LoadedConfig | null; preview: SiteConfig | null; previewKind: 'import' | 'color' | null;
  commit: (next: SiteConfig, recoveryOverride?: boolean) => boolean;
  login: (password: string) => void; logout: () => void;
  setPreview: (next: SiteConfig | null, kind?: 'import' | 'color') => void; reset: () => boolean;
};
const Context = createContext<State | null>(null);
export function SiteProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [ready, setReady] = useState(false), [admin, setAdmin] = useState(false);
  const [status, setStatus] = useState('기본 설정 · 브라우저 저장 준비 중');
  const [recovery, setRecovery] = useState<LoadedConfig | null>(null), [preview, updatePreview] = useState<SiteConfig | null>(null);
  const [previewKind, setPreviewKind] = useState<'import' | 'color' | null>(null);
  const setPreview = useCallback((next: SiteConfig | null, kind: 'import' | 'color' = 'import') => { updatePreview(next); setPreviewKind(next ? kind : null); }, []);
  useEffect(() => {
    const restore = () => {
      const loaded = loadConfig(); setConfig(loaded.config);
      setRecovery(loaded.source === 'corrupt' || loaded.source === 'unavailable' ? loaded : null);
      setStatus(loaded.source === 'browser' ? '이 브라우저에 저장된 설정' : loaded.source === 'default' ? '프로젝트 기본 설정' : loaded.message || '저장소 오류');
    };
    restore(); setAdmin(auth.isLoggedIn()); setReady(true);
    const sync = (e: StorageEvent) => { if (e.key === CONFIG_STORAGE_KEY || e.key === null) restore(); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const commit = useCallback((next: SiteConfig, recoveryOverride = false) => {
    if (!admin) throw new ConfigError('관리자 모드에서 편집하세요.');
    if (recovery?.source === 'corrupt' && !recoveryOverride) throw new ConfigError('손상된 저장 데이터가 남아 있습니다. JSON 불러오기 또는 기본 설정 복원으로 먼저 복구하세요.');
    try {
      const saved = saveConfig(next); setConfig(saved); setPreview(null); setRecovery(null);
      setStatus(`이 브라우저에 저장됨 · ${new Date(saved.updatedAt).toLocaleTimeString('ko-KR')}`); return true;
    } catch (err) { setStatus('브라우저 저장 실패 · 기존 설정 유지'); throw err; }
  }, [admin, recovery, setPreview]);
  const reset = useCallback(() => {
    if (!admin) return false;
    try { const value = resetConfig(); setConfig(value); setPreview(null); setRecovery(null); setStatus('이 브라우저의 기본 설정 복원 완료'); return true; }
    catch (e) { setStatus('기본 설정 복원 실패'); throw e; }
  }, [admin, setPreview]);
  const login = (password: string) => { auth.login(password); setAdmin(true); };
  const logout = () => { auth.logout(); setAdmin(false); setPreview(null); };
  return <Context.Provider value={{ config, effective: preview || config, ready, admin, status, recovery, preview, previewKind, commit, login, logout, setPreview, reset }}>{children}</Context.Provider>;
}
export function useSite() { const value = useContext(Context); if (!value) throw new Error('SiteProvider가 필요합니다.'); return value; }
export function freshDraft(config: SiteConfig) { return cloneConfig(config); }
