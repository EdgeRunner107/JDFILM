'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { type SiteConfig } from '@/lib/config-schema';
import { DEFAULT_CONFIG, cloneConfig } from '@/lib/default-config';
import { ConfigError, loadConfig, saveConfig, type SettingsSnapshot } from '@/lib/config-storage';
import { getSupabaseClient } from '@/lib/supabase-client';
import { typographyCss } from '@/lib/typography';

type Source = 'loading' | 'database' | 'empty' | 'invalid' | 'error';
type SaveReview = { draft: SiteConfig; baseRevision: string; latest: SettingsSnapshot | null; checking: boolean; message: string };
type State = {
  config: SiteConfig; effective: SiteConfig; ready: boolean; admin: boolean; signedIn: boolean; status: string;
  source: Source; loadError: Error | null; authMessage: string; saving: boolean; loading: boolean; resolved: boolean;
  snapshot: SettingsSnapshot | null; preview: SiteConfig | null; previewKind: 'import' | 'color' | 'edit' | null;
  recoveryDraft: SiteConfig | null; setRecoveryDraft: (next: SiteConfig | null) => void; editorEpoch: number;
  review: SaveReview | null; checkLatest: () => Promise<void>; acceptLatest: () => void;
  commit: (next: SiteConfig) => Promise<boolean>;
  login: (email: string, password: string) => Promise<void>; logout: () => Promise<void>;
  setPreview: (next: SiteConfig | null, kind?: 'import' | 'color' | 'edit') => void;
  reload: () => Promise<void>; reset: () => Promise<boolean>;
};
const Context = createContext<State | null>(null);
export function SiteProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG), [snapshot, setSnapshot] = useState<SettingsSnapshot | null>(null);
  const [source, setSource] = useState<Source>('loading'), [loading, setLoading] = useState(true), [loadError, setLoadError] = useState<Error | null>(null);
  const [resolved, setResolved] = useState(false);
  const [userId, setUserId] = useState<string | null>(null), [authReady, setAuthReady] = useState(false), [authMessage, setAuthMessage] = useState('');
  const [status, setStatus] = useState('DB 설정을 불러오는 중…'), [saving, setSaving] = useState(false);
  const savingRef = useRef(false), mounted = useRef(false), snapshotRef = useRef<SettingsSnapshot | null>(null), userRef = useRef<string | null>(null);
  const readEpoch = useRef(0), [editorEpoch, setEditorEpoch] = useState(0);
  const [preview, updatePreview] = useState<SiteConfig | null>(null), [previewKind, setPreviewKind] = useState<'import' | 'color' | 'edit' | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<SiteConfig | null>(null), [review, setReview] = useState<SaveReview | null>(null);
  const reviewRef = useRef<SaveReview | null>(null);
  const setPreview = useCallback((next: SiteConfig | null, kind: 'import' | 'color' | 'edit' = 'import') => { updatePreview(next); setPreviewKind(next ? kind : null); }, []);
  const applySnapshot = useCallback((next: SettingsSnapshot) => {
    snapshotRef.current = next; setSnapshot(next);
    if (next.kind === 'ready' && next.config !== null) { setConfig(next.config); setResolved(true); }
    setSource(next.kind === 'ready' ? 'database' : next.kind); setLoadError(null);
    setStatus(next.kind === 'ready' ? `DB 설정 조회 완료 · 버전 ${next.revision}` : next.kind === 'empty' ? 'DB 설정 미등록 · 프로젝트 기본 화면' : 'DB 설정 검증 실패 · 프로젝트 기본 화면');
  }, []);
  const reload = useCallback(async () => {
    if (savingRef.current) throw new ConfigError('저장 중에는 다시 조회할 수 없습니다.', [], 'busy');
    const epoch = ++readEpoch.current; setLoading(true);
    try { const next = await loadConfig(); if (mounted.current && epoch === readEpoch.current) applySnapshot(next); }
    catch (e) { if (mounted.current && epoch === readEpoch.current) { const error = e instanceof Error ? e : new Error(String(e)); setLoadError(error); setSource('error'); setStatus('DB 조회 실패 · 표시 중인 화면은 DB 최신 설정으로 확인되지 않았습니다.'); } }
    finally { if (mounted.current && epoch === readEpoch.current) setLoading(false); }
  }, [applySnapshot]);
  useEffect(() => {
    mounted.current = true; void reload(); let authEpoch = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    try {
      const client = getSupabaseClient();
      const subscription = client.auth.onAuthStateChange((_event, session) => {
        const epoch = ++authEpoch;
        if (!session) { userRef.current = null; setUserId(null); setAuthReady(true); setAuthMessage(''); setPreview(null); return; }
        if (session.user.id !== userRef.current) { userRef.current = null; setUserId(null); setAuthReady(false); setPreview(null); }
        // Do network work outside the auth event callback / SDK lock.
        const timer = setTimeout(() => {
          timers.delete(timer);
          void client.auth.getUser().then(({ data, error }) => {
            if (!mounted.current || epoch !== authEpoch) return;
            userRef.current = error ? null : data.user?.id || null; setUserId(userRef.current); setAuthReady(true);
            if (error) setPreview(null);
            setAuthMessage(error ? '로그인 세션을 확인하지 못했습니다. 다시 로그인하세요.' : '');
          }).catch(() => { if (mounted.current && epoch === authEpoch) { userRef.current = null; setUserId(null); setAuthReady(true); setPreview(null); setAuthMessage('인증 서버에 연결할 수 없습니다. 다시 로그인하세요.'); } });
        }, 0);
        timers.add(timer);
      }).data.subscription;
      return () => { mounted.current = false; ++authEpoch; ++readEpoch.current; subscription.unsubscribe(); timers.forEach(clearTimeout); };
    } catch (e) { setAuthReady(true); setAuthMessage(e instanceof Error ? e.message : '인증 초기화 실패'); }
    return () => { mounted.current = false; ++readEpoch.current; timers.forEach(clearTimeout); };
  }, [reload, setPreview]);
  const admin = authReady && !loading && !!userId && userId === snapshot?.adminUserId && source !== 'error';
  const checkLatest = useCallback(async () => {
    if (!reviewRef.current || savingRef.current) return;
    setReview(r => r && { ...r, checking: true });
    try {
      const latest = await loadConfig(), old = reviewRef.current;
      if (!old) return;
      const message = latest.revision !== old.baseRevision ? 'DB 버전이 변경되었습니다. 최신 설정과 보관한 초안을 검토하세요. 자동으로 덮어쓰거나 재시도하지 않습니다.' : 'DB 버전은 동일합니다. 세션·관리자 권한·RLS와 저장 결과를 확인하세요.';
      const next = { ...old, latest, checking: false, message }; reviewRef.current = next; setReview(next);
    } catch (e) { setReview(r => r && { ...r, checking: false, message: e instanceof Error ? e.message : 'DB 상태 확인 실패' }); }
  }, []);
  const acceptLatest = useCallback(() => {
    const current = reviewRef.current; if (!current?.latest) return;
    setRecoveryDraft(current.draft); applySnapshot(current.latest); reviewRef.current = null; setReview(null); setPreview(null); setEditorEpoch(v => v + 1);
  }, [applySnapshot, setPreview]);
  const commit = useCallback(async (next: SiteConfig) => {
    if (savingRef.current) throw new ConfigError('이미 저장 중입니다. 요청 결과를 기다려 주세요.', [], 'busy');
    if (reviewRef.current) throw new ConfigError('이전 저장 결과를 먼저 확인하고 최신 DB 설정을 불러오세요. 초안은 유지됩니다.', [], 'not-updated');
    const base = snapshotRef.current;
    if (!base || !userRef.current || userRef.current !== base.adminUserId || source === 'error') throw new ConfigError('지정된 관리자 계정과 DB 설정을 먼저 확인하세요.', [], 'auth');
    savingRef.current = true; setSaving(true); setStatus('DB에 저장 중…'); setRecoveryDraft(next);
    try {
      const saved = await saveConfig(next, base.revision);
      applySnapshot({ ...base, ...saved, kind: 'ready', issues: [] }); setPreview(null); setRecoveryDraft(null);
      setStatus(`DB에 저장됨 · 버전 ${saved.revision} · ${new Date(saved.updatedAt).toLocaleString('ko-KR')}`); return true;
    } catch (e) {
      setStatus('DB 저장 실패 또는 결과 확인 필요 · 초안 유지');
      if (e instanceof ConfigError && ['not-updated', 'uncertain', 'write'].includes(e.code)) {
        const pending: SaveReview = { draft: cloneConfig(next), baseRevision: base.revision, latest: null, checking: true, message: e.message };
        reviewRef.current = pending; setReview(pending);
        // Read once for review only. Keep the editor's base revision and never retry the UPDATE.
        try { const latest = await loadConfig(); const r = { ...pending, latest, checking: false, message: latest.revision !== base.revision ? 'DB 버전이 변경되었습니다. 초안과 최신 설정을 검토하세요.' : e.message }; reviewRef.current = r; setReview(r); }
        catch { const r = { ...pending, checking: false }; reviewRef.current = r; setReview(r); }
      }
      throw e;
    } finally { savingRef.current = false; setSaving(false); }
  }, [source, applySnapshot, setPreview]);
  const login = async (email: string, password: string) => {
    const client = getSupabaseClient();
    setLoading(true);
    try {
    const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) throw new ConfigError('로그인하지 못했습니다. 이메일·비밀번호 또는 계정 상태를 확인하세요.', [], 'auth');
    const verified = await client.auth.getUser();
    if (verified.error || !verified.data.user) throw new ConfigError('로그인 세션을 검증하지 못했습니다. 다시 로그인하세요.', [], 'auth');
    userRef.current = verified.data.user.id; setUserId(userRef.current); setAuthReady(true);
    let latest: SettingsSnapshot;
    try { latest = await loadConfig(); applySnapshot(latest); }
    catch (e) { setLoadError(e instanceof Error ? e : new Error(String(e))); setSource('error'); setStatus('로그인 후 DB 설정·권한 확인 실패'); throw e; }
    if (latest.adminUserId !== userRef.current) { setAuthMessage('로그인한 계정은 지정된 관리자가 아닙니다. 편집 권한이 없습니다.'); throw new ConfigError('로그인한 계정은 지정된 관리자가 아닙니다. 편집 기능이 비활성화되었습니다.', [], 'auth'); }
    setAuthMessage('');
    } finally { setLoading(false); }
  };
  const logout = async () => {
    if (savingRef.current) throw new ConfigError('저장 결과를 확인한 뒤 로그아웃하세요.', [], 'busy');
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) throw new ConfigError('로그아웃하지 못했습니다. 연결 상태를 확인하고 다시 시도하세요.', [], 'auth');
    userRef.current = null; setUserId(null); setPreview(null); setAuthMessage(''); setEditorEpoch(v => v + 1);
  };
  const reset = () => commit(cloneConfig(DEFAULT_CONFIG));
  const visibleAuthMessage = authMessage || (authReady && userId && snapshot && userId !== snapshot.adminUserId ? '로그인한 계정은 지정된 관리자가 아닙니다. 편집 권한이 없습니다.' : '');
  const theme = (preview ?? config).theme;
  const rootTheme = `:root{${Object.entries(theme).map(([name, value]) => `--${name}:${value}`).join(';')}}`;
  return <Context.Provider value={{ config, effective: preview ?? config, ready: !loading && authReady, admin, signedIn: !!userId, source, loadError, authMessage: visibleAuthMessage, saving, loading, resolved, snapshot, status, preview, previewKind, commit, login, logout, setPreview, reset, reload, review, checkLatest, acceptLatest, recoveryDraft, setRecoveryDraft, editorEpoch }}><style data-site-theme>{rootTheme + typographyCss(preview ?? config)}</style>{children}</Context.Provider>;
}
export function useSite() { const value = useContext(Context); if (!value) throw new Error('SiteProvider가 필요합니다.'); return value; }
